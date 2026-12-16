import { Capacitor, registerPlugin } from "@capacitor/core";

interface SecureTokenPlugin {
  get(): Promise<{ value: string | null }>;
  set(options: { value: string }): Promise<void>;
  remove(): Promise<void>;
}

const SecureToken = registerPlugin<SecureTokenPlugin>("SecureToken");

function isAndroidApp(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}

export async function getSecureToken(): Promise<string | null> {
  if (!isAndroidApp()) return null;
  const result = await SecureToken.get();
  return result.value || null;
}

export async function setSecureToken(value: string): Promise<void> {
  if (!isAndroidApp()) return;
  if (!value || !value.trim()) {
    throw new Error("Cannot save an empty authentication token.");
  }
  await SecureToken.set({ value });
}

export async function clearSecureToken(): Promise<void> {
  if (!isAndroidApp()) return;
  await SecureToken.remove();
}
