/**
 * Voice AI Widget — Frontend
 *
 * Responsibilities (transport only):
 *  1. Capture microphone audio in ~20ms PCM chunks
 *  2. Send binary chunks to backend WebSocket
 *  3. Receive and play streaming audio chunks from backend
 *  4. Handle JSON control signals: CONNECTED, INTERRUPT, AI_DONE, PROVIDERS_UPDATED
 *  5. Send SET_PROVIDER command when user changes dropdown
 *
 * NO orchestration, NO STT/LLM/TTS logic here.
 */

// ── AudioWorklet code (inlined as Blob to avoid extra HTTP request) ──────────
const WORKLET_CODE = `
class PCMProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.bufferSize = 320; // 20ms at 16kHz
    this.buffer = new Float32Array(this.bufferSize);
    this.bufferIndex = 0;
  }
  process(inputs) {
    const input = inputs[0];
    if (input && input[0]) {
      for (const sample of input[0]) {
        this.buffer[this.bufferIndex++] = sample;
        if (this.bufferIndex >= this.bufferSize) {
          this.port.postMessage(this.buffer.slice());
          this.bufferIndex = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('pcm-processor', PCMProcessor);
`;

// ── DOM references ────────────────────────────────────────────────────────────
const micBtn    = document.getElementById('micBtn');
const micIcon   = document.getElementById('micIcon');
const micLabel  = document.getElementById('micLabel');
const micRing   = document.getElementById('micRing');
const statusDot = document.getElementById('statusDot');
const statusTxt = document.getElementById('statusText');
const ttsSelect = document.getElementById('ttsSelect');
const llmSelect = document.getElementById('llmSelect');
const debugLog  = document.getElementById('debugLog');
const logToggle = document.getElementById('logToggle');
const logArrow  = document.getElementById('logArrow');

// ── State ─────────────────────────────────────────────────────────────────────
let audioCtx     = null;
let ws           = null;
let isRecording  = false;
let isAITalking  = false;
let activeSources = [];
let playbackTime  = 0;
let currentSampleRate = 16000; // default, overridden by audio chunk header

// ── Debug log ─────────────────────────────────────────────────────────────────
logToggle.addEventListener('click', () => {
  const open = debugLog.classList.toggle('visible');
  logArrow.textContent = open ? '▼' : '▶';
  logToggle.setAttribute('aria-expanded', String(open));
});

function log(msg, type = '') {
  console.log(msg);
  const time = new Date().toTimeString().slice(0, 8);
  const div  = document.createElement('div');
  div.className = type;
  div.textContent = `[${time}] ${msg}`;
  debugLog.appendChild(div);
  debugLog.scrollTop = debugLog.scrollHeight;
}

function logError(msg, err) {
  const detail = err ? ` — ${err.message || err}` : '';
  console.error(msg, err);
  log(`ERROR: ${msg}${detail}`, 'err');
}

// ── Status helpers ─────────────────────────────────────────────────────────────
function setStatus(text, state = '') {
  statusTxt.textContent = text;
  statusDot.className = `status-dot${state ? ' ' + state : ''}`;
}

// ── Mic button ─────────────────────────────────────────────────────────────────
micBtn.addEventListener('click', async () => {
  if (!isRecording) {
    await startVoiceSession();
  } else {
    stopVoiceSession();
  }
});

// ── Provider dropdowns ─────────────────────────────────────────────────────────
ttsSelect.addEventListener('change', () => sendProviderChange());
llmSelect.addEventListener('change', () => sendProviderChange());

function sendProviderChange() {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  const config = {
    tts: ttsSelect.value,
    llm: llmSelect.value,
  };
  log(`Switching providers → TTS: ${config.tts} | LLM: ${config.llm}`);
  ws.send(JSON.stringify({ type: 'SET_PROVIDER', providers: config }));
}

