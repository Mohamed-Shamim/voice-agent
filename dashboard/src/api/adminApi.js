import { API_URL } from "../config";
import { authApi } from "./authApi";

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(endpoint, options = {}, isRetry = false) {
  const url    = `${API_URL}${endpoint}`;
  const config = {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
    credentials: "include",
  };

  try {
    let response = await fetch(url, config);

    if (response.status === 401 && !isRetry) {
      try {
        await authApi.refreshToken();
        response = await fetch(url, config);
      } catch {
        throw new ApiError("Session expired. Please log in again.", 401);
      }
    }

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new ApiError(
        error.error || error.message || `API error: ${response.statusText}`,
        response.status
      );
    }

    return response.json();
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(err.message || "Network error", 0);
  }
}

export const adminApi = {
  // ── API Keys ───────────────────────────────────────────────────────────────
  keys: {
    list:   ()    => request("/api/keys"),
    count:  ()    => request("/api/keys/count"),
    create: (name) => request("/api/keys", { method: "POST", body: JSON.stringify({ name }) }),
    delete: (id)  => request(`/api/keys/${id}`, { method: "DELETE" }),
  },

  // ── Agents ─────────────────────────────────────────────────────────────────
  agents: {
    list:   ()         => request("/api/agents"),
    get:    (id)       => request(`/api/agents/${id}`),
    create: (data)     => request("/api/agents",    { method: "POST",   body: JSON.stringify(data) }),
    update: (id, data) => request(`/api/agents/${id}`, { method: "PUT",  body: JSON.stringify(data) }),
    delete: (id)       => request(`/api/agents/${id}`, { method: "DELETE" }),
  },

  // ── Voices ─────────────────────────────────────────────────────────────────
  voices: {
    /** Returns { voices: [{ id, name, gender, provider, locale }] } */
    list: () => request("/api/voices"),

    /**
     * Fetches audio preview for a voice.
     * Returns a Blob — caller creates URL.createObjectURL(blob) + plays it.
     */
    preview: async (text, voiceId, provider) => {
      const res = await fetch(`${API_URL}/api/voice/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, voiceId, provider }),
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new ApiError(err.error || "Voice preview failed", res.status);
      }
      return res.blob(); // audio/wav or audio/mpeg
    },
  },

  // ── Brain / Website Crawl ──────────────────────────────────────────────────
  brain: {
    /**
     * Register a website for crawling.
     * Returns { siteId, domain }
     */
    register: (url, agentId) =>
      request("/api/brain/register-site", {
        method: "POST",
        body: JSON.stringify({ url, agentId }),
      }),

    /**
     * Poll crawl status.
     * Returns { status: 'pending'|'crawling'|'ready'|'failed', pages_crawled: number }
     */
    status: (siteId) => request(`/api/brain/status/${siteId}`),

    /**
     * List all sites for an agent.
     * Returns { sites: [...] }
     */
    sites: (agentId) =>
      request(`/api/brain/sites${agentId ? `?agentId=${agentId}` : ""}`),

    /** Delete a registered site. */
    deleteSite: (siteId) =>
      request(`/api/brain/sites/${siteId}`, { method: "DELETE" }),
  },

  // ── Analytics ──────────────────────────────────────────────────────────────
  analytics: {
    /**
     * Returns { conversations, events, conversionScore }
     */
    summary: (agentId) =>
      request(`/api/analytics/summary?agentId=${agentId}`),
  },
};
