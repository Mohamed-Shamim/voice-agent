/**
 * Semantic chunker.
 * Chunks by character boundaries aiming for ~300-500 tokens (approx 1200-2000 chars),
 * with a small overlap to preserve context.
 */

const MAX_CHUNK_CHARS = 1500;
const OVERLAP_CHARS = 200;

export function chunkText(text, metadata) {
  if (!text) return [];

  // Split by double newline first to respect paragraph boundaries
  const paragraphs = text.split("\n");
  const chunks = [];

  let currentChunk = "";

  for (const p of paragraphs) {
    if (
      currentChunk.length + p.length > MAX_CHUNK_CHARS &&
      currentChunk.length > 0
    ) {
      // Chunk is full, save it
      chunks.push({
        content: currentChunk.trim(),
        metadata,
      });

      // Start new chunk with overlap from the end of the previous
      // Grab the last OVERLAP_CHARS from currentChunk
      currentChunk = currentChunk.slice(-OVERLAP_CHARS) + "\n" + p;
    } else {
      currentChunk += (currentChunk.length > 0 ? "\n" : "") + p;
    }
  }

  if (currentChunk.trim().length > 0) {
    chunks.push({
      content: currentChunk.trim(),
      metadata,
    });
  }

  return chunks;
}

/**
 * Normalizes and chunks a cleaned HTML page
 */
export function chunkPageData(pageData) {
  const { url, title, description, textContent } = pageData;
  const metadata = {
    url,
    title,
    description,
  };

  return chunkText(textContent, metadata);
}
