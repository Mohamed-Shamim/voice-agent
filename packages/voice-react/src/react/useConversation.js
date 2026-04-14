import { useState, useEffect, useCallback } from 'react';

/**
 * useConversation — React hook for conversation state management.
 *
 * Wraps a VoiceClient (or the state from useVoiceAgent) and provides
 * a clean interface to messages, products, and partial text streaming.
 *
 * @param {{ messages, products, partialText }} voiceState - from useVoiceAgent
 * @returns {{ messages, products, partialText, clearHistory }}
 */
export function useConversation(voiceState) {
  const { messages = [], products = [], partialText = '' } = voiceState || {};

  const [localMessages, setLocalMessages] = useState([]);
  const [localProducts, setLocalProducts] = useState([]);

  // Sync from parent state
  useEffect(() => setLocalMessages(messages), [messages]);
  useEffect(() => setLocalProducts(products),  [products]);

  const clearHistory = useCallback(() => {
    setLocalMessages([]);
    setLocalProducts([]);
  }, []);

  return {
    messages:    localMessages,
    products:    localProducts,
    partialText,
    clearHistory,
  };
}
