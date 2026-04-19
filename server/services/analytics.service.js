import { randomBytes } from 'crypto';
import { query } from '../api/db.js';
import { logger } from '../utils/logger.js';

/**
 * Analytics Service
 *
 * Tracks conversations and events for per-agent analytics.
 * All operations are fire-and-forget safe — errors are logged but
 * never bubble up to break the voice pipeline.
 */
export const Analytics = {
  /**
   * Create a new conversation record when a WebSocket connects.
   * @returns {string} conversationId
   */
  async startConversation(agentId, siteId = null, sessionToken = null) {
    const id = `conv_${randomBytes(8).toString('hex')}`;
    try {
      await query(
        `INSERT INTO public.conversations (id, agent_id, site_id, user_session)
         VALUES ($1, $2, $3, $4)`,
        [id, agentId, siteId, sessionToken]
      );
      logger.debug(`[Analytics] Conversation started: ${id}`);
    } catch (err) {
      logger.error({ err }, '[Analytics] Failed to start conversation');
    }
    return id;
  },

  /**
   * Close a conversation when WebSocket disconnects.
   */
  async endConversation(conversationId, messageCount = 0) {
    if (!conversationId) return;
    try {
      await query(
        `UPDATE public.conversations
         SET ended_at        = NOW(),
             messages_count  = $1,
             duration_seconds = EXTRACT(EPOCH FROM (NOW() - started_at))::INT
         WHERE id = $2`,
        [messageCount, conversationId]
      );
      logger.debug(`[Analytics] Conversation ended: ${conversationId} (${messageCount} msgs)`);
    } catch (err) {
      logger.error({ err }, '[Analytics] Failed to end conversation');
    }
  },

  /**
   * Track a single event within a conversation.
   */
  async trackEvent(conversationId, agentId, type, payload = {}) {
    try {
      await query(
        `INSERT INTO public.events (conversation_id, agent_id, type, payload)
         VALUES ($1, $2, $3, $4)`,
        [conversationId || null, agentId, type, JSON.stringify(payload || {})]
      );
      logger.debug(`[Analytics] Event tracked: ${type} for ${agentId}`);
    } catch (err) {
      logger.error({ err }, `[Analytics] Failed to track event: ${type}`);
    }
  },

  /**
   * Track a high-level analytics event (conversion, drop-off, etc.)
   * Uses the dedicated analytics_events table.
   */
  async trackAnalyticsEvent(sessionId, agentId, eventType, url = null, payload = {}) {
    try {
      await query(
        `INSERT INTO public.analytics_events (session_id, agent_id, event_type, url, payload)
         VALUES ($1, $2, $3, $4, $5)`,
        [sessionId, agentId, eventType, url, JSON.stringify(payload || {})]
      );
      logger.info(`[Analytics] 📊 ${eventType.toUpperCase()} tracked for session ${sessionId}`);
    } catch (err) {
      logger.error({ err }, `[Analytics] Failed to track analytics event: ${eventType}`);
    }
  },

  /**
   * Specific helper for conversions.
   */
  async trackConversion(sessionId, agentId, goalName, payload = {}) {
    return this.trackAnalyticsEvent(sessionId, agentId, 'conversion', null, { ...payload, goalName });
  },

  /**
   * Specific helper for intent transitions.
   */
  async trackIntentTransition(sessionId, agentId, fromIntent, toIntent) {
    return this.trackAnalyticsEvent(sessionId, agentId, 'intent_transition', null, { fromIntent, toIntent });
  }
};
