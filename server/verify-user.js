import { query } from "./api/db.js";

async function verifyUser() {
  try {
    await query("UPDATE public.users SET is_verified = TRUE WHERE email = $1", [
      "mohamedshamimx@gmail.com",
    ]);
    console.log("User verified successfully");
  } catch (error) {
    console.error("Error verifying user:", error);
  }
}

verifyUser();
