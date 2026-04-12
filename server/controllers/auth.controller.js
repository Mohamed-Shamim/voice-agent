import bcryptjs from "bcryptjs";
import crypto from "crypto";
import { query } from "../api/db.js";
import {
  generateTokens,
  setAuthCookies,
  clearAuthCookies,
} from "../utils/auth.js";
import { sendVerificationEmail } from "../resend/emails.js";

// --- Helpers ---
const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

export const signup = async (req, res) => {
  const { email, password, name } = req.body;
  try {
    if (!email || !password || !name)
      throw new Error("All fields are required");

    const existing = await query(
      "SELECT id, is_verified FROM public.users WHERE email = $1",
      [email],
    );

    let existingUser = null;
    if (existing.rowCount > 0) {
      existingUser = existing.rows[0];
      if (existingUser.is_verified) {
        return res
          .status(400)
          .json({ success: false, message: "User already exists." });
      }
    }

    const passwordHash = await bcryptjs.hash(password, 10);
    const verificationToken = Math.floor(
      100000 + Math.random() * 900000,
    ).toString(); // 6-digit code
    const verificationTokenHash = hashToken(verificationToken);
    const expiry = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    let user;
    if (existingUser) {
      const result = await query(
        `UPDATE public.users SET password_hash = $1, name = $2, verification_token = $3, verification_token_expires_at = $4 WHERE id = $5 RETURNING id, email, name`,
        [passwordHash, name, verificationTokenHash, expiry, existingUser.id]
      );
      user = result.rows[0];
    } else {
      const result = await query(
        `INSERT INTO public.users (email, password_hash, name, verification_token, verification_token_expires_at) 
         VALUES ($1, $2, $3, $4, $5) RETURNING id, email, name`,
        [email, passwordHash, name, verificationTokenHash, expiry],
      );
      user = result.rows[0];
    }

    console.log(
      `[Auth] Sending verification email to ${email} with code: ${verificationToken}`,
    );
    await sendVerificationEmail(email, verificationToken);
    console.log(`[Auth] Verification email sent successfully to ${email}`);

    res.status(201).json({
      success: true,
      message: "User registered. Please verify your email.",
      user,
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

export const login = async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await query("SELECT * FROM public.users WHERE email = $1", [
      email,
    ]);
    const user = result.rows[0];

    if (!user || !(await bcryptjs.compare(password, user.password_hash))) {
      return res
        .status(401)
        .json({ success: false, message: "Invalid credentials" });
    }

    if (!user.is_verified) {
      return res.status(403).json({ 
        success: false, 
        message: "Please verify your email before logging in." 
      });
    }

    const { accessToken, refreshToken } = generateTokens(user.id);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    // Create session in DB
    await query(
      "INSERT INTO public.sessions (user_id, refresh_token, expires_at, user_agent, ip) VALUES ($1, $2, $3, $4, $5)",
      [user.id, refreshToken, expiresAt, req.headers["user-agent"], req.ip],
    );

    setAuthCookies(res, { accessToken, refreshToken });

    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        isVerified: user.is_verified,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

export const refresh = async (req, res) => {
  const { refreshToken } = req.cookies;
  if (!refreshToken) return res.status(401).json({ success: false });

  try {
    const sessionRes = await query(
      "SELECT user_id FROM public.sessions WHERE refresh_token = $1 AND expires_at > NOW()",
      [refreshToken],
    );

    if (sessionRes.rowCount === 0) {
      clearAuthCookies(res);
      return res
        .status(401)
        .json({ success: false, message: "Session expired" });
    }

    const userId = sessionRes.rows[0].user_id;
    const { accessToken, refreshToken: newRefreshToken } =
      generateTokens(userId);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    // Rotate refresh token
    await query(
      "UPDATE public.sessions SET refresh_token = $1, expires_at = $2 WHERE refresh_token = $3",
      [newRefreshToken, expiresAt, refreshToken],
    );

    setAuthCookies(res, { accessToken, refreshToken: newRefreshToken });
    res.json({ success: true });
  } catch (err) {
    res.status(401).json({ success: false });
  }
};

export const logout = async (req, res) => {
  const { refreshToken } = req.cookies;
  if (refreshToken) {
    await query("DELETE FROM public.sessions WHERE refresh_token = $1", [
      refreshToken,
    ]);
  }
  clearAuthCookies(res);
  res.json({ success: true, message: "Logged out" });
};

export const verifyEmail = async (req, res) => {
  const { token } = req.body;
  try {
    const tokenHash = hashToken(token);
    const result = await query(
      "SELECT id FROM public.users WHERE verification_token = $1 AND verification_token_expires_at > NOW()",
      [tokenHash],
    );

    if (result.rowCount === 0) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid or expired token" });
    }

    await query(
      "UPDATE public.users SET is_verified = TRUE, verification_token = NULL, verification_token_expires_at = NULL WHERE id = $1",
      [result.rows[0].id],
    );

    res.json({ success: true, message: "Email verified!" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

export const checkAuth = async (req, res) => {
  try {
    const result = await query(
      "SELECT id, email, name, is_verified FROM public.users WHERE id = $1",
      [req.userId],
    );
    if (result.rowCount === 0) return res.status(404).json({ success: false });

    const user = result.rows[0];
    res.json({ 
      success: true, 
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        isVerified: user.is_verified
      }
    });
  } catch (err) {
    res.status(500).json({ success: false });
  }
};

export const forgotPassword = async (req, res) => {
  const { email } = req.body;
  try {
    const result = await query("SELECT id FROM public.users WHERE email = $1", [
      email,
    ]);
    if (result.rowCount === 0)
      return res
        .status(404)
        .json({ success: false, message: "User not found" });

    const resetToken = crypto.randomBytes(32).toString("hex");
    const resetTokenHash = hashToken(resetToken);
    const expiry = new Date(Date.now() + 60 * 60 * 1000); // 1h

    await query(
      "UPDATE public.users SET reset_token = $1, reset_token_expires_at = $2 WHERE email = $3",
      [resetTokenHash, expiry, email],
    );

    // In a real app, send email here with the RAW resetToken
    console.log(`[Auth] Reset token for ${email}: ${resetToken}`);

    res.json({
      success: true,
      message: "Password reset link sent to your email",
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

export const resetPassword = async (req, res) => {
  const { token } = req.params;
  const { password } = req.body;
  try {
    const tokenHash = hashToken(token);
    const result = await query(
      "SELECT id FROM public.users WHERE reset_token = $1 AND reset_token_expires_at > NOW()",
      [tokenHash],
    );

    if (result.rowCount === 0) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid or expired reset token" });
    }

    const userId = result.rows[0].id;
    const passwordHash = await bcryptjs.hash(password, 10);

    await query(
      "UPDATE public.users SET password_hash = $1, reset_token = NULL, reset_token_expires_at = NULL WHERE id = $2",
      [passwordHash, userId],
    );

    res.json({ success: true, message: "Password reset successful!" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
