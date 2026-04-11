export class Player {
  constructor({ onStatusChange } = {}) {
    this.audioContext = new (
      window.AudioContext || window.webkitAudioContext
    )();
    this.queue = Promise.resolve();
    this.onStatusChange = onStatusChange;
    this.isPlaying = false;
    this._activeNodes = 0;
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
      source.start();

      return new Promise((resolve) => {
        source.onended = () => {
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

  resume() {
    if (this.audioContext?.state === 'suspended') {
      return this.audioContext.resume();
    }
  }

  destroy() {
    this.audioContext?.close();
    this.audioContext = null;
    this.isPlaying = false;
  }
}
