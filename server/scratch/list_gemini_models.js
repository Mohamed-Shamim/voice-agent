import { GoogleGenerativeAI } from "@google/generative-ai";
import "dotenv/config";

async function main() {
  try {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

    const models = await genAI.listModels();

    console.log("Available models:\n");
    models.models.forEach((m) => {
      console.log("- " + m.name);
    });
  } catch (error) {
    console.error("Error:", error.message);
  }
}

main();
