import { API_URL } from "../config";

async function authRequest(endpoint, { method = "GET", body, headers = {} } = {}) {
  const url = `${API_URL}/api/auth${endpoint}`;
  const config = {
    method,
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    credentials: "include", // Required for cookies
  };
  if (body) config.body = JSON.stringify(body);

  const response = await fetch(url, config);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong");
  }

  return data;
}

export const authApi = {
  signup: (userData) => authRequest("/signup", { method: "POST", body: userData }),
  login: (credentials) => authRequest("/login", { method: "POST", body: credentials }),
  logout: () => authRequest("/logout", { method: "POST" }),
  
  checkAuth: async () => {
    try {
      return await authRequest("/check-auth");
    } catch (error) {
      try {
        await authRequest("/refresh-token", { method: "POST" });
        return await authRequest("/check-auth");
      } catch (refreshErr) {
        throw error;
      }
    }
  },

  verifyEmail: (token) => authRequest("/verify-email", { method: "POST", body: { token } }),
  refreshToken: () => authRequest("/refresh-token", { method: "POST" }),
  forgotPassword: (email) => authRequest("/forgot-password", { method: "POST", body: { email } }),
  resetPassword: (token, password) => authRequest(`/reset-password/${token}`, { method: "POST", body: { password } }),
};
