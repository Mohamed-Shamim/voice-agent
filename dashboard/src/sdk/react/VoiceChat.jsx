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

      <style jsx>{`
        .voice-chat {
          display: flex;
          flex-direction: column;
          height: 100%;
          background: #0d0d0d;
          border-radius: 16px;
          overflow: hidden;
          border: 1px solid #333;
          color: #eee;
        }

        .messages-list {
          flex: 1;
          overflow-y: auto;
          padding: 24px;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .msg-bubble {
          max-width: 80%;
          line-height: 1.5;
          animation: slideUp 0.3s ease-out;
        }

        @keyframes slideUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .user {
          align-self: flex-end;
          text-align: right;
        }

        .assistant {
          align-self: flex-start;
          text-align: left;
        }

        .sender {
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 1px;
          margin-bottom: 4px;
          opacity: 0.5;
        }

        .text {
          padding: 12px 16px;
          border-radius: 12px;
          font-size: 14px;
          background: #1a1a1a;
        }

        .user .text {
          background: #333;
          color: #fff;
        }

        .partial .text {
          opacity: 0.6;
          font-style: italic;
        }
      `}</style>
    </div>
  );
};
