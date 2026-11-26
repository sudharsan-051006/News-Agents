/**
 * Trends API Client for Elinity News Web.
 * Connects to the backend trends proxy endpoints.
 */

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api";

async function request(endpoint, options = {}) {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  if (!res.ok) {
    const errText = await res.text();
    let detail = errText;
    try {
      const parsed = JSON.parse(errText);
      detail = parsed.detail || errText;
    } catch {
      // Keep raw
    }
    throw new Error(detail || `Request failed with status ${res.status}`);
  }

  return res.json();
}

export async function getTrends(limit = 60) {
  return request(`/trends?limit=${limit}`);
}

export async function refreshTrends() {
  return request("/trends/refresh", {
    method: "POST",
  });
}
