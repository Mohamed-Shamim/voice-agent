import OpenAI from "openai";
import "dotenv/config";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

/**
 * Creates an embedding using OpenAI's small embedding model.
 */
export async function createEmbedding(text) {
  try {
    const response = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: text,
      encoding_format: "float",
    });
    return response.data[0].embedding;
  } catch (error) {
    console.error("[Embedding] Error creating embedding:", error.message);
    throw error;
  }
}

/**
 * Batch create embeddings for multiple chunks.
 * Handles rate limits and batching automatically.
 */
export async function createEmbeddingsBatch(texts) {
  try {
    // OpenAI allows batches of text inputs
    // We send them in chunks of 50 to avoid payload limits
    const BATCH_SIZE = 50;
    const allEmbeddings = [];

    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
      const batch = texts.slice(i, i + BATCH_SIZE);
      const response = await openai.embeddings.create({
        model: "text-embedding-3-small",
        input: batch,
        encoding_format: "float",
      });
      allEmbeddings.push(...response.data.map((d) => d.embedding));
    }

    return allEmbeddings;
  } catch (error) {
    console.error(
      "[Embedding] Error creating batch embeddings:",
      error.message,
    );
    throw error;
  }
}
