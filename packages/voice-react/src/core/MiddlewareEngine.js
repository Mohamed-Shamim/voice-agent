export class MiddlewareEngine {
  constructor() {
    this.middleware = [];
  }

  use(fn) {
    this.middleware.push(fn);
  }

  async run(ctx) {
    let index = -1;

    const dispatch = async (i) => {
      if (i <= index) throw new Error("next() called multiple times");
      index = i;
      const fn = this.middleware[i];
      if (!fn) return;
      let called = false;

      await fn(ctx, async () => {
        if (called) throw new Error("next() called multiple times");
        called = true;
        return dispatch(i + 1);
      });
    };

    await dispatch(0);
  }
}
