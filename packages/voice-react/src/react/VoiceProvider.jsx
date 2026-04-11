import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { VoiceClient } from '../core/VoiceClient';

const VoiceContext = createContext(null);

export const VoiceProvider = ({ config, children }) => {
  const voice = useMemo(() => new VoiceClient(config), []);

  useEffect(() => {
    return () => {
      voice.stop();
    };
  }, [voice]);

  return (
    <VoiceContext.Provider value={voice}>
      {children}
    </VoiceContext.Provider>
  );
};

export const useVoiceContext = () => {
  const context = useContext(VoiceContext);
  if (!context) {
    throw new Error('useVoiceContext must be used within a VoiceProvider');
  }
  return context;
};
