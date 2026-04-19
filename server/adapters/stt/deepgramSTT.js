import { DeepgramClient } from "@deepgram/sdk";
import { AsyncQueue } from "../../utils/asyncQueue.js";

/**
 * DeepgramSTT adapter — uses Deepgram SDK for live transcription.
 * Optimized for vami ultra-low latency performance.
 */
export class DeepgramSTT {
  constructor(config = {}) {
    this.apiKey = config.apiKey || process.env.DEEPGRAM_API_KEY;
  }

  get name() {
    return "deepgram";
  }

  /**
   * STTStream wraps Deepgram's live transcription in an async generator.
   * @param {AsyncIterable} audioIterable
   * @param {AbortSignal}   abortSignal
   */
  async *stream(audioIterable, abortSignal) {
    if (!this.apiKey) {
      throw new Error("DEEPGRAM_API_KEY is not defined.");
    }

    const deepgram = new DeepgramClient(this.apiKey);
    const resultQueue = new AsyncQueue();

    // Create a live transcription connection
    const connection = await deepgram.listen.v1.createConnection({
      model: "nova-3",
      language: "en-US",
      smart_format: false,
      interim_results: true,
      encoding: "linear16",
      sample_rate: 16000,
      channels: 1,
      utterance_end_ms: 1000,
      no_delay: true,
    });

    connection.on("open", () => {
      console.log("[STT:Deepgram] Live connection established.");
    });

    connection.on("message", (data) => {
      if (data.type === "Results") {
        const transcript = data.channel.alternatives?.[0]?.transcript;
        if (transcript && transcript.trim().length > 0) {
          resultQueue.push({
            type: "PARTIAL_TRANSCRIPT",
            text: transcript,
            isFinal: data.is_final,
            metadata: data.metadata,
          });
        }
      }
    });

    connection.on("error", (err) => {
      console.error("[STT:Deepgram] error:", err);
      resultQueue.end();
    });

    connection.on("close", () => {
      console.log("[STT:Deepgram] connection closed.");
      resultQueue.end();
    });

    connection.connect();

    // Audio feeder task
    (async () => {
      try {
        await connection.waitForOpen();
        for await (const chunk of audioIterable) {
          if (abortSignal?.aborted) break;
          connection.sendMedia(chunk);
        }
      } catch (err) {
        console.error("[STT:Deepgram] Feed error:", err);
      } finally {
        setTimeout(() => {
          try {
            connection.sendFinalize({ type: "Finalize" });
          } catch (e) {}
        }, 500);
      }
    })();

    try {
      for await (const sttEvent of resultQueue) {
        if (abortSignal?.aborted) break;
        yield sttEvent;
      }
    } finally {
      try {
        connection.sendFinalize({ type: "Finalize" });
      } catch (e) {}
    }
  }
}