// ── Session start ──────────────────────────────────────────────────────────────
async function startVoiceSession() {
  try {
    setStatus('Connecting…');
    log('Starting voice session…');

    audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
    if (audioCtx.state === 'suspended') await audioCtx.resume();

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/voice`;
    log(`Connecting to ${wsUrl}`);

    ws = new WebSocket(wsUrl);
    ws.binaryType = 'arraybuffer';

    ws.onopen = async () => {
      log('WebSocket connected.', 'ok');
      isRecording = true;
      micBtn.classList.add('active');
      micIcon.textContent = '⏹';
      micLabel.textContent = 'Tap to disconnect';
      ttsSelect.disabled = false;
      llmSelect.disabled = false;
      await setupAudioCapture();
    };

    ws.onmessage = handleMessage;
    ws.onerror   = (err) => logError('WebSocket error', err);
    ws.onclose   = (ev) => {
      log(`WebSocket closed — code ${ev.code}`);
      stopVoiceSession();
    };

  } catch (err) {
    logError('Failed to start session', err);
    setStatus('Error', 'error');
  }
}

// ── Message handler ────────────────────────────────────────────────────────────
function handleMessage(event) {
  if (typeof event.data === 'string') {
    try {
      const msg = JSON.parse(event.data);
      switch (msg.type) {
        case 'CONNECTED':
          log(`Server ready. Providers — STT: ${msg.active?.stt} | LLM: ${msg.active?.llm} | TTS: ${msg.active?.tts}`, 'ok');
          setStatus('Listening', 'listening');
          // Populate dropdowns with server-advertised options
          populateSelect(ttsSelect, msg.providers?.tts, msg.active?.tts);
          populateSelect(llmSelect, msg.providers?.llm, msg.active?.llm);
          break;

        case 'INTERRUPT':
          log('⚡ INTERRUPT received — stopping playback.', 'ai');
          interruptPlayback();
          setStatus('Listening', 'listening');
          isAITalking = false;
          micRing.classList.remove('speaking');
          break;

        case 'AI_DONE':
          log('AI response complete.', 'ai');
          isAITalking = false;
          micRing.classList.remove('speaking');
          setStatus('Listening', 'listening');
          break;

        case 'PROVIDERS_UPDATED':
          log(`Providers updated → TTS: ${msg.providers?.tts} | LLM: ${msg.providers?.llm}`, 'ai');
          break;

        case 'PONG':
          log(`Pong: ${Date.now() - msg.t}ms`);
          break;

        default:
          log(`Unknown message: ${msg.type}`);
      }
    } catch (e) {
      log('Received non-JSON text message.');
    }
    return;
  }

  // ── Binary: AI audio chunk ─────────────────────────────────────────────────
  // Protocol: [4-byte UInt32 sampleRate header][...PCM bytes]
  if (!isAITalking) {
    isAITalking = true;
    setStatus('AI Speaking', 'speaking');
    micRing.classList.add('speaking');
    log('AI started speaking.', 'ai');
  }
  playAudioChunk(event.data);
}

// ── Audio capture ──────────────────────────────────────────────────────────────
async function setupAudioCapture() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  });

  const source = audioCtx.createMediaStreamSource(stream);

  const blob      = new Blob([WORKLET_CODE], { type: 'application/javascript' });
  const objectURL = URL.createObjectURL(blob);
  await audioCtx.audioWorklet.addModule(objectURL);
  URL.revokeObjectURL(objectURL);

  const worklet = new AudioWorkletNode(audioCtx, 'pcm-processor');

  worklet.port.onmessage = (e) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    const float32 = e.data;
    const int16   = new Int16Array(float32.length);
    for (let i = 0; i < float32.length; i++) {
      const s = Math.max(-1, Math.min(1, float32[i]));
      int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    ws.send(int16.buffer);
  };

  source.connect(worklet);
  // Do NOT connect worklet to destination (we don't want mic playback)
  log('Microphone capture started.', 'ok');
}

// ── Playback ───────────────────────────────────────────────────────────────────

/**
 * Parse the 4-byte sample rate header and play the raw PCM chunk.
 * Protocol: [UInt32BE sampleRate][Int16 PCM samples...]
 */
function playAudioChunk(arrayBuffer) {
  if (!audioCtx || arrayBuffer.byteLength < 5) return;

  const view       = new DataView(arrayBuffer);
  const sampleRate = view.getUint32(0, false); // big-endian
  const pcmData    = arrayBuffer.slice(4);

  // Recreate AudioContext if sample rate changed (e.g. switching Deepgram→ElevenLabs)
  if (sampleRate !== currentSampleRate) {
    log(`Sample rate changed: ${currentSampleRate} → ${sampleRate}`);
    currentSampleRate = sampleRate;
    // Recreate AudioContext at new rate
    recreateAudioContext(sampleRate);
    return; // drop this chunk, next one will use new context
  }

  const int16  = new Int16Array(pcmData);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / (int16[i] < 0 ? 0x8000 : 0x7FFF);
  }

  const buffer = audioCtx.createBuffer(1, float32.length, sampleRate);
  buffer.getChannelData(0).set(float32);

  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  source.connect(audioCtx.destination);

  source.onended = () => {
    activeSources = activeSources.filter((s) => s !== source);
    if (activeSources.length === 0 && !isAITalking) {
      // All queued audio played out
    }
  };

  const now = audioCtx.currentTime;
  if (playbackTime < now) playbackTime = now;
  source.start(playbackTime);
  playbackTime += buffer.duration;

  activeSources.push(source);
}

function interruptPlayback() {
  for (const src of activeSources) {
    try { src.stop(); } catch (_) {}
  }
  activeSources = [];
  if (audioCtx) playbackTime = audioCtx.currentTime;
}

async function recreateAudioContext(newSampleRate) {
  interruptPlayback();
  if (audioCtx) {
    try { await audioCtx.close(); } catch (_) {}
  }
  audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: newSampleRate });
  playbackTime = 0;
  log(`AudioContext recreated at ${newSampleRate}Hz.`);
}

// ── Session stop ────────────────────────────────────────────────────────────────
function stopVoiceSession() {
  log('Stopping voice session.');
  isRecording = false;
  isAITalking = false;

  micBtn.classList.remove('active');
  micIcon.textContent  = '🎙';
  micLabel.textContent = 'Tap to connect';
  micRing.classList.remove('speaking');
  ttsSelect.disabled   = true;
  llmSelect.disabled   = true;
  setStatus('Disconnected');

  if (ws && ws.readyState === WebSocket.OPEN) ws.close();
  ws = null;

  interruptPlayback();
  if (audioCtx) { audioCtx.close(); audioCtx = null; }
}

// ── Helpers ────────────────────────────────────────────────────────────────────
function populateSelect(selectEl, options, activeValue) {
  if (!options || !options.length) return;
  selectEl.innerHTML = '';
  for (const opt of options) {
    const el = document.createElement('option');
    el.value = opt;
    el.textContent = formatProviderName(opt);
    if (opt === activeValue) el.selected = true;
    selectEl.appendChild(el);
  }
}

function formatProviderName(key) {
  const names = {
    deepgram:    'Deepgram Aura',
    elevenlabs:  'ElevenLabs',
    'gpt-4o':      'GPT-4o',
    'gpt-4o-mini': 'GPT-4o mini',
  };
  return names[key] || key;
}
