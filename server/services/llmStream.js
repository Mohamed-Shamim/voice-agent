import OpenAI from "openai";

/**
 * LLMStream uses OpenAI's GPT-4o-mini with streaming for ultra-low latency.
 * Starts processing instantly once the STT finalizes a thought.
 */
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function* LLMStream(transcriptIterable, abortSignal) {
  for await (const transcriptEvent of transcriptIterable) {
    if (abortSignal?.aborted) {
      console.log("[LLM] Stream aborted.");
      return;
    }

    // Trigger LLM immediately upon finalized text
    if (transcriptEvent.isFinal && transcriptEvent.text) {
      console.log("[LLM] User said:", transcriptEvent.text);
      process.stdout.write("[LLM] AI Response: ");

      try {
        const stream = await openai.chat.completions.create({
          model: "gpt-4o", // Better latency than 4o
          messages: [
            {
              role: "system",
              content:
                "You are a helpful, extremely concise voice assistant. Respond in 1-2 short sentences maximum.",
            },
            { role: "user", content: transcriptEvent.text },
          ],
          stream: true,
          max_tokens: 150,
          temperature: 0.7,
        });

        for await (const chunk of stream) {
          if (abortSignal?.aborted) {
            console.log("\n[LLM] Stream aborted during generation.");
            return;
          }

          const token = chunk.choices[0]?.delta?.content || "";
          if (token) {
            // Log tokens to console in real-time
            process.stdout.write(token);
            yield { type: "LLM_TOKEN", token };
          }
        }

        process.stdout.write("\n"); // New line after response
        console.log("[LLM] Finished generating tokens.");
        return;
      } catch (err) {
        console.error("\n[LLM] OpenAI Error:", err);
        return;
      }
    }
  }
}
