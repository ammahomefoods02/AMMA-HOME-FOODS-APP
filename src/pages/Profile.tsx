import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { apiJson } from "@/lib/api";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  Ban,
  Gift,
  Info,
  LockKeyhole,
  ChevronRight,
  FileText,
  LogOut,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  Share2,
  Shield,
  ShoppingBag,
  Sparkles,
  User,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import BottomNav from "@/components/BottomNav";
import { useToast } from "@/hooks/use-toast";

export default function Profile() {
  const navigate = useNavigate();

  const {
    user,
    logout,
    orders,
    updatePhone,
  } = useAuth();
  const { toast } = useToast();
  const [phoneDraft, setPhoneDraft] = useState("");
  const [editingPhone, setEditingPhone] = useState(false);
  const [savingPhone, setSavingPhone] = useState(false);
  const [pushState, setPushState] = useState("");
  const [androidPushEnabled, setAndroidPushEnabled] = useState(false);
  const [marketingPushOptIn, setMarketingPushOptIn] = useState(false);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    setAndroidPushEnabled(Boolean(localStorage.getItem("android_fcm_token")));
    setMarketingPushOptIn(localStorage.getItem("android_fcm_marketing_opt_in") === "true");
    let active = true;
    let registrationListener: { remove: () => Promise<void> } | undefined;
    let errorListener: { remove: () => Promise<void> } | undefined;

    void PushNotifications.addListener("registration", async ({ value }) => {
      const pending = localStorage.getItem("android_push_pending_preferences");
      if (!pending || !value) return;
      try {
        const preferences = JSON.parse(pending) as {
          order_updates_opt_in: boolean;
          marketing_opt_in: boolean;
        };
        await apiJson("/push/android/register", {
          method: "POST",
          body: JSON.stringify({ token: value, ...preferences }),
        });
        localStorage.setItem("android_fcm_token", value);
        localStorage.setItem("android_fcm_marketing_opt_in", String(preferences.marketing_opt_in));
        localStorage.removeItem("android_push_pending_preferences");
        if (active) {
          setAndroidPushEnabled(true);
          setPushState("Android notifications are enabled.");
        }
      } catch (error) {
        if (active) setPushState(error instanceof Error ? error.message : "Unable to save notification settings.");
      }
    }).then((handle) => {
      registrationListener = handle;
      if (!active) void handle.remove();
    });

    void PushNotifications.addListener("registrationError", ({ error }) => {
      if (active) setPushState(error?.message || "Android notification registration failed.");
    }).then((handle) => {
      errorListener = handle;
      if (!active) void handle.remove();
    });

    return () => {
      active = false;
      void registrationListener?.remove();
      void errorListener?.remove();
    };
  }, []);

  const enableAndroidPush = async () => {
    if (!Capacitor.isNativePlatform()) {
      setPushState("Push notifications can be enabled from the Android app.");
      return;
    }
    try {
      let permission = await PushNotifications.checkPermissions();
      if (permission.receive !== "granted") {
        permission = await PushNotifications.requestPermissions();
      }
      if (permission.receive !== "granted") {
        throw new Error("Notification permission was not granted. You can enable it in Android app settings.");
      }
      localStorage.setItem("android_push_pending_preferences", JSON.stringify({
        order_updates_opt_in: true,
        marketing_opt_in: marketingPushOptIn,
      }));
      setPushState("Registering this device…");
      await PushNotifications.register();
    } catch (error) {
      setPushState(error instanceof Error ? error.message : "Unable to enable Android notifications.");
    }
  };

  const disableAndroidPush = async () => {
    const token = localStorage.getItem("android_fcm_token");
    try {
      if (token) {
        await apiJson("/push/android/unregister", {
          method: "POST",
          body: JSON.stringify({ token }),
        });
      }
      await PushNotifications.unregister();
      localStorage.removeItem("android_fcm_token");
      localStorage.removeItem("android_fcm_marketing_opt_in");
      localStorage.removeItem("android_push_pending_preferences");
      setAndroidPushEnabled(false);
      setPushState("Android notifications have been turned off.");
    } catch (error) {
      setPushState(error instanceof Error ? error.message : "Unable to turn off notifications.");
    }
  };

  const updateMarketingPushPreference = async (checked: boolean) => {
    setMarketingPushOptIn(checked);
    const token = localStorage.getItem("android_fcm_token");
    if (!token || !Capacitor.isNativePlatform()) return;
    try {
      await apiJson("/push/android/register", {
        method: "POST",
        body: JSON.stringify({
          token,
          order_updates_opt_in: true,
          marketing_opt_in: checked,
        }),
      });
      localStorage.setItem("android_fcm_marketing_opt_in", String(checked));
      setPushState("Notification preferences updated.");
    } catch (error) {
      setPushState(error instanceof Error ? error.message : "Unable to update notification preferences.");
    }
  };

  if (!user) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#f8f7f1] px-6 pb-28 text-center">
        <div className="pointer-events-none absolute -left-24 top-28 h-72 w-72 rounded-full bg-[#dcebdd]/70 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 bottom-24 h-72 w-72 rounded-full bg-[#f0dfb8]/55 blur-3xl" />

        <motion.div
          initial={{
            opacity: 0,
            y: 16,
            scale: 0.9,
          }}
          animate={{
            opacity: 1,
            y: 0,
            scale: 1,
          }}
          className="relative z-10"
        >
          <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-[2rem] border border-white bg-white/80 text-[#39764d] shadow-[0_18px_50px_rgba(42,73,52,0.10)]">
            <User className="h-10 w-10" />
          </div>

          <h2 className="mt-5 font-display text-3xl font-bold text-[#293a30]">
            Login to your account
          </h2>

          <p className="mx-auto mt-3 max-w-xs text-sm leading-6 text-[#7b857d]">
            View your orders, saved addresses and profile details.
          </p>

          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="min-h-[50px] rounded-2xl bg-[#1f5b3a] px-7 font-semibold text-white"
            >
              Login
            </button>

            <button
              type="button"
              onClick={() => navigate("/signup")}
              className="min-h-[50px] rounded-2xl border border-[#dce4dc] bg-white px-7 font-semibold text-[#39764d]"
            >
              Sign Up
            </button>
          </div>
        </motion.div>

        <BottomNav />
      </div>
    );
  }

  /*
   * Frontend admin visibility.
   *
   * Only this account sees the Admin Panel button.
   * Backend authorization must still protect all admin APIs.
   */
  // The role is populated only after the Website API verifies the session.
  const isAllowedAdmin = user.isAdmin;

  const savePhone = async () => {
    const normalized = phoneDraft.replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(normalized)) {
      toast({ title: "Enter a valid 10-digit Indian mobile number", variant: "destructive" });
      return;
    }
    setSavingPhone(true);
    try {
      await updatePhone(normalized);
      setEditingPhone(false);
      toast({ title: "Mobile number updated successfully" });
    } catch (error) {
      toast({
        title: error instanceof Error ? error.message : "Unable to update mobile number",
        variant: "destructive",
      });
    } finally {
      setSavingPhone(false);
    }
  };

  const menuItems = [
    {
      icon: ShoppingBag,
      label: "My Orders",
      sub: `${orders.length} order${
        orders.length === 1 ? "" : "s"
      }`,
      path: "/orders",
    },

    {
      icon: Bell,
      label: "Notifications",
      sub: "Order, payment and delivery updates",
      path: "/notifications",
    },

    {
      icon: MapPin,
      label: "Saved Addresses",
      sub: "Manage delivery locations",
      path: "/addresses",
    },

    {
      icon: Phone,
      label: "Contact Us",
      sub: "+91 6300787801",
      path: "/contact",
    },

    {
      icon: FileText,
      label: "Terms & Conditions",
      sub: "How orders and services work",
      path: "/legal/terms",
    },
    {
      icon: Shield,
      label: "Privacy Policy",
      sub: "How account and order data is handled",
      path: "/legal/privacy",
    },
    {
      icon: RotateCcw,
      label: "Refund Policy",
      sub: "Refund eligibility and process",
      path: "/legal/refund-policy",
    },
    {
      icon: Ban,
      label: "Cancellation Policy",
      sub: "Order cancellation rules",
      path: "/legal/cancellation-policy",
    },

    ...(isAllowedAdmin
      ? [
          {
            icon: Shield,
            label: "Admin Panel",
            sub: "Manage store operations",
            path: "/ops-admin-7k9x",
          },
        ]
      : []),
  ];

  return (
    <div className="min-h-screen bg-[#f8f7f1] pb-28">
      {/* PROFILE HERO */}
      <section className="gradient-brand safe-top relative overflow-hidden rounded-b-[2rem] px-4 pb-7 pt-4">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#e5c66f]/15 blur-2xl" />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#e5c877] backdrop-blur-xl">
            <Sparkles className="h-3.5 w-3.5" />
            My Account
          </div>

          <div className="mt-5 flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-[1.7rem] border border-white/15 bg-white/12 font-display text-3xl font-bold text-[#f0d17b] shadow-lg backdrop-blur-xl">
              {String(user.name || "U")
                .charAt(0)
                .toUpperCase()}
            </div>

            <div className="min-w-0">
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-white/45">
                Welcome back
              </p>

              <h1 className="mt-1 truncate font-display text-2xl font-bold text-white">
                {user.name}
              </h1>

              <p className="mt-1 flex min-w-0 items-center gap-1.5 text-[10px] text-white/65">
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#e5c877]" />

                <span className="truncate">
                  {user.email}
                </span>
              </p>

              {user.phone && (
                <p className="mt-1 flex items-center gap-1.5 text-[10px] text-white/65">
                  <Phone className="h-3.5 w-3.5 text-[#e5c877]" />
                  {user.phone}
                </p>
              )}

              {isAllowedAdmin && (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#f0d17b]/25 bg-[#f0d17b]/10 px-2.5 py-1">
                  <Shield className="h-3 w-3 text-[#f0d17b]" />

                  <span className="text-[8px] font-bold uppercase tracking-wider text-[#f0d17b]">
                    Store Admin
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2">
            <div className="rounded-2xl border border-white/12 bg-white/10 p-3 backdrop-blur-xl">
              <p className="text-[9px] uppercase tracking-wider text-white/45">
                Orders
              </p>

              <p className="mt-1 font-display text-xl font-bold text-white">
                {orders.length}
              </p>
            </div>

            <div className="rounded-2xl border border-white/12 bg-white/10 p-3 backdrop-blur-xl">
              <p className="text-[9px] uppercase tracking-wider text-white/45">
                Account
              </p>

              <p className="mt-1 text-sm font-semibold text-[#f0d17b]">
                {isAllowedAdmin
                  ? "Administrator"
                  : "Active"}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-4 mt-4 rounded-[1.5rem] border border-white bg-white/90 p-4 shadow-[0_12px_35px_rgba(38,72,50,0.06)]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#293a30]">Mobile number</p>
            <p className="mt-1 text-[11px] text-[#7b857d]">
              {user.phone ? `+91 ${user.phone}` : "Add a mobile number to place orders"}
            </p>
          </div>
          {!editingPhone && (
            <button
              type="button"
              onClick={() => {
                setPhoneDraft(user.phone || "");
                setEditingPhone(true);
              }}
              className="rounded-xl border border-[#dfe5de] px-3 py-2 text-xs font-semibold text-[#39764d]"
            >
              {user.phone ? "Update" : "Add number"}
            </button>
          )}
        </div>
        {editingPhone && (
          <div className="mt-3">
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={10}
              value={phoneDraft}
              onChange={(event) => setPhoneDraft(event.target.value.replace(/\D/g, "").slice(0, 10))}
              placeholder="10-digit mobile number"
              className="min-h-[48px] w-full rounded-xl border border-[#dfe5de] bg-[#fbfcf9] px-3 text-sm outline-none focus:border-[#78a183]"
            />
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setEditingPhone(false)}
                disabled={savingPhone}
                className="min-h-[42px] flex-1 rounded-xl border border-[#dfe5de] text-xs font-semibold text-[#536159]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void savePhone()}
                disabled={savingPhone}
                className="min-h-[42px] flex-1 rounded-xl bg-[#1f5b3a] text-xs font-semibold text-white disabled:opacity-60"
              >
                {savingPhone ? "Saving..." : "Save number"}
              </button>
            </div>
          </div>
        )}
      </section>

      <section id="notification-preferences" className="mx-4 mt-4 rounded-[1.5rem] border border-white bg-white/90 p-4 shadow-[0_12px_35px_rgba(38,72,50,0.06)]">
        <div>
          <p className="text-sm font-bold text-[#293a30]">Android notifications</p>
          <p className="mt-1 text-xs leading-5 text-[#7b857d]">
            Receive important order-status updates on this device. You can turn notifications off anytime.
          </p>
        </div>
        {Capacitor.isNativePlatform() ? (
          <div className="mt-3">
            <label className="flex items-start gap-2 text-xs leading-5 text-[#536159]">
              <input
                type="checkbox"
                checked={marketingPushOptIn}
                onChange={(event) => void updateMarketingPushPreference(event.target.checked)}
                className="mt-1"
              />
              Also receive promotional offers and festival updates.
            </label>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void enableAndroidPush()}
                className="min-h-[42px] rounded-xl bg-[#1f5b3a] px-4 text-xs font-semibold text-white"
              >
                {androidPushEnabled ? "Refresh settings" : "Enable notifications"}
              </button>
              {androidPushEnabled && (
                <button
                  type="button"
                  onClick={() => void disableAndroidPush()}
                  className="min-h-[42px] rounded-xl border border-[#dfe5de] px-4 text-xs font-semibold text-[#536159]"
                >
                  Turn off
                </button>
              )}
            </div>
            {pushState && <p className="mt-2 text-xs text-[#39764d]">{pushState}</p>}
          </div>
        ) : (
          <p className="mt-2 text-xs text-[#7b857d]">Open the installed Android app to manage device notifications.</p>
        )}
      </section>

      <main className="px-4 pt-5">
        <div className="mb-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b57d26]">
            Account
          </p>

          <h2 className="mt-1 font-display text-2xl font-bold text-[#293a30]">
            Manage your account
          </h2>
        </div>

        <div className="space-y-3">
          {menuItems.map(
            (item, index) => {
              const Icon =
                item.icon;

              const isAdminItem =
                item.path ===
                "/ops-admin-7k9x";

              return (
                <motion.button
                  key={item.label}
                  initial={{
                    opacity: 0,
                    y: 12,
                  }}
                  animate={{
                    opacity: 1,
                    y: 0,
                  }}
                  transition={{
                    delay:
                      index * 0.06,
                  }}
                  whileTap={{
                    scale: 0.985,
                  }}
                  type="button"
                  onClick={() =>
                    navigate(
                      item.path
                    )
                  }
                  className={`flex w-full items-center gap-3 rounded-[1.5rem] border p-4 text-left shadow-[0_12px_35px_rgba(38,72,50,0.06)] ${
                    isAdminItem
                      ? "border-[#e8d7a4] bg-gradient-to-r from-[#fffaf0] to-[#f7f3e8]"
                      : "border-white bg-white/88"
                  }`}
                >
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                      isAdminItem
                        ? "bg-[#3b2617] text-[#f0d17b]"
                        : "bg-[#edf4ec] text-[#39764d]"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-[#31453a]">
                        {item.label}
                      </p>

                      {isAdminItem && (
                        <span className="rounded-full bg-[#3b2617] px-2 py-0.5 text-[7px] font-bold uppercase tracking-wider text-[#f0d17b]">
                          Private
                        </span>
                      )}
                    </div>

                    <p className="mt-1 truncate text-[10px] text-[#858f88]">
                      {item.sub}
                    </p>
                  </div>

                  <ChevronRight
                    className={`h-4 w-4 ${
                      isAdminItem
                        ? "text-[#b57d26]"
                        : "text-[#9ba39d]"
                    }`}
                  />
                </motion.button>
              );
            }
          )}
        </div>

        <section className="mt-7">
          <div className="mb-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b57d26]">More from Amma Home Foods</p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#293a30]">Other Information</h2>
          </div>
          <div className="overflow-hidden rounded-[1.5rem] border border-white bg-white/90 shadow-[0_12px_35px_rgba(38,72,50,0.06)]">
            <button type="button" onClick={async () => {
              const shareData = {
                title: "Amma Home Foods",
                text: "Discover authentic homemade pickles and traditional snacks from Amma Home Foods.",
                url: "https://www.ammahomepickles.in",
              };
              try {
                if (navigator.share) {
                  await navigator.share(shareData);
                } else if (navigator.clipboard?.writeText) {
                  await navigator.clipboard.writeText(shareData.url);
                  toast({ title: "Website link copied", description: "Share it with friends and family." });
                } else {
                  toast({ title: "Sharing is unavailable on this device", description: shareData.url });
                }
              } catch (error) {
                if (error instanceof Error && error.name !== "AbortError") {
                  toast({ title: "Unable to share right now", description: "Please try again." });
                }
              }
            }} className="flex min-h-[68px] w-full items-center gap-3 border-b border-[#edf0eb] px-4 text-left active:bg-[#f6f8f4]">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf4ec] text-[#39764d]"><Share2 className="h-5 w-5" /></span>
              <span className="flex-1"><span className="block text-sm font-semibold text-[#31453a]">Share the app</span><span className="mt-1 block text-[10px] text-[#858f88]">Share Amma Home Foods with others</span></span>
              <ChevronRight className="h-4 w-4 text-[#9ba39d]" />
            </button>
            <button type="button" onClick={() => window.open("https://www.ammahomepickles.in/#about", "_blank", "noopener,noreferrer")} className="flex min-h-[68px] w-full items-center gap-3 border-b border-[#edf0eb] px-4 text-left active:bg-[#f6f8f4]">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf4ec] text-[#39764d]"><Info className="h-5 w-5" /></span>
              <span className="flex-1"><span className="block text-sm font-semibold text-[#31453a]">About us</span><span className="mt-1 block text-[10px] text-[#858f88]">Our story and quality promise</span></span>
              <ChevronRight className="h-4 w-4 text-[#9ba39d]" />
            </button>
            <button type="button" onClick={() => window.open("https://seller.blinkit.com/", "_blank", "noopener,noreferrer")} className="flex min-h-[68px] w-full items-center gap-3 border-b border-[#edf0eb] px-4 text-left active:bg-[#f6f8f4]">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf4ec] text-[#39764d]"><Gift className="h-5 w-5" /></span>
              <span className="flex-1"><span className="block text-sm font-semibold text-[#31453a]">Sell on Blinkit</span><span className="mt-1 block text-[10px] text-[#858f88]">Visit the official seller portal</span></span>
              <ChevronRight className="h-4 w-4 text-[#9ba39d]" />
            </button>
            <button type="button" onClick={() => navigate("/legal/privacy")} className="flex min-h-[68px] w-full items-center gap-3 border-b border-[#edf0eb] px-4 text-left active:bg-[#f6f8f4]">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf4ec] text-[#39764d]"><LockKeyhole className="h-5 w-5" /></span>
              <span className="flex-1"><span className="block text-sm font-semibold text-[#31453a]">Account privacy</span><span className="mt-1 block text-[10px] text-[#858f88]">Privacy policy and data information</span></span>
              <ChevronRight className="h-4 w-4 text-[#9ba39d]" />
            </button>
            <button type="button" onClick={() => {
              const section = document.getElementById("notification-preferences");
              section?.scrollIntoView({ behavior: "smooth", block: "center" });
              if (!section) toast({ title: "Notification preferences", description: "Use your Android device settings to manage app notifications." });
            }} className="flex min-h-[68px] w-full items-center gap-3 border-b border-[#edf0eb] px-4 text-left active:bg-[#f6f8f4]">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf4ec] text-[#39764d]"><Bell className="h-5 w-5" /></span>
              <span className="flex-1"><span className="block text-sm font-semibold text-[#31453a]">Notification preferences</span><span className="mt-1 block text-[10px] text-[#858f88]">Manage order alerts and promotional updates</span></span>
              <ChevronRight className="h-4 w-4 text-[#9ba39d]" />
            </button>
            <button type="button" onClick={() => toast({ title: "Beta program", description: "The Amma Home Foods beta program is not currently available." })} className="flex min-h-[68px] w-full items-center gap-3 px-4 text-left active:bg-[#f6f8f4]">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf4ec] text-[#39764d]"><Sparkles className="h-5 w-5" /></span>
              <span className="flex-1"><span className="block text-sm font-semibold text-[#31453a]">Manage beta program</span><span className="mt-1 block text-[10px] text-[#858f88]">Beta access is not currently available</span></span>
              <ChevronRight className="h-4 w-4 text-[#9ba39d]" />
            </button>
          </div>
        </section>

        <button
          type="button"
          onClick={async () => {
            await logout();
            navigate("/login", { replace: true });
          }}
          className="mt-5 flex min-h-[58px] w-full items-center gap-3 rounded-[1.5rem] border border-[#eceeeb] bg-white/90 px-4 text-left text-sm font-semibold text-[#31453a] shadow-[0_12px_35px_rgba(38,72,50,0.06)] active:bg-[#f6f8f4]"
        >
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#fceeee] text-[#b64b4b]"><LogOut className="h-5 w-5" /></span>
          <span className="flex-1">Log out</span>
          <ChevronRight className="h-4 w-4 text-[#9ba39d]" />
        </button>

        <p className="mt-5 text-center text-[9px] text-[#98a099]">
          Amma Home Foods • Secure customer account
        </p>
      </main>

      <BottomNav />
    </div>
  );
}
