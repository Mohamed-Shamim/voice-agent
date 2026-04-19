import { DeepgramSTT } from './stt/deepgramSTT.js';
import { OpenAILLM } from './llm/openaiLLM.js';
import { GPT4oMiniLLM } from './llm/gpt4oMiniLLM.js';
import { DeepgramTTS } from './tts/deepgramTTS.js';
import { ElevenLabsTTS } from './tts/elevenlabsTTS.js';

/**
 * Central provider registry.
 * Maps provider name strings to instantiable adapter classes.
 * Extend this file to add new providers — orchestrator picks them up automatically.
 */
export const PROVIDERS = {
  stt: {
    deepgram: DeepgramSTT,
  },
  llm: {
    'gpt-4o':      OpenAILLM,
    'gpt-4o-mini': GPT4oMiniLLM,
  },
  tts: {
    deepgram:    DeepgramTTS,
    elevenlabs:  ElevenLabsTTS,
  },
};

/**
 * Default providers used when a session starts.
 */
export const DEFAULTS = {
  stt: 'deepgram',
  llm: 'gpt-4o',
  tts: 'deepgram',
};

/**
 * Resolves provider names → adapter instances.
 * @param {{ stt?, llm?, tts? }} config
 * @param {Object} customKeys - Optional map of provider keys { deepgram: '...', openai: '...' }
 * @returns {{ stt, llm, tts }}
 */
export function resolveProviders(config = {}, customKeys = {}) {
  const sttKey = config.stt || DEFAULTS.stt;
  const llmKey = config.llm || DEFAULTS.llm;
  const ttsKey = config.tts || DEFAULTS.tts;

  const STT = PROVIDERS.stt[sttKey];
  const LLM = PROVIDERS.llm[llmKey];
  const TTS = PROVIDERS.tts[ttsKey];

  if (!STT) throw new Error(`[Registry] Unknown STT provider: "${sttKey}"`);
  if (!LLM) throw new Error(`[Registry] Unknown LLM provider: "${llmKey}"`);
  if (!TTS) throw new Error(`[Registry] Unknown TTS provider: "${ttsKey}"`);

  console.log(`[Registry] Resolved — STT: ${sttKey} | LLM: ${llmKey} | TTS: ${ttsKey}`);

  const sttKeyVal = customKeys[sttKey] || null;
  const llmKeyVal = (sttKey === llmKey) ? sttKeyVal : (customKeys[llmKey] || null);
  const ttsKeyVal = customKeys[ttsKey] || null;

  return {
    stt: new STT({ apiKey: sttKeyVal }),
    llm: new LLM({ apiKey: llmKeyVal }),
    tts: new TTS({ apiKey: ttsKeyVal }),
  };
}
