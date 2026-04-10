import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

/**
 * Base OpenAI LLM adapter.
 * Subclass and override `model` to switch between GPT variants.
 * Yields: { type: 'LLM_TOKEN', token: string }
 */
export class OpenAILLM {
  get name() {
    return "gpt-4o";
  }
  get model() {
    return "gpt-4o";
  }

  get systemPrompt() {
    return (
      "You are a helpful, friendly, and concise voice assistant. " +
      "Keep responses short and conversational — 1 to 3 sentences maximum. " +
      "Avoid lists, bullet points, and markdown. Speak naturally."
    );
  }

  /**
   * @param {Array<{role,content}>} messages  - full conversation history
   * @param {AbortSignal}           signal    - abort on interruption
   * @returns {AsyncGenerator}
   */
  async *stream(messages, signal) {
    console.log(
      `[LLM:${this.name}] Starting with ${messages.length} history turns.`,
    );
    process.stdout.write(`[LLM:${this.name}] AI: `);

    try {
      const openaiStream = await openai.chat.completions.create({
        model: this.model,
        messages: [{ role: "system", content: this.systemPrompt }, ...messages],
        stream: true,
        max_tokens: 200,
        temperature: 0.7,
      });

      for await (const chunk of openaiStream) {
        if (signal?.aborted) {
          console.log(`\n[LLM:${this.name}] Aborted mid-stream.`);
          return;
        }
        const token = chunk.choices[0]?.delta?.content || "";
        if (token) {
          process.stdout.write(token);
          yield { type: "LLM_TOKEN", token };
        }
      }

      process.stdout.write("\n");
      console.log(`[LLM:${this.name}] Done generating.`);
    } catch (err) {
      if (err.name === "AbortError") return;
      console.error(`\n[LLM:${this.name}] Error:`, err.message);
      throw err;
    }
  }
}
