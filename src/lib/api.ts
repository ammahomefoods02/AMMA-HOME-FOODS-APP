/* Amma Home Foods API client.
 * The FastAPI customer endpoints authenticate with the JWT access token
 * returned by /auth/login and /auth/google.
 */
const DEFAULT_API = "https://api.ammahomepickles.in/api";
const configuredApi = String(import.meta.env.VITE_API_URL || DEFAULT_API)
  .trim()
  .replace(/\/+$/, "");

export const API = configuredApi.endsWith("/api")
  ? configuredApi
  : `${configuredApi}/api`;

const TOKEN_KEY = "token";

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function setAccessToken(value: string) {
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(TOKEN_KEY, value);
  }
}

export function clearAccessToken() {
  if (typeof localStorage !== "undefined") {
    localStorage.removeItem(TOKEN_KEY);
  }
}

/** Compatibility helper for callers that construct request headers. */
export function authHeaders(token?: string): Record<string, string> {
  const accessToken = token || (typeof localStorage !== "undefined"
    ? localStorage.getItem(TOKEN_KEY)
    : null);
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function apiFetch(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(options.headers || {});
  if (options.body && typeof options.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const token = typeof localStorage !== "undefined"
    ? localStorage.getItem(TOKEN_KEY)
    : null;
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  return fetch(`${API}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });
}

export async function apiJson<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await apiFetch(path, options);
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorData = isRecord(data) ? data : {};
    const detail = errorData.detail;
    const message = errorData.message;
    throw new ApiError(
      response.status,
      (typeof detail === "string" && detail) ||
        (typeof message === "string" && message) ||
        `Request failed (${response.status})`,
    );
  }

  return data as T;
}

export async function apiBlob(path: string) {
  const response = await apiFetch(path);
  if (!response.ok) throw new Error("Unable to download file.");
  return response.blob();
}
