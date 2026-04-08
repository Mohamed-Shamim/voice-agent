import EventEmitter from 'events';

// Create a central event bus for cross-module communication within a single session
// Note: In a real multi-user backend, we wouldn't use a single global bus for everyone,
// but rather pass an instance of EventBus per connection/orchestrator.
// For this minimal single-session system, a class or creating per orchestration is better.
export class SessionEventBus extends EventEmitter {
  constructor() {
    super();
    // Increase max listeners since we have multiple interconnected streaming services
    this.setMaxListeners(20);
  }
}
