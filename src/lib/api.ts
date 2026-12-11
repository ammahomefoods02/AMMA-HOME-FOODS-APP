// The Android app uses its own API service; the website API is not an app API proxy.
export const API = "https://amma-home-foods-app.onrender.com";

export function authHeaders(token?: string): Record<string, string> {
  const value = token || localStorage.getItem("token") || "";
  return value ? { Authorization: `Bearer ${value}` } : {};
}

export async function apiFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers || {});
  const token = localStorage.getItem("token");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body && typeof options.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return fetch(`${API}${path.startsWith("/") ? path : `/${path}`}`, { ...options, headers });
}

export async function apiJson<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await apiFetch(path, options);
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.detail || data?.message || `Request failed (${response.status})`);
  }
  return data as T;
}
