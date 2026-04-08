// Inline AudioWorklet processor to avoid external file loading issues
const workletCode = `
class PCMProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.bufferSize = 320; // 20ms at 16kHz
    this.buffer = new Float32Array(this.bufferSize);
    this.bufferIndex = 0;
  }
  process(inputs, outputs, parameters) {
    const input = inputs[0];
    if (input && input.length > 0 && input[0].length > 0) {
      const channelData = input[0];
      
      // Accummulate up to 20ms
      for (let i = 0; i < channelData.length; i++) {
        this.buffer[this.bufferIndex++] = channelData[i];
        if (this.bufferIndex >= this.bufferSize) {
          this.port.postMessage(this.buffer);
          this.buffer = new Float32Array(this.bufferSize);
          this.bufferIndex = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('pcm-processor', PCMProcessor);
`;

const micBtn = document.getElementById('micBtn');
const statusEl = document.getElementById('status');
const debugLog = document.getElementById('debugLog');

function systemLog(msg) {
  console.log(msg);
  if (debugLog) {
    const time = new Date().toISOString().split('T')[1].slice(0, 12);
    const div = document.createElement('div');
    div.innerText = `[${time}] ${msg}`;
    debugLog.appendChild(div);
    debugLog.scrollTop = debugLog.scrollHeight;
  }
}

function systemError(msg, err) {
  console.error(msg, err);
  if (debugLog) {
    const time = new Date().toISOString().split('T')[1].slice(0, 12);
    const div = document.createElement('div');
    div.style.color = 'red';
    div.innerText = `[${time}] ERROR: ${msg} ` + (err ? err.message || err.toString() : '');
    debugLog.appendChild(div);
    debugLog.scrollTop = debugLog.scrollHeight;
  }
}

let audioCtx = null;
let ws = null;
let isRecording = false;
let isAITalking = false;
let activeSources = [];
let playbackTime = 0;

micBtn.addEventListener('click', async () => {
  systemLog("Microphone button clicked.");
  if (!isRecording) {
    await startVoiceSystem();
  } else {
    stopVoiceSystem();
  }
});

async function startVoiceSystem() {
  try {
    statusEl.innerText = 'Connecting...';
    systemLog("Initializing AudioContext at 16kHz...");
    
    // Initialize standard 16kHz AudioContext directly
    audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
    systemLog(`AudioContext created. State: ${audioCtx.state}`);
    if (audioCtx.state === 'suspended') {
      systemLog("AudioContext is suspended, attempting to resume...");
      await audioCtx.resume();
      systemLog(`AudioContext state after resume: ${audioCtx.state}`);
    }
    
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.host}/voice`;
    systemLog(`Connecting to WebSocket at ${wsUrl}`);
    
    ws = new WebSocket(wsUrl);
    ws.binaryType = 'arraybuffer';
    
    ws.onopen = async () => {
      systemLog("WebSocket connection opened successfully.");
      statusEl.innerText = 'Listening';
      micBtn.innerText = 'Stop';
      isRecording = true;
      
      await setupAudioCapture();
    };

    ws.onmessage = (event) => {
      if (typeof event.data === 'string') {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'INTERRUPT') {
            systemLog("Received INTERRUPT signal from server. Stopping playback.");
            interruptPlayback();
            statusEl.innerText = 'Listening (Interrupted)';
          } else if (msg.type === 'CONNECTED') {
             systemLog("Server says: " + msg.message);
          }
        } catch(e) {
             systemLog("Received unknown string message.");
        }
      } else {
        // AI Audio chunk received
        statusEl.innerText = 'AI Speaking';
        playAudioChunk(event.data, audioCtx);
      }
    };

    ws.onerror = (err) => {
      systemError("WebSocket encountered an error.", err);
    };

    ws.onclose = (event) => {
      systemLog(`WebSocket closed. Code: ${event.code}, Reason: ${event.reason}`);
      stopVoiceSystem();
      statusEl.innerText = 'Disconnected';
    };

  } catch (err) {
    systemError("Failed to start voice system", err);
    statusEl.innerText = 'Error: ' + err.message;
  }
}

function stopVoiceSystem() {
  systemLog("Stopping voice system...");
  isRecording = false;
  micBtn.innerText = 'Enable Mic to Connect';
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.close();
  }
  if (audioCtx) {
    audioCtx.close();
    audioCtx = null;
  }
  interruptPlayback();
  systemLog("Voice system stopped.");
}

async function setupAudioCapture() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: {
    channelCount: 1, 
    echoCancellation: true, 
    noiseSuppression: true
  } });
  
  const source = audioCtx.createMediaStreamSource(stream);
  
  // Inject the worklet string directly as an ObjectURL blob to avoid separate files
  const blob = new Blob([workletCode], { type: 'application/javascript' });
  const objectURL = URL.createObjectURL(blob);
  
  await audioCtx.audioWorklet.addModule(objectURL);
  const workletNode = new AudioWorkletNode(audioCtx, 'pcm-processor');
  
  workletNode.port.onmessage = (e) => {
    // We receive 320 samples of raw float32 at 16kHz
    const float32Array = e.data;
    
    // Int16 PCM conversion
    const int16Array = new Int16Array(float32Array.length);
    for (let i = 0; i < float32Array.length; i++) {
      let s = Math.max(-1, Math.min(1, float32Array[i]));
      int16Array[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    
    // Send ~20ms chunks directly over websocket
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(int16Array.buffer);
    }
  };
  
  source.connect(workletNode);
  workletNode.connect(audioCtx.destination);
}

function interruptPlayback() {
  for (const source of activeSources) {
    try { source.stop(); } catch(e) {}
  }
  activeSources = [];
  playbackTime = Math.max(audioCtx.currentTime, 0);
}

function playAudioChunk(int16Data, context) {
  const int16Array = new Int16Array(int16Data);
  const float32Array = new Float32Array(int16Array.length);
  for (let i = 0; i < int16Array.length; i++) {
    float32Array[i] = int16Array[i] / (int16Array[i] < 0 ? 0x8000 : 0x7FFF);
  }
  
  const audioBuffer = context.createBuffer(1, float32Array.length, 16000);
  audioBuffer.getChannelData(0).set(float32Array);

  const source = context.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(context.destination);
  
  source.onended = () => {
    // clean up list
    activeSources = activeSources.filter(s => s !== source);
    if (activeSources.length === 0) {
      statusEl.innerText = 'Listening';
    }
  };

  const currentTime = context.currentTime;
  if (playbackTime < currentTime) {
    playbackTime = currentTime;
  }
  
  source.start(playbackTime);
  playbackTime += audioBuffer.duration;
  
  activeSources.push(source);
}
