export class Player {
  constructor({ onStatusChange } = {}) {
    this.audioContext = new (
      window.AudioContext || window.webkitAudioContext
    )();
    this.queue = Promise.resolve();
    this.onStatusChange = onStatusChange;
    this.isPlaying = false;
    this._activeNodes = 0;
    this._activeSources = new Set(); // Track active nodes for interruption
  }

  async feed(pcmBuffer, sampleRate = 16000) {
    if (!this.audioContext) return;

    // PCM is 16-bit linear (Int16), convert to Float32 for Web Audio
    const int16Array = new Int16Array(pcmBuffer);
    const float32Array = new Float32Array(int16Array.length);
    for (let i = 0; i < int16Array.length; i++) {
      float32Array[i] = int16Array[i] / 32768.0;
    }

    const audioBuffer = this.audioContext.createBuffer(1, float32Array.length, sampleRate);
    audioBuffer.getChannelData(0).set(float32Array);

    this.queue = this.queue.then(() => {
      if (!this.isPlaying) {
        this.isPlaying = true;
        this.onStatusChange?.(true);
      }
      this._activeNodes++;

      const source = this.audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.audioContext.destination);
      
      this._activeSources.add(source);
      source.start();

      return new Promise((resolve) => {
        source.onended = () => {
          this._activeSources.delete(source);
          this._activeNodes--;
          if (this._activeNodes === 0) {
            this.isPlaying = false;
            this.onStatusChange?.(false);
          }
          resolve();
        };
      });
    });
    return this.queue;
  }

  /**
   * Immediately stops all active audio nodes and clears the playback queue.
   */
  interrupt() {
    // 1. Stop all currently playing nodes
    this._activeSources.forEach((source) => {
      try {
        source.stop();
        source.disconnect();
      } catch (e) {
        // Source might already be stopped
      }
    });
    this._activeSources.clear();

    // 2. Reset the queue chain to prevent pending chunks from playing
    this.queue = Promise.resolve();

    // 3. Update status
    this._activeNodes = 0;
    if (this.isPlaying) {
      this.isPlaying = false;
      this.onStatusChange?.(false);
    }
  }

  resume() {
    if (this.audioContext?.state === 'suspended') {
      return this.audioContext.resume();
    }
  }

  destroy() {
    this.interrupt();
    this.audioContext?.close();
    this.audioContext = null;
  }
}
