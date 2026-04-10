export class PluginManager {
  constructor(voice) {
    this.voice = voice;
    this.plugins = [];
  }

  use(plugin) {
    if (!plugin || !plugin.name || typeof plugin.setup !== "function") {
      throw new Error("Plugin must provide {name, setup(voice)}");
    }

    this.plugins.push(plugin);
    plugin.setup(this.voice);
    return this.voice;
  }

  async emit(hook, ctx) {
    for (const plugin of this.plugins) {
      const fn = plugin[hook];
      if (typeof fn === "function") {
        try {
          await fn.call(plugin, ctx);
        } catch (error) {
          console.warn(
            `[VoiceWidget] Plugin ${plugin.name} failed on ${hook}:`,
            error,
          );
        }
      }
    }
  }
}
