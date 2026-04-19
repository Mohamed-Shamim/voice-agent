import { GoogleGenerativeAI } from "@google/generative-ai";
import "dotenv/config";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function listModels() {
  try {
    const result = await genAI.listModels();
    console.log("Available Models:");
    result.models.forEach(model => {
      console.log(`- ${model.name} (${model.displayName})`);
      if (model.supportedGenerationMethods.includes("embedContent")) {
        console.log(`  └─ Supports: embedContent`);
      }
    });
  } catch (error) {
    console.error("Error listing models:", error.message);
  }
}

listModels();
