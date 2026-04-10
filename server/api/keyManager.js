/**
 * API Key Manager
 *
 * Handles generation, validation, listing, and revocation of API keys.
 * Keys are stored in `data/api-keys.json` so they survive server restarts.
 *
 * Key format: sk_live_<32 random hex chars>
 * Example:    sk_live_a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4
 */

import fs   from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomBytes }   from 'crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.resolve(__dirname, '../../data/api-keys.json');

// ── Persistence helpers ──────────────────────────────────────────────────────

function _load() {
  try {
    if (!fs.existsSync(DATA_FILE)) return {};
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function _save(store) {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf8');
}

// In-memory cache (synced to disk on every write)
let _store = _load();

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Generate a new API key.
 * @param {{ name: string, owner?: string, note?: string }} meta
 * @returns {{ key: string, id: string, name: string, createdAt: string }}
 */
export function createApiKey({ name = 'Unnamed', owner = '', note = '' } = {}) {
  const raw = randomBytes(24).toString('hex');      // 48 hex chars
  const key = `sk_live_${raw}`;
  const id  = randomBytes(8).toString('hex');       // short unique ID

  const record = {
    id,
    name,
    owner,
    note,
    key,
    active:    true,
    createdAt: new Date().toISOString(),
    lastUsed:  null,
    useCount:  0,
  };

  _store[key] = record;
  _save(_store);

  console.log(`[KeyManager] Created key "${name}" (${id})`);
  return record;
}

/**
 * Validate an API key.
 * @param {string} key
 * @returns {{ valid: boolean, record?: object, reason?: string }}
 */
export function validateApiKey(key) {
  if (!key) return { valid: false, reason: 'No API key provided' };

  const record = _store[key];
  if (!record)         return { valid: false, reason: 'Key not found' };
  if (!record.active)  return { valid: false, reason: 'Key is revoked' };

  // Update usage stats (async write to avoid blocking WS handshake)
  record.lastUsed = new Date().toISOString();
  record.useCount += 1;
  setImmediate(() => _save(_store));

  return { valid: true, record };
}

/**
 * List all API keys (keys masked for safety).
 * @returns {Array}
 */
export function listApiKeys() {
  return Object.values(_store).map((r) => ({
    ...r,
    key: maskKey(r.key),   // never expose full key in list endpoint
  }));
}

/**
 * Revoke an API key by its ID.
 * @param {string} id
 * @returns {boolean}
 */
export function revokeApiKey(id) {
  const record = Object.values(_store).find((r) => r.id === id);
  if (!record) return false;
  record.active = false;
  _save(_store);
  console.log(`[KeyManager] Revoked key "${record.name}" (${id})`);
  return true;
}

/**
 * Get count of active keys.
 */
export function getKeyCount() {
  return Object.values(_store).filter((r) => r.active).length;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

export function maskKey(key) {
  // Show first 12 chars + masked middle + last 4: sk_live_a1b2...3d4e
  if (!key || key.length < 16) return '***';
  return key.slice(0, 16) + '...' + key.slice(-4);
}
