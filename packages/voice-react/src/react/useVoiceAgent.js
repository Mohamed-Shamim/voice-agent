import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * useVoiceAgent — top-level React hook for the AntiGravity Voice SDK.
 *
 * Handles:
 *   - Fetching a short-lived widget JWT from /api/widget/token
 *   - Creating and managing the WebSocket connection
 *   - Exposing full session state to consumers
 *
 * @param {{ agentId: string, wsBaseUrl: string, siteId?: string }} options
 * @returns {{ status, agent, messages, products, partialText, transcript,
 *             isListening, isSpeaking, start, stop }}
 */
export function useVoiceAgent({ agentId, wsBaseUrl, siteId = '' }) {
  const httpBase = wsBaseUrl.replace(/^ws(s)?:\/\//, (_, s) => `http${s || ''}://`);

  const [status,      setStatus]      = useState('idle');      // idle | connecting | ready | speaking | listening | error
  const [agent,       setAgent]       = useState(null);
  const [messages,    setMessages]    = useState([]);
  const [products,    setProducts]    = useState([]);
  const [partialText, setPartialText] = useState('');
  const [transcript,  setTranscript]  = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking,  setIsSpeaking]  = useState(false);

  const wsRef        = useRef(null);
  const audioCtxRef  = useRef(null);
  const mediaRef     = useRef(null);
  const processorRef = useRef(null);
  const partialRef   = useRef('');
  const pingRef      = useRef(null);
  const reconnectRef = useRef(0);

  // ── Connect ──────────────────────────────────────────────────────────────
  const connect = useCallback(async () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    setStatus('connecting');

    try {
      // 1. Fetch widget JWT
      const res = await fetch(`${httpBase}/api/widget/token?agentId=${agentId}`);
      if (!res.ok) throw new Error(`Token fetch failed (${res.status})`);
      const { token, agentConfig } = await res.json();

      setAgent(agentConfig || null);

      // 2. Open WebSocket
      const endpoint = `${wsBaseUrl}/voice?token=${token}&siteId=${siteId}`;
      const ws = new WebSocket(endpoint);
      ws.binaryType = 'arraybuffer';
      wsRef.current = ws;

      ws.onopen = () => {
        reconnectRef.current = 0;
        // PING keepalive every 25s
        pingRef.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'PING' }));
          }
        }, 25_000);
      };

      ws.onmessage = (evt) => {
        if (evt.data instanceof ArrayBuffer) {
          handleAudio(evt.data);
          return;
        }
        try {
          const data = JSON.parse(evt.data);
          switch (data.type) {
            case 'CONNECTED':
              setStatus('ready');
              break;
            case 'AI_PARTIAL':
              partialRef.current += data.text;
              setPartialText(partialRef.current);
              break;
            case 'AI_TEXT_DONE':
              setMessages(m => [...m, { role: 'assistant', content: data.text, ts: Date.now() }]);
              setPartialText('');
              partialRef.current = '';
              break;
            case 'AI_DONE':
              setIsSpeaking(false);
              setStatus('ready');
              if (partialRef.current) {
                setMessages(m => [...m, { role: 'assistant', content: partialRef.current, ts: Date.now() }]);
                setPartialText('');
                partialRef.current = '';
              }
              break;
            case 'INTERRUPT':
              setIsSpeaking(false);
              stopAudio();
              break;
            case 'PRODUCT_SEARCH':
              setProducts(data.products || []);
              break;
            case 'HUMAN_HANDOFF':
              setMessages(m => [...m, { role: 'system', content: data.message, ts: Date.now() }]);
              break;
            default:
              break;
          }
        } catch { /* binary audio frame */ }
      };

      ws.onerror = () => setStatus('error');
      ws.onclose = (e) => {
        clearInterval(pingRef.current);
        setStatus('idle');
        setIsListening(false);
        setIsSpeaking(false);
        // Reconnect on abnormal close
        if (e.code !== 1000 && e.code !== 4401) {
          const delay = Math.min(1000 * Math.pow(2, reconnectRef.current++), 30_000);
          setTimeout(() => connect(), delay);
        }
      };

    } catch {
      setStatus('error');
      const delay = Math.min(1000 * Math.pow(2, reconnectRef.current++), 30_000);
      setTimeout(() => connect(), delay);
    }
  }, [agentId, wsBaseUrl, siteId, httpBase]);

  // ── Microphone ───────────────────────────────────────────────────────────
  const start = useCallback(async () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    if (isListening) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { sampleRate: 16000, channelCount: 1 } });
      mediaRef.current = stream;

      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
      }

      const source    = audioCtxRef.current.createMediaStreamSource(stream);
      const processor = audioCtxRef.current.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      processor.onaudioprocess = (e) => {
        if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
        const f32  = e.inputBuffer.getChannelData(0);
        const i16  = new Int16Array(f32.length);
        for (let i = 0; i < f32.length; i++) {
          i16[i] = Math.max(-32768, Math.min(32767, f32[i] * 32768));
        }
        wsRef.current.send(i16.buffer);
      };

      source.connect(processor);
      processor.connect(audioCtxRef.current.destination);
      setIsListening(true);
      setStatus('listening');
    } catch {
      setStatus('error');
    }
  }, [isListening]);

  const stop = useCallback(() => {
    if (processorRef.current) { processorRef.current.disconnect(); processorRef.current = null; }
    if (mediaRef.current) { mediaRef.current.getTracks().forEach(t => t.stop()); mediaRef.current = null; }
    setIsListening(false);
    if (status === 'listening') setStatus('ready');
  }, [status]);

  // ── Audio playback ───────────────────────────────────────────────────────
  const audioQueueRef = useRef([]);
  const playingRef    = useRef(false);

  function handleAudio(ab) {
    if (ab.byteLength < 4) return;
    const sampleRate = new DataView(ab).getUint32(0, false);
    const pcm        = new Int16Array(ab, 4);
    audioQueueRef.current.push({ pcm, sampleRate });
    setIsSpeaking(true);
    setStatus('speaking');
    if (!playingRef.current) drainQueue();
  }

  async function drainQueue() {
    playingRef.current = true;
    while (audioQueueRef.current.length > 0) {
      const { pcm, sampleRate } = audioQueueRef.current.shift();
      await playPCM(pcm, sampleRate);
    }
    playingRef.current = false;
  }

  function playPCM(pcm, sampleRate) {
    return new Promise(resolve => {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate });
      }
      const ctx    = audioCtxRef.current;
      const floats = new Float32Array(pcm.length);
      for (let i = 0; i < pcm.length; i++) floats[i] = pcm[i] / 32768;
      const buf    = ctx.createBuffer(1, floats.length, sampleRate);
      buf.copyToChannel(floats, 0);
      const src    = ctx.createBufferSource();
      src.buffer   = buf;
      src.connect(ctx.destination);
      src.onended  = resolve;
      src.start();
    });
  }

  function stopAudio() {
    audioQueueRef.current = [];
    playingRef.current    = false;
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }

  // ── Lifecycle ────────────────────────────────────────────────────────────
  useEffect(() => {
    connect();
    return () => {
      stop();
      clearInterval(pingRef.current);
      if (wsRef.current) wsRef.current.close(1000);
    };
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  return {
    status,
    agent,
    messages,
    products,
    partialText,
    transcript,
    isListening,
    isSpeaking,
    start,
    stop,
  };
}
