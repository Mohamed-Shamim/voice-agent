import { query } from './db.js';
import { randomBytes } from 'crypto';
import { logger } from '../utils/logger.js';

/**
 * Create a new AI Voice Agent for a specific user.
 */
export async function createAgent(userId, { name, role, useCase, voice, voiceId, voiceProvider, allowedDomain, tone, instructions, img }) {
  const existing = await query(
    'SELECT id FROM public.agents WHERE user_id = $1 AND name = $2',
    [userId, name]
  );
  if (existing.rowCount > 0) {
    throw new Error('You already have an agent with this name. Please choose a unique name.');
  }

  const id = `agent_${randomBytes(6).toString('hex')}`;

  await query(
    `INSERT INTO public.agents (id, user_id, name, role, use_case, voice, voice_id, voice_provider, allowed_domain, tone, instructions, img)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [id, userId, name, role, useCase, voice, voiceId || null, voiceProvider || null, allowedDomain || null, tone, instructions || '', img || '']
  );

  logger.info(`[AgentManager] Agent created: ${id} (${name}) for user ${userId}`);
  return { id, name, role, useCase, voice, voiceId, voiceProvider, allowedDomain, tone, instructions, img };
}

/**
 * List all agents for a specific user.
 */
export async function listAgents(userId) {
  const res = await query(
    'SELECT * FROM public.agents WHERE user_id = $1 ORDER BY created_at DESC',
    [userId]
  );
  return res.rows.map(mapRow);
}

/**
 * Get a specific agent by ID — must belong to userId.
 */
export async function getAgent(userId, id) {
  const res = await query(
    'SELECT * FROM public.agents WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (res.rowCount === 0) return null;
  return mapRow(res.rows[0]);
}

/**
 * Delete an agent — must belong to userId.
 */
export async function deleteAgent(userId, id) {
  const res = await query(
    'DELETE FROM public.agents WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  return res.rowCount > 0;
}

/**
 * Update an agent — must belong to userId.
 */
export async function updateAgent(userId, id, data) {
  const res = await query(
    'SELECT * FROM public.agents WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (res.rowCount === 0) return null;

  const current = res.rows[0];
  const n = {
    name:           data.name           ?? current.name,
    role:           data.role           ?? current.role,
    use_case:       data.useCase        ?? current.use_case,
    voice:          data.voice          ?? current.voice,
    voice_id:       data.voiceId        ?? current.voice_id,
    voice_provider: data.voiceProvider  ?? current.voice_provider,
    allowed_domain: data.allowedDomain  ?? current.allowed_domain,
    tone:           data.tone           ?? current.tone,
    instructions:   data.instructions   ?? current.instructions,
    img:            data.img            ?? current.img,
  };

  await query(
    `UPDATE public.agents
     SET name = $1, role = $2, use_case = $3, voice = $4, voice_id = $5,
         voice_provider = $6, allowed_domain = $7, tone = $8,
         instructions = $9, img = $10, updated_at = NOW()
     WHERE id = $11 AND user_id = $12`,
    [n.name, n.role, n.use_case, n.voice, n.voice_id, n.voice_provider,
     n.allowed_domain, n.tone, n.instructions, n.img, id, userId]
  );

  return { id, userId, ...n };
}

/** Map DB row → camelCase object */
function mapRow(r) {
  return {
    id:            r.id,
    name:          r.name,
    role:          r.role,
    useCase:       r.use_case,
    voice:         r.voice,
    voiceId:       r.voice_id,
    voiceProvider: r.voice_provider,
    allowedDomain: r.allowed_domain,
    tone:          r.tone,
    instructions:  r.instructions,
    img:           r.img,
    createdAt:     r.created_at,
  };
}
