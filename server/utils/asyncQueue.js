/**
 * AsyncQueue — async iterable FIFO queue with proper cleanup.
 * Used to pipe data between async generators across the STT→LLM→TTS pipeline.
 */
export class AsyncQueue {
  constructor() {
    this.resolvers = [];
    this.promises = [];
    this.isEnded = false;
  }

  push(item) {
    if (this.isEnded) return;
    if (this.resolvers.length > 0) {
      const resolve = this.resolvers.shift();
      resolve({ value: item, done: false });
    } else {
      this.promises.push(Promise.resolve({ value: item, done: false }));
    }
  }

  end() {
    if (this.isEnded) return;
    this.isEnded = true;
    // Flush all pending waiters with done:true
    while (this.resolvers.length > 0) {
      this.resolvers.shift()({ done: true });
    }
    this.promises.push(Promise.resolve({ done: true }));
  }

  /**
   * Reset — immediately terminates all current and future consumers.
   * Call this on interruption to unblock any awaiting `for await` loops.
   */
  reset() {
    this.promises = [];
    this.isEnded = true;
    while (this.resolvers.length > 0) {
      this.resolvers.shift()({ done: true });
    }
  }

  clear() {
    this.promises = [];
    // Don't touch resolvers — they're live awaits that need resolution
  }

  async next() {
    if (this.promises.length > 0) {
      const p = this.promises.shift();
      const res = await p;
      return res.done ? null : res.value;
    }
    return new Promise((resolve) => {
      this.resolvers.push((res) => resolve(res.done ? null : res.value));
    });
  }

  [Symbol.asyncIterator]() {
    return {
      next: () => {
        if (this.promises.length > 0) {
          return this.promises.shift();
        }
        return new Promise((resolve) => this.resolvers.push(resolve));
      },
    };
  }
}
