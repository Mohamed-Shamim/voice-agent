import OpenAI from "openai";
import "dotenv/config";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export const IntentEngine = {
  /**
   * Classifies user speech into a specific actionable intent before LLM generation.
   */
  async classify(userText) {
    const systemPrompt = `You are an Intent Classification Engine.
Analyze the user's input and classify it into one of these intents: "product_search", "faq", "general_question", "navigation", "unknown".
If the intent is "product_search", extract any mentioned filters (e.g., category, name, keyword).

Return ONLY JSON matching this schema exactly:
{
  "intent": "product_search" | "faq" | "general_question" | "navigation" | "unknown",
  "filters": {
     "category": "string or null",
     "name": "string or null"
  }
}`;

    try {
      // Use the fast mini model to keep routing latency extremely low (typically <300ms)
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userText },
        ],
        response_format: { type: "json_object" },
        max_tokens: 150,
        temperature: 0.0, // strict deterministic output
      });

      const parsed = JSON.parse(response.choices[0].message.content);
      console.log(`[IntentEngine] Classified "${userText}" ->`, parsed);
      return parsed;
    } catch (error) {
      console.error(
        "[IntentEngine] Classification failed, falling back to unknown:",
        error.message,
      );
      return { intent: "unknown", filters: {} };
    }
  },
};
