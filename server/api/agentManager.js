import { query } from './db.js';
import { randomBytes } from 'crypto';

/**
 * Create a new AI Voice Agent for a specific user.
 */
export async function createAgent(userId, { name, role, useCase, voice, tone, instructions, img }) {
  // Check if an agent with the same name already exists for this user
  const existing = await query('SELECT id FROM public.agents WHERE user_id = $1 AND name = $2', [userId, name]);
  if (existing.rowCount > 0) {
    throw new Error('You already have an agent with this name. Please choose a unique name.');
  }

  const id = `agent_${randomBytes(6).toString('hex')}`;
  
  await query(
    `INSERT INTO public.agents (id, user_id, name, role, use_case, voice, tone, instructions, img)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [id, userId, name, role, useCase, voice, tone, instructions || '', img || '']
  );

  return { id, name, role, useCase, voice, tone, instructions, img };
}

/**
 * List all agents for a specific user.
 */
export async function listAgents(userId) {
  const res = await query('SELECT * FROM public.agents WHERE user_id = $1 ORDER BY created_at DESC', [userId]);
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
 * Get a specific agent by ID and user_id.
 */
export async function getAgent(userId, id) {
  const res = await query('SELECT * FROM public.agents WHERE id = $1 AND user_id = $2', [id, userId]);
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
export async function deleteAgent(userId, id) {
  const res = await query('DELETE FROM public.agents WHERE id = $1 AND user_id = $2', [id, userId]);
  return res.rowCount > 0;
}

/**
 * Update an agent.
 */
export async function updateAgent(userId, id, data) {
  const res = await query('SELECT * FROM public.agents WHERE id = $1 AND user_id = $2', [id, userId]);
  if (res.rowCount === 0) return null;

  const current = res.rows[0];
  const updated = { ...current, ...data, updated_at: new Date() };

  await query(
    `UPDATE public.agents 
     SET name = $1, role = $2, use_case = $3, voice = $4, tone = $5, instructions = $6, img = $7, updated_at = $8
     WHERE id = $9 AND user_id = $10`,
    [
      updated.name, updated.role, updated.use_case, updated.voice, 
      updated.tone, updated.instructions, updated.img, updated.updated_at, id, userId
    ]
  );

  return updated;
}
