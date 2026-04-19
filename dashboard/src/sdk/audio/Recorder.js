export class Recorder {
  constructor({ onAudioData }) {
    this.onAudioData = onAudioData;
    this.mediaStream = null;
    this.processor = null;
    this.audioContext = null;
  }

  async start() {
    this.audioContext = new (window.AudioContext || window.webkitAudioContext)({
      sampleRate: 16000, // force 16kHz capture to match backend expectation
    });

    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: true,
    });
    const source = this.audioContext.createMediaStreamSource(this.mediaStream);

    // Inline worklet script
    const workletCode = `
      class RecorderProcessor extends AudioWorkletProcessor {
        constructor() {
          super();
          this.noiseFloor = 0;
          this.samplesCount = 0;
        }
        
        process(inputs) {
          const input = inputs[0];
          if (input && input.length > 0) {
            const float32 = input[0];
            const int16 = new Int16Array(float32.length);
            
            let sumSq = 0;
            for (let i = 0; i < float32.length; i++) {
              let s = Math.max(-1, Math.min(1, float32[i]));
              sumSq += s * s;
              int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
            }

            // Continuous Calibration: Root Mean Square (RMS) energy
            const rms = Math.sqrt(sumSq / float32.length);
            
            // First 1.5s: fast calibration
            // After 1.5s: moving average (0.99 old / 0.01 new)
            if (this.samplesCount < 100) { // Approx 1.5s at 16khz/128 chunk
               this.noiseFloor = (this.noiseFloor * this.samplesCount + rms) / (this.samplesCount + 1);
            } else {
               this.noiseFloor = this.noiseFloor * 0.995 + rms * 0.005;
            }
            this.samplesCount++;

            this.port.postMessage({
              audio: int16.buffer,
              energy: rms,
              noiseFloor: this.noiseFloor
            }, [int16.buffer]);
          }
          return true;
        }
      }
      registerProcessor('recorder-processor', RecorderProcessor);
    `;

    const blob = new Blob([workletCode], { type: "application/javascript" });
    const url = URL.createObjectURL(blob);

    await this.audioContext.audioWorklet.addModule(url);
    this.processor = new AudioWorkletNode(
      this.audioContext,
      "recorder-processor",
    );

    this.processor.port.onmessage = (e) => {
      const { audio, energy, noiseFloor } = e.data;
      this.onAudioData?.(audio, { energy, noiseFloor });
    };

    source.connect(this.processor);
    this.processor.connect(this.audioContext.destination);
  }

  stop() {
    this.processor?.disconnect();
    this.mediaStream?.getTracks().forEach((track) => track.stop());
    this.audioContext?.close();
    this.processor = null;
    this.mediaStream = null;
    this.audioContext = null;
  }
}
