import { STTStream } from "../services/sttStream.js";
import { LLMStream } from "../services/llmStream.js";
import { TTSStream } from "../services/ttsStream.js";
import { RollingAudioBuffer } from "../utils/audioBuffer.js";
import { AsyncQueue } from "../utils/asyncQueue.js";

export class VoiceOrchestrator {
  constructor(ws) {
    this.ws = ws;
    this.audioBuffer = new RollingAudioBuffer(5, 16000, 2); // 5 sec rolling buffer
    this.audioQueue = new AsyncQueue();

    this.isAITalking = false;
    this.abortController = new AbortController();
    this.llmQueue = null;

    this.runSTTPipeline();
    this.sendGreeting();
  }

  handleIncomingAudio(chunk) {
    this.audioBuffer.addChunk(chunk);
    this.audioQueue.push(chunk);
  }

  async runSTTPipeline() {
    try {
      console.log("[Orchestrator] Starting STT Pipeline");
      // STT consumes continuous audio chunks. It is never aborted so that we can always hear user.
      const alwaysListeningSignal = new AbortController().signal;
      for await (const sttEvent of STTStream(
        this.audioQueue,
        alwaysListeningSignal,
      )) {
        if (sttEvent.type === "PARTIAL_TRANSCRIPT") {
          this.handleTurnTaking(sttEvent);
        }
      }
    } catch (err) {
      console.error("[Orchestrator] STT Pipeline Error:", err);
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
      for await (const ttsEvent of TTSStream(ttsInput, signal)) {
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

  async sendGreeting() {
    const greeting = "Hello! How can I assist you today?";
    console.log(`[Orchestrator] Sending initial greeting: "${greeting}"`);

    // Guard: Don't greet if we're already busy or cleaning up
    if (this.ws.readyState !== 1) return;

    this.isAITalking = true;
    this.aiStartTime = Date.now();
    this.abortController = new AbortController();
    const signal = this.abortController.signal;

    // We bypass LLM for the fixed greeting and feed directly to TTS
    const ttsInput = new AsyncQueue();
    ttsInput.push({ token: greeting });
    ttsInput.end();

    try {
      for await (const ttsEvent of TTSStream(ttsInput, signal)) {
        if (signal.aborted) break;

        if (this.ws.readyState === 1) {
          this.ws.send(ttsEvent.chunk);
        }
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        console.error("[Orchestrator] Greeting stream error:", err);
      }
    } finally {
      if (!signal.aborted) {
        console.log("[Orchestrator] Initial greeting finished.");
        this.isAITalking = false;
      }
    }
  }

  cleanup() {
    this.abortController.abort();
    this.audioBuffer.clear();
  }
}
