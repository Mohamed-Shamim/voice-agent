import { randomBytes } from "crypto";
import { query } from "./db.js";

/**
 * Generate a new API key for a specific user.
 */
export async function createApiKey(userId, { name = "Unnamed", owner = "", note = "" } = {}) {
  const raw = randomBytes(24).toString("hex");
  const key = `sk_live_${raw}`;
  const id = randomBytes(8).toString("hex");
  const now = new Date();

  await query(
    `INSERT INTO public.api_keys (id, user_id, name, key_hash, owner, note, active, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [id, userId, name, key, owner, note, true, now],
  );

  return { id, name, owner, note, key, active: true, createdAt: now.toISOString() };
}

/**
 * Validate an API key and update usage stats.
 */
export async function validateApiKey(key) {
  if (!key) return { valid: false, reason: "No API key provided" };

  const res = await query("SELECT * FROM public.api_keys WHERE key_hash = $1", [key]);
  if (res.rowCount === 0) return { valid: false, reason: "Key not found" };

  const record = res.rows[0];
  if (!record.active) return { valid: false, reason: "Key is revoked" };

  query(
    "UPDATE public.api_keys SET last_used = $1, use_count = use_count + 1 WHERE id = $2",
    [new Date(), record.id],
  ).catch((err) => console.error("[KeyManager] Failed to update stats:", err.message));

  return { valid: true, record };
}

/**
 * List all API keys for a user (masked).
 */
export async function listApiKeys(userId) {
  const res = await query(
    "SELECT * FROM public.api_keys WHERE user_id = $1 ORDER BY created_at DESC",
    [userId]
  );

  return res.rows.map((r) => ({
    id: r.id,
    name: r.name,
    owner: r.owner,
    note: r.note,
    key: r.key_hash, // Return the full key, frontend will mask it for display
    active: r.active,
    createdAt: r.created_at,
    lastUsed: r.last_used,
    useCount: r.use_count,
  }));
}

/**
 * Revoke an API key by its ID for a user.
 */
export async function revokeApiKey(userId, id) {
  const res = await query(
    "UPDATE public.api_keys SET active = false WHERE id = $1 AND user_id = $2",
    [id, userId]
  );
  return res.rowCount > 0;
}

export function maskKey(key) {
  if (!key || key.length < 16) return "***";
  return key.slice(0, 16) + "..." + key.slice(-4);
}
