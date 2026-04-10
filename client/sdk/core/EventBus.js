export class EventBus {
  constructor() {
    this.listeners = new Map();
  }

  on(event, fn) {
    const list = this.listeners.get(event) || [];
    list.push(fn);
    this.listeners.set(event, list);
    return () => this.off(event, fn);
  }

  off(event, fn) {
    const list = this.listeners.get(event);
    if (!list) return;
    this.listeners.set(
      event,
      list.filter((listener) => listener !== fn),
    );
  }

  emit(event, payload) {
    (this.listeners.get(event) || []).forEach((fn) => {
      try {
        fn(payload);
      } catch (error) {
        console.warn(`[VoiceWidget] Event handler error for ${event}:`, error);
      }
    });
  }
}
