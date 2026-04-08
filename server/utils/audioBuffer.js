/**
 * AudioBuffer maintains a rolling buffer of 5 seconds max (by default) 
 * to prevent memory spikes in an indefinitely streaming environment.
 * Assumes: 16-bit PCM, 16kHz, mono
 */
export class RollingAudioBuffer {
  // 5 seconds * 16000 samples/sec * 2 bytes/sample = 160000 bytes max
  constructor(maxSeconds = 5, sampleRate = 16000, bytesPerSample = 2) {
    this.maxBytes = maxSeconds * sampleRate * bytesPerSample;
    this.chunks = [];
    this.currentLength = 0;
  }
  
  addChunk(chunk) {
    this.chunks.push(chunk);
    this.currentLength += chunk.length;
    
    // Enforce rolling window by removing oldest chunks
    while (this.currentLength > this.maxBytes && this.chunks.length > 0) {
      const removed = this.chunks.shift();
      this.currentLength -= removed.length;
    }
  }

  clear() {
    this.chunks = [];
    this.currentLength = 0;
  }
  
  getTotalLength() {
    return this.currentLength;
  }
}
