import { resolveProviders, DEFAULTS } from '../adapters/registry.js';
import { AsyncQueue } from '../utils/asyncQueue.js';
import { RollingAudioBuffer } from '../utils/audioBuffer.js';
import { IntentEngine } from '../services/intentEngine.js';
import { KnowledgeService } from '../services/knowledge.service.js';
import { createEmbedding } from '../services/embedding.js';

const WS_OPEN = 1;
const MAX_HISTORY_TURNS = 10; // rolling conversation window (user+assistant pairs)

/**
 * VoiceOrchestrator — per-session brain.
 *
 * Responsibilities:
 *  - Maintains per-session state (providers, history, flags, buffers)
 *  - Runs STT→LLM→TTS pipeline entirely server-side
 *  - Handles turn-taking and interruption detection
 *  - Sends audio chunks and control signals (CONNECTED, INTERRUPT, AI_DONE) via WS
 *  - Supports dynamic provider switching mid-session via setProviders()
 */
export class VoiceOrchestrator {
  constructor(ws, providerConfig = {}) {
    this.ws = ws;

    // ── Session state ──────────────────────────────────────────────────────────
    this.audioBuffer = new RollingAudioBuffer(5, 16000, 2);
    this.audioQueue  = new AsyncQueue();  // raw PCM → STT

    this.isAITalking  = false;
    this.aiStartTime  = 0;
    this.abortController = new AbortController();
    this.sttAbortController = new AbortController(); // Added for STT lifecycle management
    this.activeLLMQueue  = null; // tracks current active LLM queue for reuse
    this.lastAIEndTime   = 0;    // Added to track buffered playback for interruptions

    // ── Conversation history ────────────────────────────────────────────────────
    // Each entry: { role: 'user'|'assistant', content: string }
    this.history = [];
    this._pendingUserText = ''; // accumulates partial text until final

    // ── Provider resolution ─────────────────────────────────────────────────────
    this.providerConfig = { ...DEFAULTS, ...providerConfig };
    this._adapters = resolveProviders(this.providerConfig);

    // ── Boot ────────────────────────────────────────────────────────────────────
    this.runSTTPipeline();
    // Delay greeting slightly so WS connection is fully settled on the client
    setTimeout(() => this.sendGreeting(), 100);
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Public API
  // ─────────────────────────────────────────────────────────────────────────────

  /** Called by gateway on each binary message */
  handleIncomingAudio(chunk) {
    this.audioBuffer.addChunk(chunk);
    this.audioQueue.push(chunk);
  }

  /**
   * Dynamically switch providers mid-session.
   * @param {{ stt?, llm?, tts? }} config
   */
  setProviders(config) {
    const merged = { ...this.providerConfig, ...config };
    console.log('[Orchestrator] Switching providers:', merged);

    // Abort any running AI pipeline before swapping
    this._abortAIPipeline();

    this.providerConfig = merged;
    this._adapters = resolveProviders(merged);

    this._sendJSON({ type: 'PROVIDERS_UPDATED', providers: merged });
  }

  /** Called by gateway on disconnect */
  cleanup() {
    console.log('[Orchestrator] Cleaning up session.');
    this._abortAIPipeline();
    this.sttAbortController.abort(); // Unblocks STT stream and triggers Deepgram disconnect
    this.audioQueue.reset(); // unblocks STT feed loop
    this.audioBuffer.clear();
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // STT Pipeline (always running)
  // ─────────────────────────────────────────────────────────────────────────────

  async runSTTPipeline() {
    console.log('[Orchestrator] STT pipeline started.');
    // STT is always listening — it has its own internal abort (via audioQueue.reset on cleanup)
    const sttSignal = this.sttAbortController.signal;
    try {
      for await (const event of this._adapters.stt.stream(this.audioQueue, sttSignal)) {
        if (event.type === 'PARTIAL_TRANSCRIPT') {
          this._handleTurnTaking(event);
        }
      }
    } catch (err) {
      console.error('[Orchestrator] STT pipeline error:', err.message);
    }
    console.log('[Orchestrator] STT pipeline ended.');
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Turn-Taking & Interruption
  // ─────────────────────────────────────────────────────────────────────────────

  _handleTurnTaking({ text, isFinal }) {
    const now = Date.now();

    // ── Interruption detection ─────────────────────────────────────────────────
    // Interrupt if AI is currently talking OR has finished within the last 3s (buffered playback)
    const isRecentAI = this.isAITalking || (now - this.lastAIEndTime < 3000);
    const hasStartedLongEnough = now - this.aiStartTime > 500;

    if (isRecentAI && hasStartedLongEnough) {
      console.log('[Orchestrator] ⚡ Interruption detected — stopping AI output.');
      this._abortAIPipeline();
      this._sendJSON({ type: 'INTERRUPT' });
      return;
    }

    // ── Still talking, wait ────────────────────────────────────────────────────
    if (this.isAITalking) return;

    // ── Accumulate partial text for context ───────────────────────────────────
    if (!isFinal) {
      this._pendingUserText = text;
      return;
    }

    // ── Final transcript → trigger AI response ────────────────────────────────
    if (isFinal && text && !this.activeLLMQueue) {
      const userText = text || this._pendingUserText;
      this._pendingUserText = '';

      if (!userText.trim()) return;

      console.log(`[Orchestrator] 🎙 User said: "${userText}"`);

      // Boot AI response pipeline
      this.isAITalking   = true;
      this.aiStartTime   = Date.now();
      this.abortController = new AbortController();
      this.activeLLMQueue  = new AsyncQueue();

      // We handle the orchestration async to not block turn-taking
      this._routeAndRespond(userText).catch(err => {
        if (err.name !== 'AbortError') console.error('[Orchestrator] Pipeline error:', err.message);
      });
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // RAG & Intent Routing
  // ─────────────────────────────────────────────────────────────────────────────

  async _routeAndRespond(userText) {
    const siteId = this.providerConfig.siteId;
    let contextString = '';

    // If siteId exists, trigger Intent Engine & Retrieval
    if (siteId) {
      const intentData = await IntentEngine.classify(userText);
      
      if (intentData.intent === 'product_search') {
        const products = await KnowledgeService.searchProducts(siteId, intentData.filters?.category, intentData.filters?.name);
        contextString = KnowledgeService.buildContextString(products, 'product');
      } else if (intentData.intent !== 'navigation' && intentData.intent !== 'unknown') {
        // Fallback or FAQ -> Vector Search RAG
        const vector = await createEmbedding(userText);
        const chunks = await KnowledgeService.searchSimilarChunks(vector, siteId);
        contextString = KnowledgeService.buildContextString(chunks, 'semantic');
      }
    }

    // Prepare contextualized user message
    let finalUserContent = userText;
    if (contextString) {
      finalUserContent = `Website Context / Knowledge:\n${contextString}\n\nUser Question/Command: ${userText}`;
    }

    // Append to history
    this.history.push({ role: 'user', content: finalUserContent });
    this._trimHistory();

    // Trigger LLM feed
    this.runAIResponsePipeline(
      [...this.history], 
      this.abortController.signal
    ).catch(err => {
      if (err.name !== 'AbortError') console.error('[Orchestrator] LLM pipeline error:', err.message);
    });

    // We can also inform the LLM Queue about the raw input
    this.activeLLMQueue.push({ type: 'PARTIAL_TRANSCRIPT', text: userText, isFinal: true });
    this.activeLLMQueue.end();
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Auto-Greeting / Triggers
  // ─────────────────────────────────────────────────────────────────────────────

  async handleTrigger(triggerType) {
    if (this.isAITalking || !this.providerConfig.siteId) return;

    let sysPrompt = '';
    if (triggerType === 'idle') {
      sysPrompt = "The user has been idle. Offer help finding a product or answering questions.";
    } else if (triggerType === 'returning_visitor') {
      sysPrompt = "Welcome the returning visitor warmly.";
    }

    if (!sysPrompt) return;
    console.log(`[Orchestrator] Auto-triggering: ${triggerType}`);

    this.isAITalking = true;
    this.aiStartTime = Date.now();
    this.abortController = new AbortController();
    this.activeLLMQueue = new AsyncQueue();

    // Fabricate a background system prompt to jump-start conversation
    const historySnapshot = [
      ...this.history,
      { role: 'system', content: `[AUTO TRIGGER EVENT]: ${sysPrompt}` }
    ];

    this.runAIResponsePipeline(historySnapshot, this.abortController.signal).catch(err => {
      if (err.name !== 'AbortError') console.error('[Orchestrator] Trigger pipeline error:', err.message);
    });
    this.activeLLMQueue.end();
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // AI Response Pipeline: LLM → TTS → WebSocket
  // ─────────────────────────────────────────────────────────────────────────────

  async runAIResponsePipeline(historySnapshot, signal) {
    const ttsInput  = new AsyncQueue();
    let fullResponse = '';

    // ── LLM → Token buffer → TTS input ────────────────────────────────────────
    const runLLMFeed = async () => {
      let isFirstToken = true;
      try {
        for await (const event of this._adapters.llm.stream(historySnapshot, signal)) {
          if (signal.aborted) break;

          // 80ms buffer on first token — gives TTS a small head-start of context
          if (isFirstToken) {
            await new Promise((r) => setTimeout(r, 80));
            isFirstToken = false;
          }

          if (signal.aborted) break;

          fullResponse += event.token;
          ttsInput.push(event);
        }
      } catch (err) {
        // AbortError expected during interruption
        if (err.name !== 'AbortError') console.error('[Orchestrator] LLM feed error:', err.message);
      } finally {
        ttsInput.end();
      }
    };

    runLLMFeed(); // fire-and-forget

    // ── TTS → WebSocket ────────────────────────────────────────────────────────
    let chunkCount = 0;
    try {
      for await (const ttsEvent of this._adapters.tts.stream(ttsInput, signal)) {
        if (signal.aborted) break;
        if (this.ws.readyState === WS_OPEN) {
          // Prepend sample rate as a 4-byte uint32 header so client can adapt
          const sampleRate = ttsEvent.sampleRate || 16000;
          const payload    = this._wrapAudioChunk(ttsEvent.chunk, sampleRate);
          this.ws.send(payload);
          chunkCount++;
        }
      }
    } catch (err) {
      if (err.name !== 'AbortError') console.error('[Orchestrator] TTS stream error:', err.message);
    } finally {
      if (!signal.aborted) {
        console.log(`[Orchestrator] ✅ AI response done. Chunks sent: ${chunkCount}`);

        // Save assistant response to history
        if (fullResponse.trim()) {
          this.history.push({ role: 'assistant', content: fullResponse.trim() });
          this._trimHistory();
        }

        this.isAITalking  = false;
        this.activeLLMQueue = null;
        this.lastAIEndTime = Date.now();
        this._sendJSON({ type: 'AI_DONE' });
      }
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Greeting
  // ─────────────────────────────────────────────────────────────────────────────

  async sendGreeting() {
    const greeting = this.providerConfig.greeting || 'Hello! How can I help you today?';
    console.log(`[Orchestrator] 👋 Sending greeting: "${greeting}"`);

    if (this.ws.readyState !== WS_OPEN) return;

    this.isAITalking  = true;
    this.aiStartTime  = Date.now();
    this.abortController = new AbortController();
    const signal = this.abortController.signal;

    // Feed greeting directly to TTS — bypasses LLM
    const ttsInput = new AsyncQueue();
    ttsInput.push({ token: greeting });
    ttsInput.end();

    // Save greeting to assistant history so the model remembers it said hello
    this.history.push({ role: 'assistant', content: greeting });

    try {
      for await (const ttsEvent of this._adapters.tts.stream(ttsInput, signal)) {
        if (signal.aborted) break;
        if (this.ws.readyState === WS_OPEN) {
          const payload = this._wrapAudioChunk(ttsEvent.chunk, ttsEvent.sampleRate || 16000);
          this.ws.send(payload);
        }
      }
    } catch (err) {
      if (err.name !== 'AbortError') console.error('[Orchestrator] Greeting error:', err.message);
    } finally {
      if (!signal.aborted) {
        this.isAITalking  = false;
        this.lastAIEndTime = Date.now();
        this._sendJSON({ type: 'AI_DONE' });
        console.log('[Orchestrator] 👋 Greeting complete.');
      }
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Private Helpers
  // ─────────────────────────────────────────────────────────────────────────────

  _abortAIPipeline() {
    this.abortController.abort();
    this.abortController = new AbortController();
    this.isAITalking     = false;
    this.activeLLMQueue  = null;
    this.audioBuffer.clear();
  }

  _trimHistory() {
    // Keep last N turns (user+assistant = 2 entries per turn)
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

  /**
   * Wraps an audio chunk with a 4-byte sample-rate header.
   * Protocol: [UInt32BE sampleRate][...PCM bytes]
   * Frontend reads the first 4 bytes to know the sample rate.
   */
  _wrapAudioChunk(chunk, sampleRate) {
    const header = Buffer.allocUnsafe(4);
    header.writeUInt32BE(sampleRate, 0);
    return Buffer.concat([header, chunk]);
  }
}
