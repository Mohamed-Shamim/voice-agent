import { EventBus } from "./EventBus.js";
import { MiddlewareEngine } from "./MiddlewareEngine.js";
import { PluginManager } from "./PluginManager.js";
import { AgentManager } from "./AgentManager.js";
import { WebSocketTransport } from "../transport/WebSocketTransport.js";
import { Player } from "../audio/Player.js";
import { Recorder } from "../audio/Recorder.js";

const DEFAULT_CONFIG = {
  wsUrl: "",
  apiKey: "",
  llm: "gpt-4o",
  tts: "deepgram",
  voiceId: "default",
  systemPrompt: "You are a helpful assistant.",
  theme: "dark",
  agent: null,
};

export class VoiceClient {
  constructor(config = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.events = new EventBus();
    this.middleware = new MiddlewareEngine();
    this.plugins = new PluginManager(this);
    this.agents = new AgentManager(this.config);
    this.transport = null;
    this.transcriptBuffer = "";
    this.isConnected = false;
    this.isSpeaking = false;
    this.isRunning = false;
    this.messages = [];
    this.pendingConfig = {};
    this.configUpdateTimer = null;

    this.player = new Player({
      onStatusChange: (isPlaying) => {
        this.isSpeaking = isPlaying;
        this.events.emit(isPlaying ? "speech-start" : "speech-end");
      }
    });
    
    this.recorder = new Recorder({
      onAudioData: (data, metadata) => this.sendAudioData(data, metadata),
    });

    this.activeGeneration = 0;
    this.activeStreamId = null;
    this.regionalEndpoints = config.regionalEndpoints || [
      { id: "asia-south", url: "https://asia.vami.ai" },
      { id: "us-east", url: "https://us.vami.ai" },
      { id: "eu-west", url: "https://eu.vami.ai" }
    ];

    this._initializeDefaults();
  }

  _initializeDefaults() {
    this.middleware.use(async (ctx, next) => {
      if (!ctx.prompt) {
        ctx.prompt = this.config.systemPrompt;
      }
      await next();
    });
  }

  use(plugin) {
    return this.plugins.use(plugin);
  }

  useMiddleware(fn) {
    this.middleware.use(fn);
    return this;
  }

  registerAgent(name, config) {
    this.agents.registerAgent(name, config);
    return this;
  }

  switchAgent(name) {
    const agent = this.agents.switchAgent(name);
    this.setConfig(agent);
    this.events.emit("agentSwitched", { agent });
    return this;
  }

  on(event, fn) {
    return this.events.on(event, fn);
  }

  off(event, fn) {
    this.events.off(event, fn);
    return this;
  }

  async createTransport() {
    if (!this.config.wsUrl) {
      throw new Error("wsUrl is required to create transport");
    }

    this.transport = new WebSocketTransport({
      wsUrl: this.config.wsUrl,
      apiKey: this.config.apiKey,
      stt: this.config.stt,
      llm: this.config.llm,
      tts: this.config.tts,
      greeting: this.config.greeting,
      onOpen: () => this._handleOpen(),
      onClose: (e) => this._handleClose(e),
      onError: (err) => this._handleError(err),
      onMessage: (msg) => this._handleMessage(msg),
    });
  }

  async start() {
    if (this.isRunning) return this;
    
    this.events.emit("pre-connecting");
    
    // 1. Regional Handshake (Optimization Phase 1)
    const winner = await this._preConnectHandshake();
    if (winner) {
      this.config.wsUrl = winner.url.replace("https://", "wss://").replace("http://", "ws://");
      logger.info(`[VoiceClient] 🌍 Best region selected: ${winner.id} (${winner.latency}ms)`);
    }

    // 2. Resume audio context
    await this.player.resume();
    
    await this.createTransport();
    this.isRunning = true;
    this.transport.connect();
    
    await this.recorder.start();
    
    this.events.emit("start");
    await this.plugins.emit("onConnect", { config: this.config });
    return this;
  }

  async _preConnectHandshake() {
    if (!this.regionalEndpoints || this.regionalEndpoints.length === 0) return null;

    const pings = this.regionalEndpoints.map(async (endpoint) => {
      const start = performance.now();
      try {
        await fetch(`${endpoint.url}/health`, { mode: "no-cors", cache: "no-cache" });
        return { ...endpoint, latency: performance.now() - start };
      } catch (e) {
        return { ...endpoint, latency: 9999 };
      }
    });

    const results = await Promise.all(pings);
    return results.sort((a, b) => a.latency - b.latency)[0];
  }

  stop() {
    this.recorder.stop();
    this.transport?.destroy();
    this.isRunning = false;
    this.isConnected = false;
    this.events.emit("stop");
    this.events.emit("disconnect");
    this.plugins.emit("onDestroy", {});
    return this;
  }

