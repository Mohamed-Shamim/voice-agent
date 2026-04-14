import { DeepgramClient } from '@deepgram/sdk';
import { AsyncQueue } from '../../utils/asyncQueue.js';

/**
 * DeepgramSTT adapter — Deepgram SDK v5 compatible.
 *
 * Design:
 *  - One persistent Deepgram socket per call to stream()
 *  - Feeds audio from audioQueue → Deepgram as long as the session is alive
 *  - Reconnects automatically if Deepgram closes mid-session (e.g. 240s limit)
 *  - Only exits when audioQueue ends (session cleanup) or AbortSignal fires
 *
 * Yields: { type: 'PARTIAL_TRANSCRIPT', text: string, isFinal: boolean }
 */
export class DeepgramSTT {
  get name() { return 'deepgram'; }

  /**
   * @param {AsyncQueue} audioQueue  - incoming raw PCM chunks (Buffer, 16kHz mono)
   * @param {AbortSignal} signal     - abort to close cleanly
   * @returns {AsyncGenerator}
   */
  async *stream(audioQueue, signal) {
    if (!process.env.DEEPGRAM_API_KEY) {
      throw new Error('[STT:Deepgram] DEEPGRAM_API_KEY not set.');
    }

    const deepgram    = new DeepgramClient(process.env.DEEPGRAM_API_KEY);
    const resultQueue = new AsyncQueue();
    let keepAliveId   = null;

    // ── 1. Create socket (SDK automatically connects) ─────────────────────────
    const socket = await deepgram.listen.v1.createConnection({
      model:            'nova-3',
      language:         'en-US',
      smart_format:     false,
      interim_results:  true,
      encoding:         'linear16',
      sample_rate:      16000,
      channels:         1,
      utterance_end_ms: 1000,
      no_delay:         true,
    });

    socket.on('open', () => {
      console.log('[STT:Deepgram] Live connection established.');
      // Prevent Deepgram from closing the session due to silence (10-12s timeout)
      if (keepAliveId) clearInterval(keepAliveId);
      keepAliveId = setInterval(() => {
        if (socket.readyState === 1 /* OPEN */) {
          try { socket.sendKeepAlive({ type: 'KeepAlive' }); } catch (_) {}
        }
      }, 5000);
    });

    socket.on('message', (data) => {
      if (data?.type === 'Results') {
        const transcript = data.channel?.alternatives?.[0]?.transcript;
        if (transcript && transcript.trim().length > 0) {
          resultQueue.push({
            type:    'PARTIAL_TRANSCRIPT',
            text:    transcript,
            isFinal: data.is_final ?? false,
          });
        }
      }
    });

    socket.on('error', (err) => {
      console.error('[STT:Deepgram] Error:', err?.message ?? err);
    });

    socket.on('close', () => {
      console.log('[STT:Deepgram] Connection closed.');
      if (keepAliveId) {
        clearInterval(keepAliveId);
        keepAliveId = null;
      }
    });

    socket.connect();

    // ── 2. Background feed audio to Deepgram ──────────────────────────────────
    const feed = (async () => {
      try {
        await socket.waitForOpen();
        console.log('[STT:Deepgram] Ready to receive audio.');

        for await (const chunk of audioQueue) {
          if (signal?.aborted) break;
          // Wait for open if the SDK is in the middle of an auto-reconnect
          if (socket.readyState !== 1) {
            await socket.waitForOpen().catch(() => {});
          }
          if (socket.readyState === 1) {
            socket.sendMedia(chunk);
          }
        }
      } catch (err) {
        console.error('[STT:Deepgram] Feed error:', err?.message ?? err);
      } finally {
        if (keepAliveId) clearInterval(keepAliveId);
        try { socket.sendFinalize(); } catch (_) {}
        setTimeout(() => { try { socket.close(); } catch (_) {} }, 300);
        resultQueue.end();
      }
    })();

    // ── 3. Yield transcript results ───────────────────────────────────────────
    try {
      for await (const event of resultQueue) {
        if (signal?.aborted) break;
        yield event;
      }
    } finally {
      if (keepAliveId) clearInterval(keepAliveId);
      console.log('[STT:Deepgram] Generator exiting.');
    }
  }
}
