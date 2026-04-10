import { OpenAILLM } from './openaiLLM.js';

/**
 * GPT-4o-mini variant — faster & cheaper, ideal for low-latency voice.
 */
export class GPT4oMiniLLM extends OpenAILLM {
  get name() { return 'gpt-4o-mini'; }
  get model() { return 'gpt-4o-mini'; }
}
