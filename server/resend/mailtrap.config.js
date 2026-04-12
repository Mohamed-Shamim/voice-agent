import { Resend } from "resend";
import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env"), override: true });

if (!process.env.RESEND_API_KEY) {
  console.error("[Resend] ERROR: RESEND_API_KEY is not set in .env");
  throw new Error("RESEND_API_KEY environment variable is required");
}

export const resend = new Resend(process.env.RESEND_API_KEY);

console.log("[Resend] Initialized successfully");

// Temporary sender (works without domain)
export const sender = {
  email: "onboarding@resend.dev",
  name: "Voice Agent",
};
