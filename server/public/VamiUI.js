/**
 * vami UI — Design Token UI Engine
 * Premium CSS isolation using Shadow DOM with Glassmorphism.
 */
export default class VamiUI {
  constructor(core) {
    this.core = core;
    this.shadow = null;
    this.isOpen = false;
    this.config = core.config.ui || {};
    
    // Design Tokens
    this.tokens = {
      primary: '#7c3aed',
      secondary: '#6366f1',
      bg: 'rgba(10, 8, 30, 0.95)',
      text: '#ffffff',
      accent: '#a78bfa',
      radius: '24px',
      ... (this.config.tokens || {})
    };
  }

  init() {
    if (this.config.autoRender === false) return;

    const container = document.createElement('div');
    container.id = 'vami-widget-root';
    document.body.appendChild(container);
    this.shadow = container.attachShadow({ mode: 'open' });
    
    this._renderStyles();
    this._renderDOM();
    this._bindEvents();
    
    console.log('[vami] UI initialized.');
  }

  _renderStyles() {
    const style = document.createElement('style');
    style.textContent = `
      :host {
        --vami-primary: ${this.tokens.primary};
        --vami-secondary: ${this.tokens.secondary};
        --vami-bg: ${this.tokens.bg};
        --vami-text: ${this.tokens.text};
        --vami-accent: ${this.tokens.accent};
        --vami-radius: ${this.tokens.radius};
      }
      
      * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
      
      .vami-toggle { 
        position: fixed; bottom: 24px; right: 24px; width: 64px; height: 64px; border-radius: 50%; cursor: pointer; border: none; z-index: 10000;
        background: linear-gradient(135deg, var(--vami-primary), var(--vami-secondary)); color: #fff; display: flex; align-items: center; justify-content: center;
        box-shadow: 0 8px 32px rgba(124, 58, 237, 0.4); transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
      }
      .vami-toggle:hover { transform: scale(1.1); box-shadow: 0 12px 40px rgba(124, 58, 237, 0.6); }
      .vami-toggle svg { width: 28px; height: 28px; transition: transform 0.3s; }
      .vami-toggle.active svg { transform: rotate(135deg); }

      .vami-panel { 
        position: fixed; bottom: 100px; right: 24px; width: 380px; height: 600px; max-height: calc(100vh - 120px); border-radius: var(--vami-radius); z-index: 9999;
        background: var(--vami-bg); backdrop-filter: blur(24px); border: 1px solid rgba(255, 255, 255, 0.1);
        box-shadow: 0 24px 80px rgba(0, 0, 0, 0.5); display: flex; flex-direction: column; overflow: hidden;
        transform-origin: bottom right; transform: scale(0.9) translateY(20px); opacity: 0; pointer-events: none; transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
      }
      .vami-panel.open { transform: scale(1) translateY(0); opacity: 1; pointer-events: all; }

      .vami-header { padding: 24px; background: rgba(255,255,255,0.03); border-bottom: 1px solid rgba(255,255,255,0.05); display: flex; align-items: center; gap: 14px; }
      .vami-avatar { width: 44px; height: 44px; border-radius: 50%; background: linear-gradient(135deg, var(--vami-primary), var(--vami-secondary)); display: flex; align-items: center; justify-content: center; position: relative; }
      .vami-avatar-pulse { position: absolute; inset: -4px; border-radius: 50%; border: 2px solid var(--vami-accent); opacity: 0; }
      .vami-avatar-pulse.active { animation: ring-pulse 2s infinite; opacity: 1; }
      @keyframes ring-pulse { 0% { transform: scale(1); opacity: 0.5; } 100% { transform: scale(1.5); opacity: 0; } }

      .vami-body { flex: 1; padding: 24px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 20px; }
      .vami-visualizer { display: flex; align-items: center; gap: 4px; height: 40px; }
      .vami-bar { width: 4px; height: 8px; background: var(--vami-accent); border-radius: 2px; transition: height 0.1s; }
      .vami-bar.active { animation: bar-dance 1s infinite alternate; }
      @keyframes bar-dance { from { height: 8px; } to { height: 32px; } }

      .vami-status-text { font-size: 14px; color: rgba(255,255,255,0.6); font-weight: 500; letter-spacing: 0.5px; text-transform: uppercase; }
      .vami-transcript { font-size: 18px; color: var(--vami-text); line-height: 1.4; max-width: 80%; }

      .vami-footer { padding: 24px; display: flex; justify-content: center; }
      .vami-action-btn { 
        width: 72px; height: 72px; border-radius: 50%; border: none; cursor: pointer; 
        background: linear-gradient(135deg, var(--vami-primary), var(--vami-secondary));
        box-shadow: 0 8px 16px rgba(124, 58, 237, 0.4); display: flex; align-items: center; justify-content: center; transition: all 0.3s;
      }
      .vami-action-btn.active { background: #ef4444; box-shadow: 0 0 24px rgba(239, 68, 68, 0.5); }
      .vami-action-btn svg { width: 28px; height: 28px; color: #fff; }
    `;
    this.shadow.appendChild(style);
  }

