import { VERIFICATION_EMAIL_TEMPLATE } from "./emailTemplates.js";
import { resend, sender } from "./mailtrap.config.js";

export const sendVerificationEmail = async (email, verificationToken) => {
  try {
    console.log("[Email] Attempting to send verification email to:", email);
    console.log("[Email] Sender:", sender);
    console.log("[Email] Token code:", verificationToken);

    const response = await resend.emails.send({
      from: `${sender.name} <${sender.email}>`,
      to: email,
      subject: "Verify your email",
      html: VERIFICATION_EMAIL_TEMPLATE.replace(
        "{verificationCode}",
        verificationToken,
      ),
    });

    console.log("[Email] ✓ Email sent via Resend:", response);
    return response;
  } catch (error) {
    console.error("[Email] ✗ Error sending email:", error.message);
    console.error("[Email] Full error:", error);

    throw new Error(`Error sending verification email: ${error.message}`);
  }
};
