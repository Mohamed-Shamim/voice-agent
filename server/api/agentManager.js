import { query } from './db.js';
import { randomBytes } from 'crypto';

/**
 * Agent Manager (SQL Version)
 * Handles storage of custom AI voice agents in Neon PostgreSQL.
 */

/**
 * Create a new AI Voice Agent.
 */
export async function createAgent({ name, role, useCase, voice, tone, instructions, img }) {
  const id = `agent_${randomBytes(6).toString('hex')}`;
  
  await query(
    `INSERT INTO agents (id, name, role, use_case, voice, tone, instructions, img)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [id, name, role, useCase, voice, tone, instructions || '', img || '']
  );

  return { id, name, role, useCase, voice, tone, instructions, img };
}

/**
 * List all agents.
 */
export async function listAgents() {
  const res = await query('SELECT * FROM agents ORDER BY created_at DESC');
  return res.rows.map(r => ({
    id: r.id,
    name: r.name,
    role: r.role,
    useCase: r.use_case,
    voice: r.voice,
    tone: r.tone,
    instructions: r.instructions,
    img: r.img,
    createdAt: r.created_at
  }));
}

/**
 * Get a specific agent by ID.
 */
export async function getAgent(id) {
  const res = await query('SELECT * FROM agents WHERE id = $1', [id]);
  if (res.rowCount === 0) return null;
  const r = res.rows[0];
  return {
    id: r.id,
    name: r.name,
    role: r.role,
    useCase: r.use_case,
    voice: r.voice,
    tone: r.tone,
    instructions: r.instructions,
    img: r.img,
    createdAt: r.created_at
  };
}

/**
 * Delete an agent.
 */
export async function deleteAgent(id) {
  const res = await query('DELETE FROM agents WHERE id = $1', [id]);
  return res.rowCount > 0;
}

/**
 * Update an agent.
 */
export async function updateAgent(id, data) {
  const res = await query('SELECT * FROM agents WHERE id = $1', [id]);
  if (res.rowCount === 0) return null;

  const current = res.rows[0];
  const updated = { ...current, ...data, updated_at: new Date() };

  await query(
    `UPDATE agents 
     SET name = $1, role = $2, use_case = $3, voice = $4, tone = $5, instructions = $6, img = $7, updated_at = $8
     WHERE id = $9`,
    [
      updated.name, updated.role, updated.use_case, updated.voice, 
      updated.tone, updated.instructions, updated.img, updated.updated_at, id
    ]
  );

  return updated;
}
