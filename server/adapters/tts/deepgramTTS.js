import WebSocket from 'ws';
import { AsyncQueue } from '../../utils/asyncQueue.js';

const DEFAULT_VOICE = 'aura-2-thalia-en';

/**
 * DeepgramTTS adapter
 * Streams tokens into Deepgram Aura TTS via WebSocket.
 * Yields: { type: 'TTS_AUDIO', chunk: Buffer, sampleRate: 16000 }
 */
export class DeepgramTTS {
  get name() { return 'deepgram'; }
  get sampleRate() { return 16000; }

  /**
   * @param {AsyncIterable} tokenIterable  - LLM tokens: { type, token }
   * @param {AbortSignal}   signal         - abort to cancel
   * @returns {AsyncGenerator}
   */
  async *stream(tokenIterable, signal) {
    if (!process.env.DEEPGRAM_API_KEY_Voice) {
      throw new Error('[TTS:Deepgram] DEEPGRAM_API_KEY_Voice not set.');
    }

    const voice = process.env.DEEPGRAM_VOICE || DEFAULT_VOICE;
    const audioQueue = new AsyncQueue();
    let isWsOpen = false;

    const url = `wss://api.deepgram.com/v1/speak?model=${voice}&encoding=linear16&sample_rate=16000`;
    const ws = new WebSocket(url, {
      headers: { Authorization: `Token ${process.env.DEEPGRAM_API_KEY_Voice}` },
    });

    ws.on('open', () => {
      isWsOpen = true;
      console.log('[TTS:Deepgram] Connection open.');
    });

    ws.on('message', (data, isBinary) => {
      if (isBinary) {
        audioQueue.push({ type: 'AUDIO', chunk: data });
      } else {
        try {
          const msg = JSON.parse(data.toString());
          if (msg.type === 'Metadata') {
            console.log('[TTS:Deepgram] Metadata received.');
          }
        } catch (_) {}
      }
    });

    ws.on('close', () => {
      isWsOpen = false;
      audioQueue.push({ type: 'CLOSE' });
      console.log('[TTS:Deepgram] Connection closed.');
    });

    ws.on('error', (err) => {
      console.error('[TTS:Deepgram] Error:', err.message);
      audioQueue.push({ type: 'ERROR' });
    });

    // Feed LLM tokens to Deepgram in background
    const feedTask = (async () => {
      try {
        for await (const event of tokenIterable) {
          if (signal?.aborted) break;
          // Wait for WS to open
          while (!isWsOpen && !signal?.aborted) {
            await new Promise((r) => setTimeout(r, 10));
          }
          if (isWsOpen && event.token) {
            ws.send(JSON.stringify({ type: 'Speak', text: event.token }));
          }
        }
        if (isWsOpen) {
          ws.send(JSON.stringify({ type: 'Flush' }));
        }
      } catch (err) {
        console.error('[TTS:Deepgram] Feed error:', err.message);
      }
    })();

    // Yield audio chunks
    try {
      while (true) {
        if (signal?.aborted) {
          console.log('[TTS:Deepgram] Aborted.');
          break;
        }
        const event = await audioQueue.next();
        if (!event || event.type === 'CLOSE' || event.type === 'ERROR') break;
        if (event.type === 'AUDIO') {
          yield { type: 'TTS_AUDIO', chunk: event.chunk, sampleRate: this.sampleRate };
        }
      }
    } finally {
      if (ws.readyState === WebSocket.OPEN) ws.close();
      console.log('[TTS:Deepgram] Generator exiting.');
    }
  }
}
