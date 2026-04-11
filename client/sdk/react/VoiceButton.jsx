import React from 'react';
import { useVoice } from './useVoice';

export const VoiceButton = () => {
  const { toggle, isConnected, isSpeaking } = useVoice();

  return (
    <div className="voice-button-container">
      <button 
        onClick={toggle}
        className={`voice-btn ${isConnected ? 'active' : ''} ${isSpeaking ? 'speaking' : ''}`}
        aria-label={isConnected ? 'Stop Voice' : 'Start Voice'}
      >
        <div className="mic-icon">
          {isConnected ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="6" y="6" width="12" height="12" rx="2" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" y1="19" x2="12" y2="23" />
              <line x1="8" y1="23" x2="16" y2="23" />
            </svg>
          )}
        </div>
        <div className="rings">
          <div className="ring ring-1"></div>
          <div className="ring ring-2"></div>
        </div>
      </button>
      
      <style jsx>{`
        .voice-button-container {
          display: flex;
          justify-content: center;
          align-items: center;
        }

        .voice-btn {
          position: relative;
          width: 80px;
          height: 80px;
          border-radius: 50%;
          border: none;
          background: linear-gradient(135deg, #1a1a1a 0%, #000 100%);
          color: white;
          cursor: pointer;
          display: flex;
          justify-content: center;
          align-items: center;
          transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
          box-shadow: 0 10px 25px rgba(0,0,0,0.3), 
                      inset 0 1px 1px rgba(255,255,255,0.1);
          z-index: 10;
        }

        .voice-btn:hover {
          transform: scale(1.05);
          box-shadow: 0 15px 35px rgba(0,0,0,0.4);
        }

        .voice-btn.active {
          background: linear-gradient(135deg, #ff3333 0%, #990000 100%);
        }

        .mic-icon {
          width: 32px;
          height: 32px;
          z-index: 11;
        }

        .rings {
          position: absolute;
          width: 100%;
          height: 100%;
          display: none;
        }

        .speaking .rings {
          display: block;
        }

        .ring {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          border-radius: 50%;
          background: rgba(255, 51, 51, 0.4);
          animation: pulse 2s infinite ease-out;
        }

        .ring-2 {
          animation-delay: 0.5s;
        }

        @keyframes pulse {
          0% { transform: scale(1); opacity: 0.6; }
          100% { transform: scale(2.5); opacity: 0; }
        }
      `}</style>
    </div>
  );
};
