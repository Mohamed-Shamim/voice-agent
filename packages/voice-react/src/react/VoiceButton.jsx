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
      
import './VoiceSDK.css';
    </div>
  );
};
