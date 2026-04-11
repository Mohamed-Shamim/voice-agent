/**
 * API Key Manager (SQL Version)
 * handles generation, validation, listing, and revocation of API keys in Neon PostgreSQL.
 */

import { randomBytes } from "crypto";
import { query } from "./db.js";

/**
 * Generate a new API key.
 * @param {{ name: string, owner?: string, note?: string }} meta
 * @returns {{ key: string, id: string, name: string, createdAt: string }}
 */
export async function createApiKey({
  name = "Unnamed",
  owner = "",
  note = "",
} = {}) {
  const raw = randomBytes(24).toString("hex"); // 48 hex chars
  const key = `sk_live_${raw}`;
  const id = randomBytes(8).toString("hex"); // short unique ID
  const now = new Date();

  await query(
    `INSERT INTO api_keys (id, name, key_hash, owner, note, active, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [id, name, key, owner, note, true, now],
  );

  console.log(`[KeyManager] Created key "${name}" (${id})`);

  return {
    id,
    name,
    owner,
    note,
    key,
    active: true,
    createdAt: now.toISOString(),
  };
}

/**
 * Validate an API key.
 * @param {string} key
 * @returns {{ valid: boolean, record?: object, reason?: string }}
 */
export async function validateApiKey(key) {
  if (!key) return { valid: false, reason: "No API key provided" };

  const res = await query("SELECT * FROM api_keys WHERE key_hash = $1", [key]);

  if (res.rowCount === 0) return { valid: false, reason: "Key not found" };

  const record = res.rows[0];
  if (!record.active) return { valid: false, reason: "Key is revoked" };

  // Update usage stats (fire and forget update)
  query(
    "UPDATE api_keys SET last_used = $1, use_count = use_count + 1 WHERE id = $2",
    [new Date(), record.id],
  ).catch((err) =>
    console.error("[KeyManager] Failed to update stats:", err.message),
  );

  return {
    valid: true,
    record: {
      ...record,
      createdAt: record.created_at,
      lastUsed: record.last_used,
      useCount: record.use_count,
    },
  };
}

/**
 * List all API keys (keys masked for safety).
 * @returns {Array}
 */
export async function listApiKeys() {
  const res = await query("SELECT * FROM api_keys ORDER BY created_at DESC");

  return res.rows.map((r) => ({
    id: r.id,
    name: r.name,
    owner: r.owner,
    note: r.note,
    key: maskKey(r.key_hash),
    active: r.active,
    createdAt: r.created_at,
    lastUsed: r.last_used,
    useCount: r.use_count,
  }));
}

/**
 * Revoke an API key by its ID.
 * @param {string} id
 * @returns {boolean}
 */
export async function revokeApiKey(id) {
  const res = await query("UPDATE api_keys SET active = false WHERE id = $1", [
    id,
  ]);
  if (res.rowCount > 0) {
    console.log(`[KeyManager] Revoked key (${id})`);
    return true;
  }
  return false;
}

/**
 * Get count of active keys.
 */
export async function getKeyCount() {
  const res = await query("SELECT COUNT(*) FROM api_keys WHERE active = true");
  return parseInt(res.rows[0].count, 10);
}

// ── Helpers ──────────────────────────────────────────────────────────────────

export function maskKey(key) {
  // Show first 12 chars + masked middle + last 4: sk_live_a1b2...3d4e
  if (!key || key.length < 16) return "***";
  return key.slice(0, 16) + "..." + key.slice(-4);
}
