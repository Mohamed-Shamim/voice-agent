/**
 * vami Core — Production-grade AI Voice Engine
 * Low-latency, state-driven engine for real-time voice interaction.
 */
export default class VamiCore {
  constructor(config = {}) {
    this.config = {
      apiKey: null,
      agentId: null,
      wsUrl: 'ws://localhost:3000',
      behavior: { mode: 'sales', memory: true, smartGreeting: true },
      session: { id: 'auto', persist: true },
      ...config
    };

    this.ws = null;
    this.audioCtx = null;
    this.state = 'idle'; // idle | listening | thinking | speaking
    this.pendingAudioBuffers = [];
    this.eventListeners = {};
    this.sessionId = this._initSession();
    this.token = null;
    this.tokenExpiry = null;
    
    this.HTTP_URL = this.config.wsUrl.replace(/^ws(s)?:\/\//, (_, s) => `http${s || ''}://`);
  }

  // ── Session & Auth ─────────────────────────────────────────────────────────

  _initSession() {
    if (!this.config.session.persist) return 'anon_' + Math.random().toString(36).substring(7);
    let sid = localStorage.getItem('vami_session_id');
    if (!sid || sid === 'auto') {
      sid = 'vami_' + Math.random().toString(36).substring(2, 11);
      localStorage.setItem('vami_session_id', sid);
    }
    return sid;
  }

  async _getToken(retryCount = 0) {
    if (this.token && this.tokenExpiry > Date.now()) return this.token;

    try {
      const res = await fetch(`${this.HTTP_URL}/api/widget/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: this.config.apiKey,
          agentId: this.config.agentId
        })
      });

      if (res.status === 403) {
        this.emit('error', { code: 'DOMAIN_NOT_ALLOWED', message: 'This domain is not authorized.' });
        throw new Error('DOMAIN_NOT_ALLOWED');
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch token');

      this.token = data.token;
      this.tokenExpiry = Date.now() + (data.expiresIn || 600) * 1000 - 30000;
      return this.token;
    } catch (err) {
      if (retryCount < 3 && err.message !== 'DOMAIN_NOT_ALLOWED') {
        return this._getToken(retryCount + 1);
      }
      throw err;
    }
  }

  // ── Lifecycle ────────────────────────────────────────────────────────────

  async prewarm(signals = {}) {
    try {
      const res = await fetch(`${this.HTTP_URL}/api/widget/prewarm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId: this.config.agentId,
          sessionId: this.sessionId,
          signals: { ...signals, behavior: this.config.behavior }
        })
      });

      if (res.ok) {
        const data = await res.json();
        window.__VAMI_PREWARM__ = data;
        this.emit('prewarm', data);
      }
    } catch (err) {}
  }

  async start() {
    if (this.ws?.readyState === WebSocket.OPEN) return;
    this._setState('listening');

    try {
      const token = await this._getToken();
      const wsUrl = `${this.config.wsUrl}/voice?token=${token}&sessionId=${this.sessionId}`;
      
      await this._initAudio();
      this._initWebSocket(wsUrl);
      this._startMic();
      
      this.emit('call_start');
    } catch (err) {
      this._setState('idle');
      this.emit('error', err);
    }
  }

  stop() {
    this._stopMic();
    this.ws?.close();
    this.ws = null;
    this._setState('idle');
    this.emit('call_end');
  }

  toggle() {
    if (this.state === 'idle') this.start();
    else this.stop();
  }

  sendMessage(text) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'USER_TEXT', text }));
    }
  }

  // ── Internal Helpers ───────────────────────────────────────────────────────

  _setState(state) {
    this.state = state;
    this.emit('state_change', state);
  }

  async _initAudio() {
    if (!this.audioCtx) {
      this.audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
    }
    if (this.audioCtx.state === 'suspended') await this.audioCtx.resume();
  }

  _initWebSocket(url) {
    this.ws = new WebSocket(url);
    this.ws.binaryType = 'arraybuffer';

    this.ws.onopen = () => this.emit('ready');
    this.ws.onmessage = (e) => this._handleWSMessage(e);
    this.ws.onclose = () => this._setState('idle');
    this.ws.onerror = (err) => this.emit('error', err);
  }

  _handleWSMessage(event) {
    if (event.data instanceof ArrayBuffer) {
      this._handleAudioData(event.data);
      return;
    }

    try {
      const data = JSON.parse(event.data);
      switch (data.type) {
        case 'TRANSCRIPT':
          this.emit('user_transcript', data.text);
          break;
        case 'AI_PARTIAL':
          this._setState('speaking');
          this.emit('assistant_stream', data.text);
          break;
        case 'AI_DONE':
          this.emit('assistant_response', data.text);
          break;
        case 'INTERRUPT':
          this._interrupt();
          break;
      }
    } catch (e) {}
  }

  async _handleAudioData(data) {
    const dv = new DataView(data);
    if (data.byteLength < 4) return;
    const sampleRate = dv.getUint32(0, false);
    const pcm = new Int16Array(data, 4);
    
    this.pendingAudioBuffers.push({ pcm, sampleRate });
    if (this.state !== 'speaking') this._setState('speaking');
    if (!this.isPlaying) this._drainAudio();
  }

  async _drainAudio() {
    this.isPlaying = true;
    while (this.pendingAudioBuffers.length > 0) {
      const { pcm, sampleRate } = this.pendingAudioBuffers.shift();
      await this._playPCM(pcm, sampleRate);
    }
    this.isPlaying = false;
    if (this.state === 'speaking') this._setState('listening');
  }

  _playPCM(pcm, sampleRate) {
    return new Promise(resolve => {
      const floats = new Float32Array(pcm.length);
      for (let i = 0; i < pcm.length; i++) floats[i] = pcm[i] / 32768;
      
      const buf = this.audioCtx.createBuffer(1, floats.length, sampleRate);
      buf.copyToChannel(floats, 0);
      const src = this.audioCtx.createBufferSource();
      src.buffer = buf;
      src.connect(this.audioCtx.destination);
      src.onended = resolve;
      src.start();
      this._activeSource = src;
    });
  }

  _interrupt() {
    this.pendingAudioBuffers = [];
    if (this._activeSource) {
      try { this._activeSource.stop(); } catch(e) {}
    }
    this._setState('listening');
  }

  async _startMic() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const source = this.audioCtx.createMediaStreamSource(stream);
      const processor = this.audioCtx.createScriptProcessor(4096, 1, 1);
      
      processor.onaudioprocess = (e) => {
        if (this.state !== 'listening') return;
        const f32 = e.inputBuffer.getChannelData(0);
        const i16 = new Int16Array(f32.length);
        for (let i = 0; i < f32.length; i++) {
          i16[i] = Math.max(-32768, Math.min(32767, f32[i] * 32768));
        }
        if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(i16.buffer);
      };

      source.connect(processor);
      processor.connect(this.audioCtx.destination);
      this._micStream = stream;
      this._processor = processor;
    } catch (err) {
      this.emit('error', 'Microphone access denied');
    }
  }

  _stopMic() {
    if (this._processor) this._processor.disconnect();
    if (this._micStream) this._micStream.getTracks().forEach(t => t.stop());
  }

  // ── Event System ──────────────────────────────────────────────────────────

  on(event, cb) {
    (this.eventListeners[event] = this.eventListeners[event] || []).push(cb);
    return this;
  }

  emit(event, data) {
    (this.eventListeners[event] || []).forEach(cb => cb(data));
  }
}
