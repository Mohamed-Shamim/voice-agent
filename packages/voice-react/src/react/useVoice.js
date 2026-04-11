import { useState, useEffect, useCallback, useRef } from 'react';
import { useVoiceContext } from './VoiceProvider';
import { VoiceClient } from '../core/VoiceClient';

export const useVoice = (config = {}) => {
  // Try to get from context, otherwise create a local instance if config is provided
  let contextVoice;
  try {
    contextVoice = useVoiceContext();
  } catch (e) {
    // Fallback if no provider
  }

  const voiceRef = useRef(contextVoice);
  
  // Local instance if no context
  if (!voiceRef.current && Object.keys(config).length > 0) {
    voiceRef.current = new VoiceClient(config);
  }

  const voice = voiceRef.current;

  const [isConnected, setIsConnected] = useState(voice ? voice.isConnected : false);
  const [isSpeaking, setIsSpeaking] = useState(voice ? voice.isSpeaking : false);
  const [transcript, setTranscript] = useState('');
  const [messages, setMessages] = useState(voice ? [...voice.messages] : []);

  useEffect(() => {
    if (!voice) return;

    const unsubs = [
      voice.on('connect', () => setIsConnected(true)),
      voice.on('disconnect', () => setIsConnected(false)),
      voice.on('speech-start', () => setIsSpeaking(true)),
      voice.on('speech-end', () => setIsSpeaking(false)),
      voice.on('transcript:partial', (text) => setTranscript(text)),
      voice.on('transcript:final', (text) => {
        setTranscript('');
        setMessages([...voice.messages]);
      }),
      voice.on('response:final', (text) => {
        setMessages([...voice.messages]);
      }),
    ];

    // Initial sync
    setIsConnected(voice.isConnected);
    setIsSpeaking(voice.isSpeaking);
    setMessages([...voice.messages]);

    return () => unsubs.forEach(unsub => unsub());
  }, [voice]);

  const start = useCallback(async () => {
    if (voice) await voice.start();
  }, [voice]);

  const stop = useCallback(() => {
    if (voice) voice.stop();
  }, [voice]);

  const toggle = useCallback(async () => {
    if (!voice) return;
    if (voice.isConnected) {
      voice.stop();
    } else {
      await voice.start();
    }
  }, [voice]);

  const switchAgent = useCallback((name) => {
    if (voice) voice.switchAgent(name);
  }, [voice]);

  const setConfig = useCallback((update) => {
    if (voice) voice.setConfig(update);
  }, [voice]);

  return {
    voice, // Exposed for advanced usage
    isConnected,
    isSpeaking,
    transcript,
    messages,
    start,
    stop,
    toggle,
    switchAgent,
    setConfig
  };
};
