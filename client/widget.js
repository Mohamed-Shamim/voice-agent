(function(global, doc) {
  const VERSION = '2.0.0';

  const SDK_SCRIPT_URL = (function() {
    const script = doc.currentScript || doc.querySelector('script[src*="widget.js"]');
    if (script && script.src) {
      return new URL(script.src, doc.baseURI).href;
    }
    return doc.baseURI;
  })();

  const BASE_URL = SDK_SCRIPT_URL.replace(/widget\.js(?:\?.*)?$/, '');

  function resolveAssetPath(relativePath) {
    return new URL(relativePath, BASE_URL).href;
  }

  async function loadVoiceClient() {
    const module = await import(resolveAssetPath('sdk/core/VoiceClient.js'));
    return module.VoiceClient;
  }

  class SessionProxy {
    constructor(config) {
      this.ready = loadVoiceClient().then((VoiceClient) => {
        this.client = new VoiceClient(config);
        return this.client;
      });
    }

    _invoke(method, ...args) {
      this.ready = this.ready.then((client) => {
        if (!client || typeof client[method] !== 'function') {
          throw new Error(`VoiceWidget method not available: ${method}`);
        }
        return client[method](...args);
      });
      return this;
    }

    use(plugin) {
      return this._invoke('use', plugin);
    }

    useMiddleware(fn) {
      return this._invoke('useMiddleware', fn);
    }

    registerAgent(name, config) {
      return this._invoke('registerAgent', name, config);
    }

    switchAgent(name) {
      return this._invoke('switchAgent', name);
    }

    setConfig(config) {
      return this._invoke('setConfig', config);
    }

    start() {
      return this._invoke('start');
    }

    stop() {
      return this._invoke('stop');
    }

    toggle() {
      return this.ready.then((client) => {
        if (client.isRunning) {
          return client.stop();
        }
        return client.start();
      });
    }

    on(event, fn) {
      return this._invoke('on', event, fn);
    }

    off(event, fn) {
      return this._invoke('off', event, fn);
    }

    destroy() {
      return this._invoke('destroy');
    }

    async getState() {
      const client = await this.ready;
      return client.isRunning ? 'running' : 'stopped';
    }
  }

  let _activeSession = null;

  const VoiceWidget = {
    version: VERSION,

    create(config = {}) {
      if (_activeSession) {
        console.warn('[VoiceWidget] Returning existing session instance.');
        return _activeSession;
      }

      _activeSession = new SessionProxy(config);
      return _activeSession;
    },

    init(config = {}) {
      return VoiceWidget.create(config);
    },

    on(event, fn) {
      if (!_activeSession) {
        _activeSession = new SessionProxy({});
      }
      return _activeSession.on(event, fn);
    },

    off(event, fn) {
      _activeSession?.off(event, fn);
      return VoiceWidget;
    },

    destroy() {
      _activeSession?.destroy();
      _activeSession = null;
      return VoiceWidget;
    },
  };

  function getAutoInitScript() {
    return (
      doc.currentScript ||
      doc.querySelector('script[src*="widget.js"]') ||
      doc.querySelector('script[data-api-key]')
    );
  }

  function autoInit() {
    const script = getAutoInitScript();
    if (!script) return;

    const attrs = script.dataset;
    const config = {
      wsUrl: attrs.wsUrl,
      apiKey: attrs.apiKey,
      llm: attrs.llm,
      tts: attrs.tts,
      stt: attrs.stt,
      voiceId: attrs.voiceId,
      systemPrompt: attrs.systemPrompt,
      theme: attrs.theme,
      position: attrs.position,
      container: attrs.container,
    };

    if (!config.wsUrl && !config.apiKey) return;

    const session = VoiceWidget.create(config);
    if (attrs.autoStart === 'true' || attrs.autoStart === '' ) {
      session.start();
    }
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', autoInit);
  } else {
    autoInit();
  }

  global.VoiceWidget = VoiceWidget;
})(window, document);
