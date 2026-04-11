export class AgentManager {
  constructor(defaultConfig = {}) {
    this.agents = new Map();
    this.currentAgentId = null;
    this.defaultConfig = defaultConfig;
  }

  registerAgent(name, config) {
    this.agents.set(name, { ...this.defaultConfig, ...config, name });
  }

  switchAgent(name) {
    const agent = this.agents.get(name);
    if (!agent) {
      throw new Error(`Agent not found: ${name}`);
    }
    this.currentAgentId = name;
    return agent;
  }

  get activeAgent() {
    return this.currentAgentId ? this.agents.get(this.currentAgentId) : null;
  }
}