  _renderDOM() {
    this.panel = document.createElement('div');
    this.panel.className = 'vami-panel';
    this.panel.innerHTML = `
      <div class="vami-header">
        <div class="vami-avatar">
          <div class="vami-avatar-pulse" id="avatar-pulse"></div>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z"/>
          </svg>
        </div>
        <div style="text-align: left">
          <div style="font-weight: 700; color: white">AntiGravity AI</div>
          <div class="vami-status-text" id="status-text" style="font-size: 11px">Ready to help</div>
        </div>
      </div>
      <div class="vami-body">
        <div class="vami-visualizer">
          ${Array(5).fill('<div class="vami-bar"></div>').join('')}
        </div>
        <div class="vami-transcript" id="transcript">Tap the mic to start talking</div>
      </div>
      <div class="vami-footer">
        <button class="vami-action-btn" id="action-btn">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 2a3 3 0 0 1 3 3v7a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3z"/>
            <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3M8 22h8"/>
          </svg>
        </button>
      </div>
    `;

    this.toggle = document.createElement('button');
    this.toggle.className = 'vami-toggle';
    this.toggle.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
      </svg>
    `;

    this.shadow.appendChild(this.panel);
    this.shadow.appendChild(this.toggle);

    this.$status = this.shadow.querySelector('#status-text');
    this.$transcript = this.shadow.querySelector('#transcript');
    this.$actionBtn = this.shadow.querySelector('#action-btn');
    this.$pulse = this.shadow.querySelector('#avatar-pulse');
    this.$bars = Array.from(this.shadow.querySelectorAll('.vami-bar'));
  }

  _bindEvents() {
    this.toggle.addEventListener('click', () => {
      this.isOpen = !this.isOpen;
      this.panel.classList.toggle('open', this.isOpen);
      this.toggle.classList.toggle('active', this.isOpen);
    });

    this.$actionBtn.addEventListener('click', () => this.core.toggle());

    // State Machine Listeners
    this.core.on('state_change', state => this._updateStateUI(state));
    this.core.on('user_transcript', text => this.$transcript.textContent = text);
    this.core.on('assistant_stream', text => this.$transcript.textContent = text);
    
    // Domain Error Fallback
    this.core.on('error', err => {
      if (err.code === 'DOMAIN_NOT_ALLOWED') {
        this.$status.textContent = 'Auth Error';
        this.$transcript.textContent = 'This domain is not authorized to use this agent.';
      }
    });
  }

  _updateStateUI(state) {
    this.$status.textContent = state.toUpperCase();
    this.$actionBtn.classList.toggle('active', state !== 'idle');
    this.$pulse.classList.toggle('active', state === 'speaking' || state === 'thinking');
    
    this.$bars.forEach((bar, i) => {
      bar.classList.toggle('active', state === 'speaking' || state === 'listening');
      if (state === 'idle') bar.style.height = '8px';
    });

    if (state === 'listening') this.$transcript.textContent = 'Listening...';
    if (state === 'thinking') this.$transcript.textContent = 'Thinking...';
  }
}
