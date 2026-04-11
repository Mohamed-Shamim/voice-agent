import React, { useEffect, useRef } from 'react';
import { useVoice } from './useVoice';

export const VoiceChat = () => {
  const { messages, transcript } = useVoice();
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, transcript]);

  return (
    <div className="voice-chat">
      <div className="messages-list" ref={scrollRef}>
        {messages.map((msg, i) => (
          <div key={i} className={`msg-bubble ${msg.role}`}>
            <div className="sender">{msg.role === 'user' ? 'You' : 'AI'}</div>
            <div className="text">{msg.text}</div>
          </div>
        ))}
        {transcript && (
          <div className="msg-bubble user partial">
            <div className="sender">You</div>
            <div className="text">{transcript}...</div>
          </div>
        )}
      </div>

import './VoiceSDK.css';
    </div>
  );
};
