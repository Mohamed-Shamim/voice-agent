import { createEmbedding } from '../services/embedding.js';

async function test() {
  console.log("🧪 Testing Gemini Embedding generation...");
  try {
    const text = "Hello world! This is a test for Gemini embeddings.";
    const embedding = await createEmbedding(text);
    
    console.log("✅ Successfully generated embedding!");
    console.log("📊 Vector Size:", embedding.length);
    
    if (embedding.length === 768) {
      console.log("✨ Dimension check passed (768).");
    } else {
      console.error("❌ Dimension mismatch! Expected 768, got", embedding.length);
    }
  } catch (error) {
    console.error("❌ Test failed:", error.message);
  } finally {
    process.exit(0);
  }
}

test();
