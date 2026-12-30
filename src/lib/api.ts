import { Capacitor } from "@capacitor/core";
import {
  clearSecureToken,
  getSecureToken,
  setSecureToken,
} from "@/lib/secureToken";

/* Website requests keep the HttpOnly cookie + CSRF contract.
 * Android uses a revocable Bearer token stored with Android Keystore; admin sessions have a shorter expiry.
 * Never persist the native access token in localStorage.
 */
const DEFAULT_API = "https://api.ammahomepickles.in/api";
const rawApi = String(import.meta.env.VITE_API_URL || DEFAULT_API)
  .trim()
  .replace(/\/+$/, "");
const unsafeProductionApi =
  /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(?:\/|$)/i.test(rawApi) ||
  /\.onrender\.com(?:\/|$)/i.test(rawApi);
const configuredApi = import.meta.env.PROD && unsafeProductionApi
  ? DEFAULT_API
  : rawApi;

export const API = configuredApi.endsWith("/api")
  ? configuredApi
  : `${configuredApi}/api`;

const SESSION_EXPIRY_KEY = "ahf:mobile-session-expires-at";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function isAndroidApp(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function decodeJwtExpiryMs(token: string): number | null {
  try {
    const payloadPart = token.split(".")[1];
    if (!payloadPart) return null;
    const normalized = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
    const payload = JSON.parse(decoded) as { exp?: unknown };
    const exp = Number(payload.exp);
    return Number.isFinite(exp) && exp > 0 ? exp * 1000 : null;
  } catch {
    return null;
  }
}

export function setCsrfToken(value: string | null) {
  if (typeof sessionStorage === "undefined") return;
  if (value) sessionStorage.setItem("ahf:csrf", value);
  else sessionStorage.removeItem("ahf:csrf");
}

export function clearCsrfToken() {
  setCsrfToken(null);
}

export async function setAccessToken(value: string): Promise<void> {
  if (!isAndroidApp()) return;
  if (!value || !value.trim()) {
    throw new Error("The server did not return a valid mobile session token.");
  }
  const expiresAt = decodeJwtExpiryMs(value);
  if (!expiresAt) {
    throw new Error("The server returned a session token without a valid expiry.");
  }
  await setSecureToken(value);
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(SESSION_EXPIRY_KEY, String(expiresAt));
  }
}

export async function clearAccessToken(): Promise<void> {
  if (isAndroidApp()) {
    await clearSecureToken();
  }
  if (typeof localStorage !== "undefined") {
    localStorage.removeItem("token");
    localStorage.removeItem(SESSION_EXPIRY_KEY);
  }
}

/** Compatibility helper for callers that explicitly provide a token. */
export function authHeaders(token?: string): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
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

  const native = isAndroidApp();
  if (native) {
    let nativeToken: string | null = null;
    try {
      nativeToken = await getSecureToken();
    } catch {
      await clearAccessToken().catch(() => undefined);
      throw new ApiError(401, "Your saved session could not be read. Please sign in again.");
    }

    if (nativeToken) {
      const expiresAt = decodeJwtExpiryMs(nativeToken);
      if (!expiresAt || Date.now() >= expiresAt) {
        await clearAccessToken();
        throw new ApiError(401, "Your 7-day session has expired. Please sign in again.");
      }
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(SESSION_EXPIRY_KEY, String(expiresAt));
      }
      headers.set("Authorization", `Bearer ${nativeToken}`);
    }
  } else if (!isSafeMethod(method) && !isCsrfExempt(path)) {
    // Browser sessions continue using the website's existing CSRF protection.
    let csrfToken = typeof sessionStorage !== "undefined"
      ? sessionStorage.getItem("ahf:csrf")
      : null;
    if (!csrfToken) {
      try {
        await recoverCsrfToken();
        csrfToken = typeof sessionStorage !== "undefined"
          ? sessionStorage.getItem("ahf:csrf")
          : null;
      } catch {
        // The protected request returns the authoritative authentication error.
      }
    }
    if (csrfToken) headers.set("X-CSRF-Token", csrfToken);
  }

  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      ...options,
      method,
      headers,
      credentials: "include",
    });
  } catch (error) {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("ahf:network-error", {
        detail: { message: navigator.onLine
          ? "Something went wrong connecting to Amma Home Foods. Check your internet or Wi-Fi and try again."
          : "No internet connection. Please connect to Wi-Fi or mobile data and try again." },
      }));
    }
    throw error;
  }

  if (response.ok && typeof window !== "undefined") {
    window.dispatchEvent(new Event("ahf:network-recovered"));
  } else if (response.status >= 500 && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("ahf:network-error", {
      detail: { message: "Amma Home Foods is temporarily unavailable. Please try again in a moment." },
    }));
  }

  let responseData: unknown = null;
  try {
    responseData = await response.clone().json();
  } catch {
    // Non-JSON responses (such as invoice PDFs) have no auth payload.
  }

  if (
    response.ok &&
    isRecord(responseData) &&
    typeof responseData.access_token === "string"
  ) {
    await setAccessToken(responseData.access_token);
  }

  if (isRecord(responseData) && typeof responseData.csrf_token === "string") {
    setCsrfToken(responseData.csrf_token);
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
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const errorData = isRecord(data) ? data : {};
    throw new ApiError(
      response.status,
      typeof errorData.detail === "string" ? errorData.detail : "Unable to download file.",
    );
  }
  return response.blob();
}
