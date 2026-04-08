import { STTStream } from "../services/sttStream.js";
import { LLMStream } from "../services/llmStream.js";
import { TTSStream } from "../services/ttsStream.js";
import { RollingAudioBuffer } from "../utils/audioBuffer.js";
import { AsyncQueue } from "../utils/asyncQueue.js";
import WebSocket from "ws";

export class VoiceOrchestrator {
  constructor(ws) {
    this.ws = ws;
    this.audioBuffer = new RollingAudioBuffer(5, 16000, 2); // 5 sec rolling buffer
    this.audioQueue = new AsyncQueue();

    this.isAITalking = false;
    this.abortController = new AbortController();
    this.llmQueue = null;
    this.activeAudioQueue = null;

    // Pre-warm the TTS connection to eliminate handshake latency on the first response.
    this.dgTTSWs = null;
    this.initTTSConnection();

    this.runSTTPipeline();
  }

  initTTSConnection() {
    const dgUrl =
      "wss://api.deepgram.com/v1/speak?model=aura-asteria-en&encoding=linear16&sample_rate=16000";
    this.dgTTSWs = new WebSocket(dgUrl, {
      headers: {
        Authorization: `Token ${process.env.DEEPGRAM_API_KEY}`,
      },
    });

    this.dgTTSWs.on("open", () => {
      console.log("[Orchestrator] Deepgram Aura TTS (Pre-warmed) open.");
    });

    this.dgTTSWs.on("message", (data, isBinary) => {
      if (isBinary && this.activeAudioQueue) {
        // Feed the active turn's queue.
        this.activeAudioQueue.push({ type: "AUDIO", chunk: data });
      }
    });

    this.dgTTSWs.on("close", () => {
      console.log("[Orchestrator] TTS connection closed. Reconnecting...");
      setTimeout(() => this.initTTSConnection(), 1000);
    });

    this.dgTTSWs.on("error", (err) => {
      console.error("[Orchestrator] TTS Connection Error:", err);
    });
  }

  handleIncomingAudio(chunk) {
    this.audioBuffer.addChunk(chunk);
    this.audioQueue.push(chunk);
  }

  async runSTTPipeline() {
    console.log("[Orchestrator] Starting STT Pipeline");
    // Standard recovery loop: if the STT connection drops (due to silence or error),
    // we automatically restart the stream so the AI never stops listening.
    while (true) {
      try {
        const alwaysListeningSignal = new AbortController().signal;
        for await (const sttEvent of STTStream(
          this.audioQueue,
          alwaysListeningSignal,
        )) {
          if (sttEvent.type === "CLOSE") break; // Closed or timed out, restart via while loop

          if (sttEvent.type === "PARTIAL_TRANSCRIPT") {
            this.handleTurnTaking(sttEvent);
          }
        }
      } catch (err) {
        console.error("[Orchestrator] STT Pipeline Error, restarting...", err);
      }
      // Wait a moment before restarting to avoid tight loops on persistent errors
      await new Promise((r) => setTimeout(r, 1000));
    }
  }

  handleTurnTaking(sttEvent) {
    const { text, isFinal } = sttEvent;
    const now = Date.now();

    // 3) Interruption Engine detection
    // If the AI is currently talking and the user speaks, we cancel AI output.
    if (this.isAITalking && now - this.aiStartTime > 500) {
      console.log(
        "[Orchestrator] Interruption detected! User spoke while AI was generating.",
      );

      this.abortController.abort();
      this.audioBuffer.clear();
      if (this.activeAudioQueue) {
        this.activeAudioQueue.push({ type: "STOP" });
        this.activeAudioQueue = null;
      }
      this.ws.send(JSON.stringify({ type: "INTERRUPT" }));

      this.isAITalking = false;
      this.llmQueue = null;
    } else if (this.isAITalking) {
      return;
    }

    // Only trigger LLM when we have a final transcript to ensure coherence.
    // In low-latency mode (200ms endpointing), this is still effectively instant.
    if (isFinal && text && !this.llmQueue) {
      console.log("[Orchestrator] Turn-taking: Spawning real AI response");
      this.isAITalking = true;
      this.aiStartTime = Date.now();
      this.abortController = new AbortController();
      this.llmQueue = new AsyncQueue();

      this.runAIResponsePipeline(
        this.llmQueue,
        this.abortController.signal,
      ).catch((e) => {
        if (e.name !== "AbortError") console.error("Pipeline error:", e);
      });

      // Feed the finalized text to the LLM
      this.llmQueue.push({ type: "PARTIAL_TRANSCRIPT", text, isFinal: true });
    }
  }

  async runAIResponsePipeline(llmInput, signal) {
    const llmOutput = LLMStream(llmInput, signal);
    const ttsInput = new AsyncQueue();
    this.activeAudioQueue = new AsyncQueue();
    const currentQueue = this.activeAudioQueue;

    // 4) Token buffering window (150ms)
    // Runs in parallel to intercept LLM output and batch tokens for better TTS cadence.
    const runLLMBuffering = async () => {
      let isFirstToken = true;
      try {
        for await (const llmEvent of llmOutput) {
          if (signal.aborted) break;

          if (isFirstToken) {
            // Wait 80ms upon the first token generated to gather a short buffer of context
            // before feeding to TTS, reducing choppy playback.
            await new Promise((r) => setTimeout(r, 80));
            isFirstToken = false;
          }

          if (signal.aborted) break;
          // Push token downstream
          ttsInput.push(llmEvent);
        }
      } catch (err) {
        // stream may abort
      } finally {
        ttsInput.end();
      }
    };

    runLLMBuffering();

    // Consume the TTS stream and push back binary immediately via our zero-delay pipeline
    try {
      for await (const ttsEvent of TTSStream(
        ttsInput,
        signal,
        this.dgTTSWs,
        currentQueue,
      )) {
        if (signal.aborted) break;

        // Ensure we send binary payload
        if (this.ws.readyState === 1) {
          // OPEN
          this.ws.send(ttsEvent.chunk);
        }
      }
    } catch (err) {
      // abort might throw
    } finally {
      if (!signal.aborted) {
        console.log(
          "[Orchestrator] AI response finished natively without interruption.",
        );
        this.isAITalking = false;
        this.llmQueue = null;
      }
    }
  }

  cleanup() {
    this.abortController.abort();
    this.audioBuffer.clear();
    if (this.activeAudioQueue) {
      this.activeAudioQueue.push({ type: "STOP" });
    }
    if (this.dgTTSWs) {
      this.dgTTSWs.close();
    }
  }
}
