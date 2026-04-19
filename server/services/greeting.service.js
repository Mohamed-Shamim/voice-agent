import { logger } from "../utils/logger.js";
import { query } from "../api/db.js";

/**
 * VamiGreetingPredictor
 * Uses behavioral signals to predict the best conversational greeting or prompt.
 * Signals: scrollDepth, timeOnPage, activePage, clicks (pricing/features/etc.)
 */
export const VamiGreetingPredictor = {
  /**
   * Predict a greeting based on signals.
   * Returns a standard greeting or a context-aware one.
   */
  async predictGreeting(agentId, signals = {}) {
    const { 
      scrollDepth = 0, 
      timeOnPage = 0, 
      activePage = "/", 
      lastClickedText = "",
      isReturning = false 
    } = signals;

    logger.debug(`[Greeting] Predicting for Agent: ${agentId} on ${activePage}. Signals:`, signals);

    // 1. High Intent: Pricing Page
    if (activePage.includes("/pricing") || lastClickedText.toLowerCase().includes("pricing")) {
      return {
        text: "I noticed you're checking out our pricing. Need help finding a plan that fits your needs?",
        intent: "pricing_explainer"
      };
    }

    // 2. High Intent: Features / Setup
    if (activePage.includes("/features") || activePage.includes("/docs")) {
      return {
        text: "Explore our capabilities! Do you want a quick walkthrough of how vami works?",
        intent: "feature_tour"
      };
    }

    // 3. Returning User
    if (isReturning) {
      return {
        text: "Welcome back! Ready to pick up where we left off?",
        intent: "continuation"
      };
    }

    // 4. Low Intent but Engaged (Deep Scroll or Long Time)
    if (scrollDepth > 60 || timeOnPage > 30) {
      return {
        text: "It looks like you're diving deep into our site. Anything specific I can help you find?",
        intent: "proactive_help"
      };
    }

    // 5. Default Fallback
    return {
      text: "Hi there! I'm vami. How can I assist you today?",
      intent: "standard_intro"
    };
  },

  /**
   * Log behavioral signals for future optimization (and conversion tracking).
   */
  async logSignals(sessionId, agentId, signals) {
    try {
      await query(
        `INSERT INTO public.analytics_events (session_id, agent_id, event_type, payload)
         VALUES ($1, $2, $3, $4)`,
        [sessionId, agentId, "behavior_signals", JSON.stringify(signals)]
      );
    } catch (err) {
      logger.error({ err, sessionId }, "[Greeting] Failed to log behavior signals");
    }
  }
};
