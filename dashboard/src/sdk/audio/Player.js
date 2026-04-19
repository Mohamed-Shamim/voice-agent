export class Player {
  constructor({ onStatusChange } = {}) {
    this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    this.onStatusChange = onStatusChange;
    this.isPlaying = false;
    this.processor = null;
    this.isReady = false;
    this._initWorklet();
  }

  async _initWorklet() {
    const outputSampleRate = this.audioContext.sampleRate;
    const workletCode = `
      class PlaybackProcessor extends AudioWorkletProcessor {
        constructor() {
          super();
          this.buffer = new Float32Array(0);
          this.isPrebuffering = true;
          this.prebufferLimit = 5 * 320; // 100ms of 16k audio
          
          this.sourceSampleRate = 16000;
          this.outputSampleRate = ${outputSampleRate};
          this.resampleRatio = this.sourceSampleRate / this.outputSampleRate;
          this.resamplePhase = 0;

          this.port.onmessage = (e) => {
            if (e.data.type === 'AUDIO') {
              const newSamples = new Float32Array(e.data.samples);
              const combined = new Float32Array(this.buffer.length + newSamples.length);
              combined.set(this.buffer);
              combined.set(newSamples, this.buffer.length);
              this.buffer = combined;
              
              if (this.isPrebuffering && this.buffer.length >= this.prebufferLimit) {
                this.isPrebuffering = false;
              }
            } else if (e.data.type === 'CLEAR') {
              this.buffer = new Float32Array(0);
              this.isPrebuffering = true;
              this.resamplePhase = 0;
            }
          };
        }

        process(inputs, outputs) {
          const output = outputs[0][0];
          
          if (this.isPrebuffering) {
            output.fill(0);
            return true;
          }

          let localPhase = this.resamplePhase;

          for (let i = 0; i < output.length; i++) {
            const index = Math.floor(localPhase);
            const nextIndex = index + 1;
            
            if (nextIndex >= this.buffer.length) {
              // Smooth Underflow: Simple 25-sample crossfade to zero
              // Instead of stopping, we just fill silence until more data arrives
              output[i] = 0; 
              continue;
            }

            // Linear Interpolation
            const fraction = localPhase - index;
            output[i] = this.buffer[index] * (1 - fraction) + this.buffer[nextIndex] * fraction;
            
            localPhase += this.resampleRatio;
          }

          // Advance logic: Only consume exactly what we played
          const consume = Math.floor(localPhase);
          if (consume > 0) {
            this.buffer = this.buffer.subarray(Math.min(consume, this.buffer.length));
            this.resamplePhase = localPhase - consume;
          } else {
            this.resamplePhase = localPhase;
          }

          // Status and Dynamic Catch-up
          if (this.buffer.length > 32000) { // > 2sec drift
             this.buffer = this.buffer.subarray(this.buffer.length - 16000); // Jump to last 1sec
          }

          this.port.postMessage({ type: 'STATUS', isPlaying: this.buffer.length > 0 });
          return true;
        }
      }
      registerProcessor('playback-processor', PlaybackProcessor);
    `;

    const blob = new Blob([workletCode], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    await this.audioContext.audioWorklet.addModule(url);
    
    this.processor = new AudioWorkletNode(this.audioContext, 'playback-processor');
    this.processor.connect(this.audioContext.destination);
    
    this.processor.port.onmessage = (e) => {
      if (e.data.type === 'STATUS') {
        const playing = e.data.isPlaying;
        if (playing !== this.isPlaying) {
          this.isPlaying = playing;
          this.onStatusChange?.(playing);
        }
      }
    };
    
    this.isReady = true;
  }

  async feed(pcmBuffer, sampleRate = 16000) {
    if (!this.isReady) {
      await new Promise(r => setTimeout(r, 50));
      if (!this.isReady) return;
    }

    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }

    const int16 = new Int16Array(pcmBuffer);
    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) {
      float32[i] = int16[i] / 32768.0;
    }

    this.processor.port.postMessage({ type: 'AUDIO', samples: float32.buffer }, [float32.buffer]);
  }

  clearQueue() {
    this.processor?.port.postMessage({ type: 'CLEAR' });
    this.isPlaying = false;
    this.onStatusChange?.(false);
  }

  resume() {
    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }
  }
}
