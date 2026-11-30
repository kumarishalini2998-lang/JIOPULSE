/**
 * JIOPULSE REST API client.
 * Uses a same-origin API path by default (proxied to FastAPI in development).
 * Handles JWT auth via localStorage token.
 */

import { API_BASE } from "./apiBase";

function getToken() {
  return localStorage.getItem("jiopulse_token");
}

function setToken(token) {
  if (token) localStorage.setItem("jiopulse_token", token);
  else clearToken();
}

function clearToken() {
  localStorage.removeItem("jiopulse_token");
}

// FastAPI validation errors have detail: [{loc, msg, type}], not a string.
function responseError(payload, fallback) {
  const detail = payload?.detail ?? payload?.message;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail)) {
    const messages = detail.map((item) => {
      if (typeof item === "string") return item;
      if (!item || typeof item !== "object") return null;
      const field = Array.isArray(item.loc) ? item.loc.filter((part) => part !== "body").join(".") : "";
      return typeof item.msg === "string" ? `${field ? `${field}: ` : ""}${item.msg}` : null;
    }).filter(Boolean);
    if (messages.length) return messages.join("; ");
  }
  return fallback;
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if ((res.status === 401 || res.status === 403) && token) {
    // A stale response must not clear a newer session acquired meanwhile.
    if (getToken() === token) clearToken();
    const err = new Error("Unauthorized");
    err.status = res.status;
    throw err;
  }

  if (!res.ok) {
    let detail = "Request failed";
    try {
      const json = await res.json();
      detail = responseError(json, detail);
    } catch {
      detail = res.statusText || detail;
    }
    const err = new Error(detail);
    err.status = res.status;
    throw err;
  }

  if (res.status === 204) return null;
  return res.json();
}

// Auth API
export const authAPI = {
  register: async (email, password, full_name) => {
    const data = await request("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, full_name }),
    });
    setToken(data.access_token);
    return data;
  },

  login: async (email, password) => {
    // FastAPI expects form-urlencoded for OAuth2PasswordRequestForm
    const form = new URLSearchParams();
    form.append("username", email);
    form.append("password", password);

    const res = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form,
    });

    if (!res.ok) {
      let detail = "Invalid email or password";
      try {
        const json = await res.json();
        detail = responseError(json, detail);
      } catch {
        /* ignore */
      }
      const err = new Error(detail);
      err.status = res.status;
      throw err;
    }

    const data = await res.json();
    setToken(data.access_token);
    return data;
  },

  logout: () => {
    clearToken();
    window.location.href = "/login";
  },

  me: async () => {
    return request("/auth/me");
  },

  forgotPassword: async (email) => {
    return request("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },

  resetPassword: async (token, new_password) => {
    return request("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, new_password }),
    });
  },

  changePassword: (current_password, new_password) => request("/auth/change-password", {
    method: "POST",
    body: JSON.stringify({ current_password, new_password }),
  }),

  revokeSessions: () => request("/auth/revoke-sessions", { method: "POST" }),

  hasToken: () => !!getToken(),

  clearToken,

  setToken,
  getToken,
};

// Network Tests API
export const networkTestsAPI = {
  create: async (data) => {
    return request("/network-tests", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  list: async (limit = 100) => {
    return request(`/network-tests?limit=${limit}`);
  },

  latest: async () => {
    return request("/network-tests/latest");
  },

  get: async (id) => {
    return request(`/network-tests/${id}`);
  },
};


// Diagnosis API
export const diagnosisAPI = {
  create: async (network_test_id) => {
    return request("/diagnosis", {
      method: "POST",
      body: JSON.stringify({ network_test_id }),
    });
  },

  recent: async (limit = 20) => {
    return request(`/diagnosis/recent?limit=${limit}`);
  },

  get: async (id) => {
    return request(`/diagnosis/${id}`);
  },
};

// Community Reports API
export const communityAPI = {
  create: async (data) => {
    return request("/community/reports", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  list: async (limit = 400, includeDemo = false) => {
    return request(`/community/reports?limit=${limit}&include_demo=${includeDemo}`);
  },

  clusters: async () => {
    return request("/community/clusters");
  },

  stats: async () => {
    return request("/community/stats");
  },
};

// Analytics API
export const analyticsAPI = {
  summary: async () => {
    return request("/analytics/summary");
  },

  trends: async (days = 30) => {
    return request(`/analytics/trends?days=${days}`);
  },

  areaComparison: async () => {
    return request("/analytics/area-comparison");
  },
};

// Reports API
export const reportsAPI = {
  generate: async (network_test_id, title) => {
    return request("/reports/generate", {
      method: "POST",
      body: JSON.stringify({ network_test_id, title }),
    });
  },

  list: async (limit = 50) => {
    return request(`/reports?limit=${limit}`);
  },

  get: async (id) => {
    return request(`/reports/${id}`);
  },
};

// Support API
export const supportAPI = {
  resources: async () => {
    return request("/support/resources");
  },

  createComplaint: async (issue_description) => {
    return request("/support/complaint", {
      method: "POST",
      body: JSON.stringify({ issue_description }),
    });
  },

  listComplaints: async (limit = 50) => {
    return request(`/support/complaints?limit=${limit}`);
  },
};

// Admin API
export const adminAPI = {
  stats: async () => {
    return request("/admin/stats");
  },

  reports: async (status_filter) => {
    const q = status_filter ? `?status_filter=${status_filter}` : "";
    return request(`/admin/reports${q}`);
  },

  moderateReport: async (report_id, status) => {
    return request(`/admin/reports/${report_id}`, {
      method: "PUT",
      body: JSON.stringify({ status }),
    });
  },

  users: async () => {
    return request("/admin/users");
  },

  cases: (status_filter) => request(`/admin/cases${status_filter ? `?status_filter=${encodeURIComponent(status_filter)}` : ""}`),
  updateCase: (case_id, status, internal_notes) => request(`/admin/cases/${encodeURIComponent(case_id)}`, {
    method: "PUT",
    body: JSON.stringify({ status, internal_notes }),
  }),
};

// Account API
export const accountAPI = {
  preferences: () => request("/users/me/preferences"),
  privacy: () => request("/users/me/privacy"),
  updatePreferences: (patch) => request("/users/me/preferences", {
    method: "PUT",
    body: JSON.stringify(patch),
  }),
  deleteAccount: () => request("/users/me", {
    method: "DELETE",
    body: JSON.stringify({ confirmation: "DELETE" }),
  }),
  updateProfile: (full_name) => request("/users/me/preferences", {
    method: "PUT",
    body: JSON.stringify({ full_name }),
  }),
};
