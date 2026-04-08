import WebSocket from "ws";

/**
 * TTSStream connects to Deepgram's Aura TTS via WebSockets for ultra-low latency.
 * It feeds LLM tokens to Deepgram as they arrive and yields binary PCM audio chunks.
 */
const voice = "aura-2-thalia-en";

class AsyncQueue {
  constructor() {
    this.queue = [];
    this.resolvers = [];
  }

  push(value) {
    if (this.resolvers.length > 0) {
      const resolve = this.resolvers.shift();
      resolve(value);
    } else {
      this.queue.push(value);
    }
  }

  async next() {
    if (this.queue.length > 0) {
      return this.queue.shift();
    }
    return new Promise((resolve) => this.resolvers.push(resolve));
  }
}

export async function* TTSStream(tokenIterable, abortSignal) {
  const audioQueue = new AsyncQueue();
  let isWsOpen = false;

  const dgUrl = `wss://api.deepgram.com/v1/speak?model=${voice}&encoding=linear16&sample_rate=16000`;
  const ws = new WebSocket(dgUrl, {
    headers: {
      Authorization: `Token ${process.env.DEEPGRAM_API_KEY_Voice}`,
    },
  });

  ws.on("open", () => {
    isWsOpen = true;
    console.log("[TTS] Deepgram Aura connection open.");
  });

  ws.on("message", (data, isBinary) => {
    if (isBinary) {
      audioQueue.push({ type: "AUDIO", chunk: data });
    } else {
      const msg = JSON.parse(data.toString());
      if (msg.type === "Metadata") {
        console.log("[TTS] Received Deepgram Metadata.");
      }
    }
  });

  ws.on("close", () => {
    isWsOpen = false;
    audioQueue.push({ type: "CLOSE" });
    console.log("[TTS] Deepgram Aura connection closed.");
  });

  ws.on("error", (err) => {
    console.error("[TTS] Deepgram Aura Error:", err);
    audioQueue.push({ type: "ERROR", error: err });
  });

  // Producer: Consume tokens and feed to Deepgram
  const feedTokens = async () => {
    try {
      for await (const tokenEvent of tokenIterable) {
        if (abortSignal.aborted) break;

        // Wait for WS to be open before sending
        while (!isWsOpen && !abortSignal.aborted) {
          await new Promise((r) => setTimeout(r, 10));
        }

        if (isWsOpen && tokenEvent.token) {
          ws.send(JSON.stringify({ type: "Speak", text: tokenEvent.token }));
        }
      }
      // Signify end of text stream
      if (isWsOpen) {
        ws.send(JSON.stringify({ type: "Flush" }));
      }
    } catch (err) {
      console.error("[TTS] Token feeding error:", err);
    }
  };

  // Start feeding in the background
  feedTokens();

  // Consumer: Yield audio chunks as they arrive from Deepgram
  while (true) {
    if (abortSignal.aborted) {
      console.log("[TTS] Stream aborted.");
      ws.close();
      break;
    }

    const event = await audioQueue.next();

    if (event.type === "CLOSE" || event.type === "ERROR") {
      break;
    }

    if (event.type === "AUDIO") {
      yield { type: "TTS_AUDIO", chunk: event.chunk };
    }
  }

  // Cleanup
  if (ws.readyState === WebSocket.OPEN) {
    ws.close();
  }
}
