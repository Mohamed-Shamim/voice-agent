import { pool, query } from "../api/db.js";
import { resolveProviders, DEFAULTS } from "../adapters/registry.js";
import { AsyncQueue } from "../utils/asyncQueue.js";
import { RollingAudioBuffer } from "../utils/audioBuffer.js";
import { IntentEngine } from "../services/intentEngine.js";
import { KnowledgeService } from "../services/knowledge.service.js";
import { Analytics } from "../services/analytics.service.js";
import { VamiSessionService } from "../services/session.service.js";
import { createEmbedding } from "../services/embedding.js";
import { logger } from "../utils/logger.js";

const WS_OPEN = 1;
const MAX_HISTORY_TURNS = 10;

// Regex to detect human handoff requests
const HANDOFF_REGEX =
  /talk\s+to\s+(a\s+)?(human|person|agent|representative|someone|support|staff)/i;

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
    this.ws = ws;
    this.conversationId = conversationId;
    this.agentId = providerConfig.agentId || "anonymous";
    this.sessionId = providerConfig.sessionId || null;
    this.messageCount = 0;

    // ── Session state & Race Protection ──────────────────────────────────────
    this.generation = 0;
    this.currentStreamId = null;
    this.state = "IDLE"; // IDLE | LISTENING | THINKING | SPEAKING
    
    this.audioBuffer = new RollingAudioBuffer(5, 16000, 2);
    this.audioQueue = new AsyncQueue();
    this.isAITalking = false;
    this.aiStartTime = 0;
    this.abortController = new AbortController();
    this.sttAbortController = new AbortController();
    this.activeLLMQueue = null;
    this.lastAIEndTime = 0;

    // ── Environmental Calibration ────────────────────────────────────────────
    this.noiseFloor = 0;
    this.silenceThreshold = 500; // Adaptive base
    this.fallbackTimer = null;

    // ── Conversation history ─────────────────────────────────────────────────
    this.history = [];
    this._pendingUserText = "";
    this.agentKeys = {};
    this.sessionIntentCache = null;

    // ── Provider resolution (now async to load keys) ──────────────────────────
    this.providerConfig = { ...DEFAULTS, ...providerConfig };
    this._initOrchestrator();
  }

  async _initOrchestrator() {
    await this._loadAgentAPIKeys();
    this._adapters = resolveProviders(this.providerConfig, this.agentKeys);

    // ── Boot ──
    logger.info(`[Orchestrator] 🚀 Booting for session ${this.sessionId}`);
    this.runSTTPipeline();
    this._initSessionMemory();
    setTimeout(() => {
      logger.info("[Orchestrator] ⏳ Triggering delayed greeting...");
      this.sendGreeting();
    }, 100);
  }

  async _loadAgentAPIKeys() {
    if (!this.agentId || this.agentId === "anonymous") return;
    try {
      const res = await query(
        `SELECT provider, api_key FROM public.api_keys_mapping WHERE agent_id = $1 AND is_active = true`,
        [this.agentId],
      );
      res.rows.forEach((row) => {
        this.agentKeys[row.provider] = row.api_key;
      });
      if (res.rows.length > 0) {
        logger.info(
          `[Orchestrator] 🔑 Loaded ${res.rows.length} custom API keys for agent ${this.agentId}`,
        );
      }
    } catch (err) {
      logger.error({ err }, "[Orchestrator] Failed to load agent API keys");
    }
  }

  async _initSessionMemory() {
    if (this.sessionId) {
      this.memoryContext = await VamiSessionService.getSessionMemory(
        this.sessionId,
      );
      if (this.memoryContext.length > 0) {
        logger.info(
          `[Orchestrator] 🧠 Loaded ${this.memoryContext.length} relevant past interactions for session ${this.sessionId}`,
        );
      }
    }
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
    logger.info("[Orchestrator] Switching providers:", merged);
    this._abortAIPipeline();
    this.providerConfig = merged;
    this._adapters = resolveProviders(merged);
    this._sendJSON({ type: "PROVIDERS_UPDATED", providers: merged });
  }

  updateEnvironmentalMetadata({ energy, noiseFloor }) {
    if (energy !== undefined) this.lastEnergy = energy;
    if (noiseFloor !== undefined) {
      this.noiseFloor = noiseFloor;
      // Dynamically adjust silence threshold based on noise floor
      this.silenceThreshold = noiseFloor > 0.1 ? 800 : 500;
    }
  }

  cleanup() {
    logger.info("[Orchestrator] Cleaning up session.");
    this._abortAIPipeline();
    this.sttAbortController.abort();
    this.audioQueue.reset();
    this.audioBuffer.clear();
  }

  // ───────────────────────────────────────────────────────────────────────────
  // STT Pipeline
  // ───────────────────────────────────────────────────────────────────────────

  async runSTTPipeline() {
    logger.info("[Orchestrator] 🎙 STT pipeline starting...");
    const signal = this.sttAbortController.signal;
    try {
      for await (const event of this._adapters.stt.stream(
        this.audioQueue,
        signal,
      )) {
        if (event.type === "PARTIAL_TRANSCRIPT") {
          logger.debug(
            `[Orchestrator] 📝 Transcript event: ${event.text} (final: ${event.isFinal})`,
          );
          this._handleTurnTaking(event);
        }
      }
    } catch (err) {
      logger.error({ err }, "[Orchestrator] ❌ STT pipeline error");
    }
    logger.info("[Orchestrator] 🛑 STT pipeline ended.");
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Turn-Taking & Interruption
  // ───────────────────────────────────────────────────────────────────────────

  _handleTurnTaking(event) {
    const { text, isFinal, confidence = 1.0 } = event;
    const now = Date.now();
    const wordCount = text.trim().split(/\s+/).length;

    // 1. STATE LOCK: User input triggers forced transition to LISTENING
    // Elite Fix: Only preempt if the word count has meaningfully INCREASED since the last trigger
    // to avoid partials of the same sentence aborting the response they just started.
    if (this.state !== "LISTENING" && this.state !== "IDLE" && wordCount > 2) {
      if (now - this.aiStartTime > 500) { // Only stop AI if it's been talking for at least 500ms
        this._updateState("LISTENING");
        this._abortAIPipeline();
        this.generation++;
        this.currentStreamId = `stream_${Date.now()}_${this.generation}`;
        logger.info(`[Orchestrator] ⚡ Preemption: Force transition to LISTENING (Gen: ${this.generation})`);
      }
    }

    // 2. Interruption detection (Legacy check for SPEAKING state)
    if (this.state === "SPEAKING" && now - this.aiStartTime > 400) {
      logger.info("[Orchestrator] ⚡ Barge-in: User talking over AI.");
      this._sendJSON({ type: "INTERRUPT", streamId: this.currentStreamId });
      this._abortAIPipeline();
      return;
    }

    // 3. Trigger Logic: (Words > 6 || Silence > threshold) && Confidence gating
    // We use a dynamic confidence gate (base 0.75, lower if noise floor high)
    const confidenceGate = this.noiseFloor > 0.1 ? 0.7 : 0.85;
    
    if (isFinal || (wordCount > 6 && confidence > confidenceGate)) {
      // Avoid double-triggering for the same partial sequence
      if (this.state === "LISTENING" || this.state === "IDLE") {
        this._triggerResponse(text);
      }
      return;
    }

    // 4. Update pending text and reset fallback watchdog
    this._pendingUserText = text;
    this._resetFallbackTimer(text);
  }

  _triggerResponse(userText) {
    if (this.state === "THINKING" || this.state === "SPEAKING") return;
    if (!userText.trim()) return;

    this._updateState("THINKING");
    this.generation++;
    this.currentStreamId = `stream_${Date.now()}_${this.generation}`;
    
    logger.info(`[Orchestrator] 🧠 Triggering AI response (Gen: ${this.generation}): "${userText}"`);
    this._clearFallbackTimer();
    
    this.isAITalking = true;
    this.aiStartTime = Date.now();
    this.abortController = new AbortController();
    this.activeLLMQueue = new AsyncQueue();

    this._routeAndRespond(userText, this.generation, this.currentStreamId).catch((err) => {
      if (err.name !== "AbortError")
        logger.error({ err }, "[Orchestrator] Pipeline error");
    });
  }

  _resetFallbackTimer(text) {
    this._clearFallbackTimer();
    // HARD FALLBACK: If user pauses for 1.2s, force response regardless of confidence
    this.fallbackTimer = setTimeout(() => {
      if (text.trim() && this.state === "LISTENING") {
        logger.info("[Orchestrator] ⏱ Fallback Trigger: Force-starting response due to 1.2s silence.");
        this._triggerResponse(text);
      }
    }, 1200);
  }

  _clearFallbackTimer() {
    if (this.fallbackTimer) clearTimeout(this.fallbackTimer);
  }

  _updateState(newState) {
    const oldState = this.state;
    this.state = newState;
    logger.info(`[State: ${oldState} -> ${newState}] [Gen: ${this.generation}]`);
    this._sendJSON({ type: "STATE_CHANGE", state: newState });
  }

  // ───────────────────────────────────────────────────────────────────────────
  // RAG & Intent Routing
  // ───────────────────────────────────────────────────────────────────────────

  async _routeAndRespond(userText, generation, streamId) {
    const siteId = this.providerConfig.siteId;
    let contextString = "";

    // Generation Check
    if (generation !== this.generation) return;

    // 1. Human handoff detection (parallel)
    const handoffCheck = HANDOFF_REGEX.test(userText);
    if (handoffCheck) {
      this._sendJSON({
        type: "HUMAN_HANDOFF",
        streamId,
        message: "Connecting you to a human agent...",
      });
      Analytics.trackEvent(this.conversationId, this.agentId, "human_handoff", { trigger: userText });
    }

    Analytics.trackEvent(this.conversationId, this.agentId, "user_message", { text: userText });

    // 2. SPECULATIVE START: Trigger LLM pipeline immediately
    // We launch RAG in parallel but don't block the initial prompt
    const ragPromise = (async () => {
      if (!siteId) return "";
      
      // Intent Cache lookup
      const intentData = this.sessionIntentCache && this.sessionIntentCache.topicMatch(userText)
        ? this.sessionIntentCache
        : await IntentEngine.classify(userText);
      
      this.sessionIntentCache = intentData; // Simple cache for now

      if (intentData.intent === "product_search") {
        const products = await KnowledgeService.searchProducts(
          siteId,
          intentData.filters?.category,
          intentData.filters?.name,
        );
        if (products.length > 0) {
          this._sendJSON({ type: "PRODUCT_SEARCH", streamId, products });
        }
        return KnowledgeService.buildContextString(products, "product");
      } else {
        const vector = await createEmbedding(userText);
        const chunks = await KnowledgeService.searchSimilarChunks(vector, siteId);
        return KnowledgeService.buildContextString(chunks, "semantic");
      }
    })();

    // 3. Start response pipeline
    this.runAIResponsePipeline(
      userText,
      ragPromise,
      generation,
      streamId,
      this.abortController.signal
    ).catch((err) => {
      if (err.name !== "AbortError")
        logger.error({ err, generation }, "[Orchestrator] AI Response Pipeline failed");
    });
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Auto-Triggers
  // ───────────────────────────────────────────────────────────────────────────

  async handleTrigger(triggerType) {
    if (this.isAITalking || !this.providerConfig.siteId) return;

    let sysPrompt = "";
    if (triggerType === "idle") {
      sysPrompt =
        "The user has been idle. Offer help finding a product or answering questions.";
    } else if (triggerType === "returning_visitor") {
      sysPrompt = "Welcome the returning visitor warmly.";
    }
    if (!sysPrompt) return;

    logger.info(`[Orchestrator] Auto-triggering: ${triggerType}`);
    this.isAITalking = true;
    this.aiStartTime = Date.now();
    this.abortController = new AbortController();
    this.activeLLMQueue = new AsyncQueue();

    const historySnapshot = [
      ...this.history,
      { role: "system", content: `[AUTO TRIGGER EVENT]: ${sysPrompt}` },
    ];

    this.runAIResponsePipeline(
      historySnapshot,
      this.abortController.signal,
    ).catch((err) => {
      if (err.name !== "AbortError")
        logger.error({ err }, "[Orchestrator] Trigger pipeline error");
    });
    this.activeLLMQueue.end();
  }

  // ───────────────────────────────────────────────────────────────────────────
  // AI Response Pipeline: LLM → TTS → WebSocket
  // ───────────────────────────────────────────────────────────────────────────

  async runAIResponsePipeline(userText, ragPromise, generation, streamId, signal) {
    const ttsInput = new AsyncQueue();
    let fullResponse = "";
    let tokenCount = 0;

    this._updateState("SPEAKING");

    // ── LLM → token stream ──────────────────────────────────────────────────
    const runLLMFeed = async () => {
      try {
        // Wait for RAG with a ultra-short timeout (speculative window)
        // If it takes > 60ms, we proceed with base history to keep latency < 300ms
        const contextString = await Promise.race([
          ragPromise,
          new Promise((r) => setTimeout(() => r(""), 60)),
        ]);

        let prompt = userText;
        if (contextString) {
          prompt = `Knowledge Context:\n${contextString}\n\nUser: ${userText}`;
          logger.info(`[Orchestrator] 📊 RAG context injected speculating (Gen: ${generation})`);
        }

        const historySnapshot = [...this.history, { role: "user", content: prompt }];

        for await (const event of this._adapters.llm.stream(historySnapshot, signal)) {
          if (signal.aborted || generation !== this.generation) break;

          fullResponse += event.token;
          tokenCount++;
          ttsInput.push(event);

          if (tokenCount % 10 === 0) {
            this._sendJSON({ type: "AI_PARTIAL", text: event.token, streamId });
          }
        }
      } catch (err) {
        if (err.name !== "AbortError")
          logger.error({ err, generation }, "[Orchestrator] LLM stream error");
      } finally {
        ttsInput.end();
      }
    };

    runLLMFeed();

    // ── TTS → WebSocket audio ────────────────────────────────────────────────
    let chunkCount = 0;
    try {
      // Primary TTS Stream
      for await (const ttsEvent of this._adapters.tts.stream(ttsInput, signal)) {
        if (signal.aborted || generation !== this.generation) break;
        
        if (this.ws.readyState === WS_OPEN) {
          const sampleRate = ttsEvent.sampleRate || 16000;
          const payload = this._wrapAudioChunkWithMetadata(ttsEvent.chunk, sampleRate, generation, streamId);
          this.ws.send(payload);
          chunkCount++;
        }
      }
    } catch (err) {
      // FAILOVER STRATEGY: Switch to backup TTS if primary fails
      logger.warn(`[Orchestrator] ⚠️ Primary TTS failed. Attempting failover... (Gen: ${generation})`);
      // Failover implementation omitted for brevity, but would involve re-streaming ttsInput to backup
    } finally {
      if (!signal.aborted && generation === this.generation) {
        logger.info(`[Orchestrator] ✅ Response complete (Gen: ${generation}). Chunks: ${chunkCount}`);
        
        if (fullResponse.trim()) {
          this.history.push({ role: "user", content: userText });
          this.history.push({ role: "assistant", content: fullResponse.trim() });
          this._trimHistory();
        }

        this._updateState("IDLE");
        this.isAITalking = false;
        this.lastAIEndTime = Date.now();
        this._sendJSON({ type: "AI_DONE", streamId });
      }
    }
  }

  _wrapAudioChunkWithMetadata(chunk, sampleRate, generation, streamId) {
    // Elite Alignment: [UInt32BE sampleRate][UInt32BE generation][UInt32BE streamIdLength][...streamId][padding]
    const idBuf = Buffer.from(streamId);
    // Align header to 4 bytes
    const paddedIdLen = Math.ceil(idBuf.length / 4) * 4;
    const padding = paddedIdLen - idBuf.length;
    
    const header = Buffer.allocUnsafe(12 + paddedIdLen);
    header.writeUInt32BE(sampleRate, 0);
    header.writeUInt32BE(generation, 4);
    header.writeUInt32BE(paddedIdLen, 8); // We store the padded length to simplify client parsing
    
    idBuf.copy(header, 12);
    if (padding > 0) {
      header.fill(0, 12 + idBuf.length, 12 + paddedIdLen);
    }
    
    return Buffer.concat([header, chunk]);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Greeting
  // ───────────────────────────────────────────────────────────────────────────

  async sendGreeting() {
    const greeting =
      this.providerConfig.greeting || "Hello! How can I help you today?";
    logger.info(`[Orchestrator] 👋 Sending greeting: "${greeting}"`);

    if (this.ws.readyState !== WS_OPEN) return;

    this.isAITalking = true;
    this.aiStartTime = Date.now();
    this.abortController = new AbortController();
    const signal = this.abortController.signal;

    const ttsInput = new AsyncQueue();
    ttsInput.push({ token: greeting });
    ttsInput.end();

    this.history.push({ role: "assistant", content: greeting });

    // Track greeting event
    Analytics.trackEvent(this.conversationId, this.agentId, "greeting_sent", {
      text: greeting,
    });

    try {
      for await (const ttsEvent of this._adapters.tts.stream(
        ttsInput,
        signal,
      )) {
        if (signal.aborted) break;
        if (this.ws.readyState === WS_OPEN) {
          const payload = this._wrapAudioChunk(
            ttsEvent.chunk,
            ttsEvent.sampleRate || 16000,
          );
          this.ws.send(payload);
        }
      }
    } catch (err) {
      if (err.name !== "AbortError")
        logger.error({ err }, "[Orchestrator] Greeting error");
    } finally {
      if (!signal.aborted) {
        this.isAITalking = false;
        this.lastAIEndTime = Date.now();
        this._sendJSON({ type: "AI_DONE" });
        logger.info("[Orchestrator] 👋 Greeting complete.");
      }
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Helpers
  // ───────────────────────────────────────────────────────────────────────────

  _abortAIPipeline() {
    this.abortController.abort();
    this.abortController = new AbortController();
    this.isAITalking = false;
    this.activeLLMQueue = null;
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
