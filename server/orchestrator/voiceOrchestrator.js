import { resolveProviders, DEFAULTS } from '../adapters/registry.js';
import { AsyncQueue } from '../utils/asyncQueue.js';
import { RollingAudioBuffer } from '../utils/audioBuffer.js';
import { IntentEngine } from '../services/intentEngine.js';
import { KnowledgeService } from '../services/knowledge.service.js';
import { Analytics } from '../services/analytics.service.js';
import { createEmbedding } from '../services/embedding.js';
import { logger } from '../utils/logger.js';

const WS_OPEN        = 1;
const MAX_HISTORY_TURNS = 10;

// Regex to detect human handoff requests
const HANDOFF_REGEX = /talk\s+to\s+(a\s+)?(human|person|agent|representative|someone|support|staff)/i;

/**
 * VoiceOrchestrator — per-session brain.
 *
 * Responsibilities:
 *  - Maintains per-session state (providers, history, flags, buffers)
 *  - Runs STT → Intent → RAG → LLM → TTS pipeline entirely server-side
 *  - Sends PRODUCT_SEARCH, AI_PARTIAL, AI_TEXT_DONE, HUMAN_HANDOFF events
 *  - Handles turn-taking and interruption detection
 *  - Tracks analytics events
 */
export class VoiceOrchestrator {
  constructor(ws, providerConfig = {}, conversationId = null) {
    this.ws             = ws;
    this.conversationId = conversationId;
    this.agentId        = providerConfig.agentId || 'anonymous';
    this.messageCount   = 0;

    // ── Session state ────────────────────────────────────────────────────────
    this.audioBuffer       = new RollingAudioBuffer(5, 16000, 2);
    this.audioQueue        = new AsyncQueue();
    this.isAITalking       = false;
    this.aiStartTime       = 0;
    this.abortController   = new AbortController();
    this.sttAbortController = new AbortController();
    this.activeLLMQueue    = null;
    this.lastAIEndTime     = 0;

    // ── Conversation history (rolling window) ────────────────────────────────
    this.history          = [];
    this._pendingUserText = '';

    // ── Provider resolution ──────────────────────────────────────────────────
    this.providerConfig = { ...DEFAULTS, ...providerConfig };
    this._adapters      = resolveProviders(this.providerConfig);

    // ── Boot ─────────────────────────────────────────────────────────────────
    this.runSTTPipeline();
    setTimeout(() => this.sendGreeting(), 100);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Public API
  // ───────────────────────────────────────────────────────────────────────────

  handleIncomingAudio(chunk) {
    this.audioBuffer.addChunk(chunk);
    this.audioQueue.push(chunk);
  }

  setProviders(config) {
    const merged = { ...this.providerConfig, ...config };
    logger.info('[Orchestrator] Switching providers:', merged);
    this._abortAIPipeline();
    this.providerConfig = merged;
    this._adapters      = resolveProviders(merged);
    this._sendJSON({ type: 'PROVIDERS_UPDATED', providers: merged });
  }

  cleanup() {
    logger.info('[Orchestrator] Cleaning up session.');
    this._abortAIPipeline();
    this.sttAbortController.abort();
    this.audioQueue.reset();
    this.audioBuffer.clear();
  }

  // ───────────────────────────────────────────────────────────────────────────
  // STT Pipeline
  // ───────────────────────────────────────────────────────────────────────────

  async runSTTPipeline() {
    logger.info('[Orchestrator] STT pipeline started.');
    const signal = this.sttAbortController.signal;
    try {
      for await (const event of this._adapters.stt.stream(this.audioQueue, signal)) {
        if (event.type === 'PARTIAL_TRANSCRIPT') {
          this._handleTurnTaking(event);
        }
      }
    } catch (err) {
      logger.error({ err }, '[Orchestrator] STT pipeline error');
    }
    logger.info('[Orchestrator] STT pipeline ended.');
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Turn-Taking & Interruption
  // ───────────────────────────────────────────────────────────────────────────

  _handleTurnTaking({ text, isFinal }) {
    const now = Date.now();

    // Interruption detection
    const isRecentAI       = this.isAITalking || (now - this.lastAIEndTime < 3000);
    const hasStartedLongEnough = now - this.aiStartTime > 500;

    if (isRecentAI && hasStartedLongEnough) {
      logger.info('[Orchestrator] ⚡ Interruption detected — stopping AI output.');
      this._abortAIPipeline();
      this._sendJSON({ type: 'INTERRUPT' });
      return;
    }

    if (this.isAITalking) return;

    if (!isFinal) {
      this._pendingUserText = text;
      return;
    }

    if (isFinal && text && !this.activeLLMQueue) {
      const userText = text || this._pendingUserText;
      this._pendingUserText = '';
      if (!userText.trim()) return;

      logger.info(`[Orchestrator] 🎙 User said: "${userText}"`);
      this.messageCount++;

      this.isAITalking     = true;
      this.aiStartTime     = Date.now();
      this.abortController = new AbortController();
      this.activeLLMQueue  = new AsyncQueue();

      this._routeAndRespond(userText).catch(err => {
        if (err.name !== 'AbortError') logger.error({ err }, '[Orchestrator] Pipeline error');
      });
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // RAG & Intent Routing
  // ───────────────────────────────────────────────────────────────────────────

  async _routeAndRespond(userText) {
    const siteId = this.providerConfig.siteId;
    let contextString = '';

    // 1. Human handoff detection (before LLM)
    if (HANDOFF_REGEX.test(userText)) {
      logger.info('[Orchestrator] 🤝 Human handoff requested.');
      this._sendJSON({
        type: 'HUMAN_HANDOFF',
        message: 'Connecting you to a human agent...',
      });
      // Track event
      Analytics.trackEvent(this.conversationId, this.agentId, 'human_handoff', { trigger: userText });
      // Still run LLM to generate a polite verbal acknowledgement
    }

    // 2. Track user message
    Analytics.trackEvent(this.conversationId, this.agentId, 'user_message', { text: userText });

    // 3. Intent Engine & RAG retrieval
    if (siteId) {
      const intentData = await IntentEngine.classify(userText);

      if (intentData.intent === 'product_search') {
        const products = await KnowledgeService.searchProducts(
          siteId,
          intentData.filters?.category,
          intentData.filters?.name
        );

        // ★ PRODUCT_SEARCH event — send to widget BEFORE LLM call
        if (products.length > 0) {
          this._sendJSON({
            type: 'PRODUCT_SEARCH',
            products: products.map(p => ({
              id:        p.id,
              name:      p.name,
              price:     p.price,
              category:  p.category,
              url:       p.url,
              image_url: p.image_url,
            })),
          });
          // Track analytics
          Analytics.trackEvent(this.conversationId, this.agentId, 'product_search', {
            count: products.length,
            query: intentData.filters,
          });
        }

        contextString = KnowledgeService.buildContextString(products, 'product');

      } else if (intentData.intent !== 'navigation' && intentData.intent !== 'unknown') {
        // Semantic RAG
        const vector = await createEmbedding(userText);
        const chunks = await KnowledgeService.searchSimilarChunks(vector, siteId);
        contextString = KnowledgeService.buildContextString(chunks, 'semantic');
      }
    }

    // 4. Build final user message for LLM
    let finalUserContent = userText;
    if (contextString) {
      finalUserContent = `Website Context / Knowledge:\n${contextString}\n\nUser Question/Command: ${userText}`;
    }

    // For handoff: override with polite acknowledgment prompt
    if (HANDOFF_REGEX.test(userText)) {
      finalUserContent = `The user wants to speak with a human. Politely acknowledge and say you'll connect them now. Original message: "${userText}"`;
    }

    this.history.push({ role: 'user', content: finalUserContent });
    this._trimHistory();

    this.runAIResponsePipeline([...this.history], this.abortController.signal).catch(err => {
      if (err.name !== 'AbortError') logger.error({ err }, '[Orchestrator] LLM pipeline error');
    });

    this.activeLLMQueue.push({ type: 'PARTIAL_TRANSCRIPT', text: userText, isFinal: true });
    this.activeLLMQueue.end();
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Auto-Triggers
  // ───────────────────────────────────────────────────────────────────────────

  async handleTrigger(triggerType) {
    if (this.isAITalking || !this.providerConfig.siteId) return;

    let sysPrompt = '';
    if (triggerType === 'idle') {
      sysPrompt = "The user has been idle. Offer help finding a product or answering questions.";
    } else if (triggerType === 'returning_visitor') {
      sysPrompt = "Welcome the returning visitor warmly.";
    }
    if (!sysPrompt) return;

    logger.info(`[Orchestrator] Auto-triggering: ${triggerType}`);
    this.isAITalking    = true;
    this.aiStartTime    = Date.now();
    this.abortController = new AbortController();
    this.activeLLMQueue  = new AsyncQueue();

    const historySnapshot = [
      ...this.history,
      { role: 'system', content: `[AUTO TRIGGER EVENT]: ${sysPrompt}` },
    ];

    this.runAIResponsePipeline(historySnapshot, this.abortController.signal).catch(err => {
      if (err.name !== 'AbortError') logger.error({ err }, '[Orchestrator] Trigger pipeline error');
    });
    this.activeLLMQueue.end();
  }

  // ───────────────────────────────────────────────────────────────────────────
  // AI Response Pipeline: LLM → TTS → WebSocket
  // ───────────────────────────────────────────────────────────────────────────

  async runAIResponsePipeline(historySnapshot, signal) {
    const ttsInput   = new AsyncQueue();
    let fullResponse = '';

    // ── LLM → token stream → TTS input + AI_PARTIAL events ──────────────────
    const runLLMFeed = async () => {
      let isFirstToken   = true;
      let partialBuffer  = '';

      try {
        for await (const event of this._adapters.llm.stream(historySnapshot, signal)) {
          if (signal.aborted) break;

          // Small head-start buffer on first token — gives TTS more context
          if (isFirstToken) {
            await new Promise(r => setTimeout(r, 80));
            isFirstToken = false;
          }
          if (signal.aborted) break;

          fullResponse   += event.token;
          partialBuffer  += event.token;
          ttsInput.push(event);

          // Emit partial text at sentence boundaries or every 80 chars
          if (/[.!?]/.test(event.token) || partialBuffer.length > 80) {
            this._sendJSON({ type: 'AI_PARTIAL', text: partialBuffer });
            partialBuffer = '';
          }
        }
        // Flush remaining partial text
        if (partialBuffer) {
          this._sendJSON({ type: 'AI_PARTIAL', text: partialBuffer });
        }
      } catch (err) {
        if (err.name !== 'AbortError') logger.error({ err }, '[Orchestrator] LLM feed error');
      } finally {
        ttsInput.end();
        // Signal complete text
        if (!signal.aborted && fullResponse.trim()) {
          this._sendJSON({ type: 'AI_TEXT_DONE', text: fullResponse.trim() });
        }
      }
    };

    runLLMFeed(); // fire-and-forget

    // ── TTS → WebSocket audio ────────────────────────────────────────────────
    let chunkCount = 0;
    try {
      for await (const ttsEvent of this._adapters.tts.stream(ttsInput, signal)) {
        if (signal.aborted) break;
        if (this.ws.readyState === WS_OPEN) {
          const sampleRate = ttsEvent.sampleRate || 16000;
          const payload    = this._wrapAudioChunk(ttsEvent.chunk, sampleRate);
          this.ws.send(payload);
          chunkCount++;
        }
      }
    } catch (err) {
      if (err.name !== 'AbortError') logger.error({ err }, '[Orchestrator] TTS stream error');
    } finally {
      if (!signal.aborted) {
        logger.info(`[Orchestrator] ✅ AI response done. Chunks: ${chunkCount}`);

        if (fullResponse.trim()) {
          this.history.push({ role: 'assistant', content: fullResponse.trim() });
          this._trimHistory();
        }

        this.isAITalking    = false;
        this.activeLLMQueue = null;
        this.lastAIEndTime  = Date.now();
        this._sendJSON({ type: 'AI_DONE' });
      }
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Greeting
  // ───────────────────────────────────────────────────────────────────────────

  async sendGreeting() {
    const greeting = this.providerConfig.greeting || 'Hello! How can I help you today?';
    logger.info(`[Orchestrator] 👋 Sending greeting: "${greeting}"`);

    if (this.ws.readyState !== WS_OPEN) return;

    this.isAITalking     = true;
    this.aiStartTime     = Date.now();
    this.abortController = new AbortController();
    const signal = this.abortController.signal;

    const ttsInput = new AsyncQueue();
    ttsInput.push({ token: greeting });
    ttsInput.end();

    this.history.push({ role: 'assistant', content: greeting });

    // Track greeting event
    Analytics.trackEvent(this.conversationId, this.agentId, 'greeting_sent', { text: greeting });

    try {
      for await (const ttsEvent of this._adapters.tts.stream(ttsInput, signal)) {
        if (signal.aborted) break;
        if (this.ws.readyState === WS_OPEN) {
          const payload = this._wrapAudioChunk(ttsEvent.chunk, ttsEvent.sampleRate || 16000);
          this.ws.send(payload);
        }
      }
    } catch (err) {
      if (err.name !== 'AbortError') logger.error({ err }, '[Orchestrator] Greeting error');
    } finally {
      if (!signal.aborted) {
        this.isAITalking   = false;
        this.lastAIEndTime = Date.now();
        this._sendJSON({ type: 'AI_DONE' });
        logger.info('[Orchestrator] 👋 Greeting complete.');
      }
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Helpers
  // ───────────────────────────────────────────────────────────────────────────

  _abortAIPipeline() {
    this.abortController.abort();
    this.abortController = new AbortController();
    this.isAITalking     = false;
    this.activeLLMQueue  = null;
    this.audioBuffer.clear();
  }

  _trimHistory() {
    const maxEntries = MAX_HISTORY_TURNS * 2;
    if (this.history.length > maxEntries) {
      this.history = this.history.slice(this.history.length - maxEntries);
    }
  }

  _sendJSON(obj) {
    if (this.ws.readyState === WS_OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  /** Wraps audio chunk: [UInt32BE sampleRate][...PCM bytes] */
  _wrapAudioChunk(chunk, sampleRate) {
    const header = Buffer.allocUnsafe(4);
    header.writeUInt32BE(sampleRate, 0);
    return Buffer.concat([header, chunk]);
  }
}