  async setConfig(update = {}) {
    this.config = { ...this.config, ...update };
    this.pendingConfig = { ...this.pendingConfig, ...update };

    if (this.configUpdateTimer) {
      clearTimeout(this.configUpdateTimer);
    }

    this.configUpdateTimer = setTimeout(() => {
      if (this.isConnected) {
        this.transport.patchConfig(this.pendingConfig);
      }
      this.configUpdateTimer = null;
      this.pendingConfig = {};
    }, 120);

    return this;
  }

  async sendAudioData(audioBuffer, metadata = {}) {
    const ctx = {
      stage: "INPUT_AUDIO",
      audioBuffer,
      config: this.config,
      metadata,
    };

    await this.middleware.run(ctx);
    this.events.emit("audioChunk", ctx.audioBuffer);

    if (this.isConnected) {
      this.transport.send(ctx.audioBuffer, ctx.metadata);
    }

    return this;
  }

  async _handleOpen() {
    this.isConnected = true;
    this.events.emit("connect");
    await this.plugins.emit("onConnect", { config: this.config });
  }

  async _handleClose(event) {
    this.isConnected = false;
    this.events.emit("disconnect", event);
  }

  _handleError(error) {
    this.events.emit("error", error);
  }

  async _handleMessage(message) {
    // 1. Binary Message (PCM Audio + Elite Metadata)
    if (message instanceof ArrayBuffer) {
      if (message.byteLength < 12) return;
      
      const view = new DataView(message);
      const sampleRate = view.getUint32(0);
      const generation = view.getUint32(4);
      const idLen = view.getUint32(8);
      
      const streamIdRaw = new TextDecoder().decode(message.slice(12, 12 + idLen));
      const streamId = streamIdRaw.replace(/\0/g, ''); // Remove alignment padding
      const pcmData = message.slice(12 + idLen);
      
      // Elite Race Protection: Ignore audio from old generations
      if (generation < this.activeGeneration) {
        return;
      }
      
      this.activeGeneration = generation;
      this.activeStreamId = streamId;

      this.player.feed(pcmData, sampleRate);
      return;
    }

    if (!message || typeof message.type !== "string") return;

    switch (message.type) {
      case "STATE_CHANGE":
        this.events.emit("state-change", message.state);
        break;
      case "INTERRUPT":
        if (message.streamId === this.activeStreamId || !message.streamId) {
          this.player.clearQueue();
          this.events.emit("interrupted");
        }
        break;
        this.transcriptBuffer = message.payload;
        this.events.emit("transcript:partial", message.payload);
        await this.plugins.emit("onTranscript", {
          transcript: message.payload,
          partial: true,
        });
        break;
      case "FINAL_TRANSCRIPT":
        this.messages.push({ role: "user", text: message.payload });
        this.events.emit("transcript:final", message.payload);
        await this.plugins.emit("onTranscript", {
          transcript: message.payload,
          partial: false,
        });
        break;
      case "LLM_REQUEST":
        await this._processLLMRequest(message.payload);
        break;
      case "LLM_RESPONSE":
        await this._processResponse(message.payload);
        break;
      case "TTS_AUDIO":
        await this._processTTS(message.payload);
        break;
      default:
        this.events.emit("message", message);
        break;
    }
  }

  async _processLLMRequest(payload) {
    const ctx = {
      stage: "LLM_REQUEST",
      transcript: this.transcriptBuffer,
      prompt: payload.prompt || this.config.systemPrompt,
      response: null,
      audioBuffer: null,
      config: this.config,
      metadata: payload.metadata || {},
    };

    await this.middleware.run(ctx);
    this.events.emit("llmRequest", ctx);
  }

  async _processResponse(payload) {
    const ctx = {
      stage: "LLM_RESPONSE",
      transcript: this.transcriptBuffer,
      prompt: this.config.systemPrompt,
      response: payload.text,
      audioBuffer: payload.audioBuffer,
      config: this.config,
      metadata: payload.metadata || {},
    };

    await this.middleware.run(ctx);
    this.messages.push({ role: "assistant", text: ctx.response });
    this.events.emit("response:final", ctx.response);
    await this.plugins.emit("onResponse", ctx);
  }

  async _processTTS(payload) {
    const ctx = {
      stage: "TTS_SYNTHESIS",
      transcript: this.transcriptBuffer,
      prompt: this.config.systemPrompt,
      response: payload.text,
      audioBuffer: payload.audioBuffer,
      config: this.config,
      metadata: payload.metadata || {},
    };

    await this.middleware.run(ctx);
    this.events.emit("audioReady", ctx.audioBuffer);
    await this.plugins.emit("onResponse", ctx);
  }
}
