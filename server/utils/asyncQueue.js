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
    this.isEnded = true;
    if (this.resolvers.length > 0) {
      const resolve = this.resolvers.shift();
      resolve({ done: true });
    } else {
      this.promises.push(Promise.resolve({ done: true }));
    }
  }

  clear() {
    this.promises = [];
    // We don't clear resolvers as those are pending awaits that need a result (usually an interruption)
  }

  // Manual next() support
  async next() {
    if (this.promises.length > 0) {
      const p = this.promises.shift();
      const res = await p;
      return res.done ? null : res.value;
    }
    return new Promise((resolve) => {
      this.resolvers.push((res) => {
        resolve(res.done ? null : res.value);
      });
    });
  }

  [Symbol.asyncIterator]() {
    return {
      next: () => {
        if (this.promises.length > 0) {
          return this.promises.shift();
        } else {
          return new Promise((resolve) => this.resolvers.push(resolve));
        }
      },
    };
  }
}
