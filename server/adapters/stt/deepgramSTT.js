import { DeepgramClient } from '@deepgram/sdk';
import { AsyncQueue } from '../../utils/asyncQueue.js';

/**
 * DeepgramSTT adapter
 * Wraps Deepgram live transcription in an async generator.
 * Yields: { type: 'PARTIAL_TRANSCRIPT', text, isFinal }
 */
export class DeepgramSTT {
  get name() { return 'deepgram'; }

  /**
   * @param {AsyncQueue} audioQueue  - incoming raw PCM chunks (Int16, 16kHz, mono)
   * @param {AbortSignal} signal     - abort to close cleanly
   * @returns {AsyncGenerator}
   */
  async *stream(audioQueue, signal) {
    if (!process.env.DEEPGRAM_API_KEY) {
      throw new Error('[STT:Deepgram] DEEPGRAM_API_KEY not set.');
    }

    const deepgram = new DeepgramClient(process.env.DEEPGRAM_API_KEY);
    const resultQueue = new AsyncQueue();

    // Establish live transcription connection
    const connection = await deepgram.listen.v1.createConnection({
      model: 'nova-3',
      language: 'en-US',
      smart_format: false,
      interim_results: true,
      encoding: 'linear16',
      sample_rate: 16000,
      channels: 1,
      utterance_end_ms: 1000,
      no_delay: true,
    });

    connection.on('open', () => {
      console.log('[STT:Deepgram] Live connection established.');
    });

    connection.on('message', (data) => {
      if (data.type === 'Results') {
        const transcript = data.channel?.alternatives?.[0]?.transcript;
        if (transcript && transcript.trim().length > 0) {
          resultQueue.push({
            type: 'PARTIAL_TRANSCRIPT',
            text: transcript,
            isFinal: data.is_final,
          });
        }
      }
    });

    connection.on('error', (err) => {
      console.error('[STT:Deepgram] Error:', err.message || err);
      resultQueue.end();
    });

    connection.on('close', () => {
      console.log('[STT:Deepgram] Connection closed.');
      resultQueue.end();
    });

    connection.connect();

    // Feed audio chunks into Deepgram in the background
    const feedTask = (async () => {
      try {
        await connection.waitForOpen();
        for await (const chunk of audioQueue) {
          if (signal?.aborted) break;
          connection.sendMedia(chunk);
        }
      } catch (err) {
        console.error('[STT:Deepgram] Feed error:', err.message);
      } finally {
        // Give Deepgram a moment to flush final results
        setTimeout(() => {
          try { connection.sendFinalize({ type: 'Finalize' }); } catch (_) {}
        }, 500);
      }
    })();

    // Yield results as they arrive
    try {
      for await (const event of resultQueue) {
        if (signal?.aborted) break;
        yield event;
      }
    } finally {
      try { connection.sendFinalize({ type: 'Finalize' }); } catch (_) {}
      console.log('[STT:Deepgram] Generator exiting.');
    }
  }
}
