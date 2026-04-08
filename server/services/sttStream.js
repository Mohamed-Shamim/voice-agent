import { DeepgramClient } from "@deepgram/sdk";
import { AsyncQueue } from "../utils/asyncQueue.js";

/**
 * STTStream wraps Deepgram's live transcription in an async generator.
 * Optimized for Vapi-like ultra-low latency performance.
 */
export async function* STTStream(audioIterable, abortSignal) {
  if (!process.env.DEEPGRAM_API_KEY) {
    throw new Error(
      "DEEPGRAM_API_KEY is not defined in environment variables.",
    );
  }

  const deepgram = new DeepgramClient(process.env.DEEPGRAM_API_KEY);
  const resultQueue = new AsyncQueue();

  // Create a live transcription connection
  const connection = await deepgram.listen.v1.createConnection({
    model: "nova-3", // Upgraded to Nova-3 for superior speed and accuracy
    language: "en-US",
    smart_format: false, // Formatting adds processing time, keep disabled
    interim_results: true,
    encoding: "linear16",
    sample_rate: 16000,
    channels: 1,
    // endpointing: 200, // Reduced from 300ms for faster end-of-turn detection
    utterance_end_ms: 1000,
    no_delay: true, // Aggressive buffering reduction
  });

  connection.on("open", () => {
    console.log("[STT] Deepgram Live connection established.");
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
    } else if (data.type === "Metadata") {
      console.log("[STT] Deepgram Metadata:", data);
    }
  });

  connection.on("error", (err) => {
    console.error("[STT] Deepgram error:", err);
    resultQueue.end();
  });

  connection.on("close", () => {
    console.log("[STT] Deepgram Live connection closed.");
    resultQueue.end();
  });

  // Start the connection
  connection.connect();

  // Task to feed audio chunks from our iterable into Deepgram
  const audioFeedTask = (async () => {
    try {
      // Wait for connection to open before sending data
      await connection.waitForOpen();

      for await (const chunk of audioIterable) {
        if (abortSignal?.aborted) {
          console.log("[STT] Audio feed aborted by signal.");
          break;
        }

        // Deepgram Live supports raw Buffer or ArrayBuffer
        connection.sendMedia(chunk);
      }
    } catch (err) {
      console.error("[STT] Error during audio feeding:", err);
    } finally {
      // Gracefully tell Deepgram we are done after a small safety window
      setTimeout(() => {
        try {
          connection.sendFinalize({ type: "Finalize" });
        } catch (e) {
          // Connection might already be closed
        }
      }, 500);
    }
  })();

  // Yield results from the ResultQueue as they arrive from Deepgram
  try {
    for await (const sttEvent of resultQueue) {
      if (abortSignal?.aborted) break;
      yield sttEvent;
    }
  } finally {
    // Ensure we don't leave dangling listeners/connections
    try {
      connection.sendFinalize({ type: "Finalize" });
    } catch (e) {
      // Ignored
    }
  }
}
