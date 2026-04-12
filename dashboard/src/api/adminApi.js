import { API_URL, ADMIN_SECRET } from "../config";

const headers = {
  "Content-Type": "application/json",
  "x-admin-secret": ADMIN_SECRET,
};

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(endpoint, options = {}) {
  const url = `${API_URL}${endpoint}`;
  const config = {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
    credentials: "include",
  };

  try {
    const response = await fetch(url, config);

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new ApiError(
        error.message || `API error: ${response.statusText}`,
        response.status,
      );
    }

    const data = await response.json();
    return data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(error.message || "Network error", 0);
  }
}

export const adminApi = {
  keys: {
    list: () => request("/api/keys"),
    create: (name) =>
      request("/api/keys", {
        method: "POST",
        body: JSON.stringify({ name }),
      }),
    delete: (id) =>
      request(`/api/keys/${id}`, {
        method: "DELETE",
      }),
    count: () => request("/api/keys/count"),
  },
  agents: {
    list: () => request("/api/agents"),
    get: (id) => request(`/api/agents/${id}`),
    create: (data) =>
      request("/api/agents", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id, data) =>
      request(`/api/agents/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    delete: (id) =>
      request(`/api/agents/${id}`, {
        method: "DELETE",
      }),
  },
};
