/* eslint-disable @typescript-eslint/no-explicit-any */
const WEBSITE_API = "https://api.ammahomepickles.in/api";

const configured = String(import.meta.env.VITE_API_URL || "")
  .trim()
  .replace(/\/$/, "");

export const API =
  configured && !configured.includes("amma-home-foods-app.onrender.com")
    ? configured
    : WEBSITE_API;

export function authHeaders(token?: string): Record<string, string> {
  const t = token || localStorage.getItem("token") || "";
  return t ? { Authorization: `Bearer ${t}` } : {};
}

export async function apiFetch(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(options.headers || {});
  const token = localStorage.getItem("token");

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  if (
    options.body &&
    typeof options.body === "string" &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  return fetch(`${API}${path}`, {
    ...options,
    headers,
  });
}

export async function apiJson<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await apiFetch(path, options);
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.detail ||
        data?.message ||
        `Request failed (${response.status})`,
    );
  }

  return data as T;
}
