import OpenAI from "openai";
import "dotenv/config";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY2 });

/**
 * OpenAI Embedding Service (text-embedding-3-small)
 * Returns a 1536-dimension float array.
 */

const MODEL = "text-embedding-3-small";

/**
 * Calls OpenAI to embed a single piece of text.
 * Returns a 1536-dimension float array.
 */
export async function createEmbedding(text) {
  try {
    const response = await openai.embeddings.create({
      model: MODEL,
      input: text,
    });
    return response.data[0].embedding;
  } catch (error) {
    console.error("[Embedding] Error creating embedding:", error.message);
    throw error;
  }
}

/**
 * Batch create embeddings for multiple chunks using OpenAI.
 * Processes in batches of 100 (OpenAI supports up to 2048 inputs per request).
 */
export async function createEmbeddingsBatch(texts) {
  try {
    const BATCH_SIZE = 100;
    const allEmbeddings = [];

    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
      const batch = texts.slice(i, i + BATCH_SIZE);

      const response = await openai.embeddings.create({
        model: MODEL,
        input: batch,
      });

      // OpenAI returns embeddings in the same order as input
      for (const item of response.data) {
        allEmbeddings.push(item.embedding);
      }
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
