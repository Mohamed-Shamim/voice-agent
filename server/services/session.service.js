import { query } from "../api/db.js";
import { logger } from "../utils/logger.js";

/**
 * VamiSessionService
 * Handles session persistence, cross-tab continuity, and memory relevance scoring.
 */
export const VamiSessionService = {
  /**
   * Get or create a session by ID.
   * Sessions are used to track a user across multiple tabs and visits.
   */
  async getOrCreateSession(sessionId, agentId, metadata = {}) {
    try {
      // 1. Try to find existing session
      const res = await query(`SELECT * FROM public.sessions WHERE id = $1`, [
        sessionId,
      ]);

      if (res.rows.length > 0) {
        // Update heartbeat
        await query(
          `UPDATE public.sessions SET last_active_at = NOW() WHERE id = $1`,
          [sessionId],
        );
        return res.rows[0];
      }

      // 2. Create new session if not found
      logger.info(
        `[Session] Creating new session: ${sessionId} for agent: ${agentId}`,
      );
      const insertRes = await query(
        `INSERT INTO public.sessions (id, agent_id, metadata)
         VALUES ($1, $2, $3)
         RETURNING *`,
        [sessionId, agentId, JSON.stringify(metadata)],
      );
      return insertRes.rows[0];
    } catch (err) {
      logger.error(
        { err, sessionId },
        "[Session] Failed to get/create session",
      );
      // Fallback: return a temporary object so the engine doesn't crash
      return { id: sessionId, agent_id: agentId, metadata: {} };
    }
  },

  /**
   * Retrieve relevant past context (Memory) for the current session.
   * Only returns conversations with a high relevance_score.
   */
  async getSessionMemory(sessionId, minScore = 0.5) {
    try {
      const res = await query(
        `SELECT id, metadata, relevance_score, started_at
         FROM public.conversations
         WHERE user_session = $1 AND relevance_score >= $2
         ORDER BY started_at DESC
         LIMIT 5`,
        [sessionId, minScore],
      );

      // Extract summaries or key intents from metadata
      return res.rows.map((conv) => ({
        id: conv.id,
        summary:
          conv.metadata?.summary ||
          conv.metadata?.last_intent ||
          "Past interaction",
        score: conv.relevance_score,
        date: conv.started_at,
      }));
    } catch (err) {
      logger.error({ err, sessionId }, "[Session] Memory retrieval failed");
      return [];
    }
  },

  /**
   * Update session variables (long-term preferences).
   */
  async updateSessionVariables(sessionId, variables) {
    try {
      await query(
        `UPDATE public.sessions 
         SET variables = variables || $1::jsonb, last_active_at = NOW()
         WHERE id = $2`,
        [JSON.stringify(variables), sessionId],
      );
    } catch (err) {
      logger.error({ err, sessionId }, "[Session] Failed to update variables");
    }
  },

  /**
   * Sync active agent state to the session.
   */
  async syncSessionMetadata(sessionId, metadata) {
    await query(
      `UPDATE public.sessions SET metadata = metadata || $1::jsonb WHERE id = $2`,
      [JSON.stringify(metadata), sessionId],
    );
  },
};
