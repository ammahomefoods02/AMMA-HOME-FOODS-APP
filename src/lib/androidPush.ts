import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { apiJson } from "@/lib/api";

export const ANDROID_ORDER_PUSH_OPT_IN_KEY = "ahf:android-order-push-opt-in";
const ANDROID_PUSH_TOKEN_KEY = "ahf:android-push-token";
const CONSENT_EVENT = "ahf:android-order-push-consent";

export type AndroidPushConsentResult = "enabled" | "unsupported" | "denied";

/** Called only after the customer explicitly enables order notifications. */
export async function requestAndroidOrderPushConsent(): Promise<AndroidPushConsentResult> {
  if (!Capacitor.isNativePlatform()) return "unsupported";

  let permission = await PushNotifications.checkPermissions();
  if (permission.receive !== "granted") {
    permission = await PushNotifications.requestPermissions();
  }
  if (permission.receive !== "granted") return "denied";

  localStorage.setItem(ANDROID_ORDER_PUSH_OPT_IN_KEY, "true");
  window.dispatchEvent(new Event(CONSENT_EVENT));
  return "enabled";
}

/** Register the current Android FCM token with the authenticated production API. */
export async function startAndroidPushRegistration(): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) return () => undefined;
  if (localStorage.getItem(ANDROID_ORDER_PUSH_OPT_IN_KEY) !== "true") return () => undefined;

  const permission = await PushNotifications.checkPermissions();
  if (permission.receive !== "granted") return () => undefined;

  let active = true;
  const registrationListener = await PushNotifications.addListener("registration", async ({ value }) => {
    if (!active || !value) return;
    if (localStorage.getItem(ANDROID_ORDER_PUSH_OPT_IN_KEY) !== "true") return;
    localStorage.setItem(ANDROID_PUSH_TOKEN_KEY, value);
    try {
      await apiJson("/push/android/register", {
        method: "POST",
        body: JSON.stringify({
          token: value,
          order_updates_opt_in: true,
          marketing_opt_in: false,
        }),
      });
      // If the customer disabled notifications while registration was in flight,
      // remove the just-registered token rather than leaving a stale subscription.
      if (!active || localStorage.getItem(ANDROID_ORDER_PUSH_OPT_IN_KEY) !== "true") {
        await apiJson("/push/android/unregister", {
          method: "POST",
          body: JSON.stringify({ token: value }),
        });
        localStorage.removeItem(ANDROID_PUSH_TOKEN_KEY);
      }
    } catch (error) {
      console.error("Could not register this Android device for order updates:", error);
    }
  });

  const errorListener = await PushNotifications.addListener("registrationError", (error) => {
    console.error("Android FCM registration failed:", error);
  });

  try {
    await PushNotifications.register();
  } catch (error) {
    active = false;
    await registrationListener.remove();
    await errorListener.remove();
    throw error;
  }

  return () => {
    active = false;
    void registrationListener.remove();
    void errorListener.remove();
  };
}

/** Revoke the device registration before the customer session is closed. */
export async function disableAndroidOrderPushNotifications(): Promise<void> {
  const token = localStorage.getItem(ANDROID_PUSH_TOKEN_KEY);
  try {
    if (token) {
      await apiJson("/push/android/unregister", {
        method: "POST",
        body: JSON.stringify({ token }),
      });
    }
  } finally {
    localStorage.removeItem(ANDROID_ORDER_PUSH_OPT_IN_KEY);
    localStorage.removeItem(ANDROID_PUSH_TOKEN_KEY);
    window.dispatchEvent(new Event(CONSENT_EVENT));
  }
}
