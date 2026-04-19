import WebSocket from "ws";
import { AsyncQueue } from "../../utils/asyncQueue.js";

/**
 * ElevenLabsTTS adapter
 * Uses ElevenLabs WebSocket streaming API for ultra-low latency.
 * Yields: { type: 'TTS_AUDIO', chunk: Buffer, sampleRate: 24000 }
 *
 * API Docs: https://elevenlabs.io/docs/api-reference/text-to-speech/websocket
 * Output: mp3_44100_128 — but we request pcm_24000 for raw audio compatibility.
 */
export class ElevenLabsTTS {
  constructor(config = {}) {
    this.apiKey = config.apiKey || process.env.ELEVENLABS_API_KEY;
    this.voiceId = config.voiceId || process.env.ELEVENLABS_VOICE_ID;
  }

  get name() {
    return "elevenlabs";
  }
  get sampleRate() {
    return 24000;
  }

  /**
   * @param {AsyncIterable} tokenIterable  - LLM tokens: { type, token }
   * @param {AbortSignal}   signal         - abort to cancel
   * @returns {AsyncGenerator}
   */
  async *stream(tokenIterable, signal) {
    if (!this.apiKey || !this.voiceId) {
      throw new Error("[TTS:ElevenLabs] apiKey or voiceId is missing.");
    }

    const audioQueue = new AsyncQueue();
    let isWsOpen = false;

    // Use 'pcm_24000' format for raw PCM output at 24kHz, compatible with Web Audio API
    const url = `wss://api.elevenlabs.io/v1/text-to-speech/${this.voiceId}/stream-input?model_id=eleven_turbo_v2_5&output_format=pcm_24000`;

    const ws = new WebSocket(url, {
      headers: { "xi-api-key": this.apiKey },
    });

    ws.on("open", () => {
      isWsOpen = true;
      console.log("[TTS:ElevenLabs] WebSocket connection open.");

      // ElevenLabs requires a BOS (beginning-of-stream) message first
      ws.send(
        JSON.stringify({
          text: " ",
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.8,
            use_speaker_boost: true,
          },
          xi_api_key: this.apiKey,
        }),
      );
    });

    ws.on("message", (data) => {
      try {
        const msg = JSON.parse(data.toString());

        if (msg.audio) {
          // audio is base64-encoded PCM
          const audioBuffer = Buffer.from(msg.audio, "base64");
          audioQueue.push({ type: "AUDIO", chunk: audioBuffer });
        }

        if (msg.isFinal) {
          audioQueue.push({ type: "CLOSE" });
        }

        if (msg.error) {
          console.error("[TTS:ElevenLabs] API Error:", msg.error);
          audioQueue.push({ type: "ERROR" });
        }
      } catch (err) {
        // Binary frame — ElevenLabs sometimes sends raw binary on certain endpoints
        if (Buffer.isBuffer(data)) {
          audioQueue.push({ type: "AUDIO", chunk: data });
        }
      }
    });

    ws.on("close", () => {
      isWsOpen = false;
      audioQueue.push({ type: "CLOSE" });
      console.log("[TTS:ElevenLabs] Connection closed.");
    });

    ws.on("error", (err) => {
      console.error("[TTS:ElevenLabs] WS Error:", err.message);
      audioQueue.push({ type: "ERROR" });
    });

    // Feed LLM tokens to ElevenLabs in background
    const feedTask = (async () => {
      try {
        for await (const event of tokenIterable) {
          if (signal?.aborted) break;
          while (!isWsOpen && !signal?.aborted) {
            await new Promise((r) => setTimeout(r, 10));
          }
          if (isWsOpen && event.token) {
            ws.send(JSON.stringify({ text: event.token }));
          }
        }
        // EOS (end of stream) — empty string signals completion
        if (isWsOpen) {
          ws.send(JSON.stringify({ text: "" }));
        }
      } catch (err) {
        console.error("[TTS:ElevenLabs] Feed error:", err.message);
      }
    })();

    // Yield audio chunks
    try {
      while (true) {
        if (signal?.aborted) {
          console.log("[TTS:ElevenLabs] Aborted.");
          break;
        }
        const event = await audioQueue.next();
        if (!event || event.type === "CLOSE" || event.type === "ERROR") break;
        if (event.type === "AUDIO") {
          yield {
            type: "TTS_AUDIO",
            chunk: event.chunk,
            sampleRate: this.sampleRate,
          };
        }
      }
    } finally {
      if (ws.readyState === WebSocket.OPEN) ws.close();
      console.log("[TTS:ElevenLabs] Generator exiting.");
    }
  }
}
