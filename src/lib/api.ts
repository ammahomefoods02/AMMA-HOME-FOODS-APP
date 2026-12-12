/* Shared Amma Home Foods Website API client.
 * Authentication uses the Website API's HttpOnly session cookie and CSRF token.
 * Do not store administrator or customer bearer tokens in localStorage.
 */
const DEFAULT_API = "https://api.ammahomepickles.in/api";
const configuredApi = String(import.meta.env.VITE_API_URL || DEFAULT_API)
  .trim()
  .replace(/\/+$/, "");

export const API = configuredApi.endsWith("/api")
  ? configuredApi
  : `${configuredApi}/api`;

let csrfToken: string | null =
  typeof sessionStorage !== "undefined"
    ? sessionStorage.getItem("ahf:csrf")
    : null;

export function setCsrfToken(value: string | null) {
  csrfToken = value;
  if (typeof sessionStorage === "undefined") return;
  if (value) sessionStorage.setItem("ahf:csrf", value);
  else sessionStorage.removeItem("ahf:csrf");
}

export function clearCsrfToken() {
  setCsrfToken(null);
}

/** Legacy compatibility only. The production API authenticates with its session cookie. */
export function authHeaders(_token?: string): Record<string, string> {
  return {};
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSafeMethod(method: string) {
  return ["GET", "HEAD", "OPTIONS"].includes(method);
}

function isCsrfExempt(path: string) {
  return [
    "/auth/login",
    "/auth/google",
    "/auth/signup/request-otp",
    "/auth/signup/resend-otp",
    "/auth/signup/verify-otp",
    "/auth/forgot-password",
    "/auth/verify-otp",
    "/auth/reset-password",
    "/auth/admin/2fa/setup",
    "/auth/admin/2fa/enable",
    "/auth/admin/2fa/verify",
    "/auth/csrf/recover",
  ].some((route) => path.startsWith(route));
}

async function recoverCsrfToken() {
  const response = await fetch(`${API}/auth/csrf/recover`, {
    method: "POST",
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  const data = await response.json().catch(() => null);
  if (response.ok && typeof data?.csrf_token === "string") {
    setCsrfToken(data.csrf_token);
  }
}

export async function apiFetch(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  const method = String(options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers || {});

  if (
    options.body &&
    typeof options.body === "string" &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  if (!isSafeMethod(method) && !isCsrfExempt(path)) {
    if (typeof sessionStorage !== "undefined") {
      csrfToken = sessionStorage.getItem("ahf:csrf");
    }
    if (!csrfToken) {
      try {
        await recoverCsrfToken();
      } catch {
        // The protected request will return the authoritative authentication error.
      }
    }
    if (csrfToken) headers.set("X-CSRF-Token", csrfToken);
  }

  const response = await fetch(`${API}${path}`, {
    ...options,
    method,
    headers,
    credentials: "include",
  });

  // Login, signup verification and 2FA return a CSRF token with the new session.
  try {
    const data = await response.clone().json();
    if (typeof data?.csrf_token === "string") {
      setCsrfToken(data.csrf_token);
    }
  } catch {
    // Non-JSON responses (for example invoice PDFs) do not carry CSRF data.
  }

  return response;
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
    throw new Error(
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
