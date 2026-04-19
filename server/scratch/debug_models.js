import { GoogleGenerativeAI } from "@google/generative-ai";
import "dotenv/config";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function listModels() {
  console.log("🔍 Fetching available models...");
  try {
    // We have to use the direct fetch or a list method if available
    // In this SDK version, we can try to access the list method via the internal client if needed,
    // but usually, we can just try different names.
    
    // Instead of exhaustive listing (which might be complex in this SDK),
    // let's test the 3 most likely candidates:
    const candidates = ["text-embedding-004", "embedding-001", "models/embedding-001"];
    
    for (const name of candidates) {
      try {
        console.log(`Testing model: ${name}...`);
        const model = genAI.getGenerativeModel({ model: name });
        const res = await model.embedContent("test");
        console.log(`✅ Success with ${name}! Dimension: ${res.embedding.values.length}`);
      } catch (e) {
        console.log(`❌ Failed with ${name}: ${e.message}`);
      }
    }
  } catch (error) {
    console.error("Error:", error.message);
  } finally {
    process.exit(0);
  }
}

listModels();
