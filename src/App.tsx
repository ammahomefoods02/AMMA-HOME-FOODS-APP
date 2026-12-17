import { useCallback, useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { App as CapacitorApp } from "@capacitor/app";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";

import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CartProvider } from "@/context/CartContext";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { apiJson } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

import FloatingCartBar from "@/components/FloatingCartBar";
import SplashScreen from "./pages/SplashScreen";
import Home from "./pages/Home";
import CategoryPage from "./pages/CategoryPage";
import ProductDetail from "./pages/ProductDetail";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import VerifySignup from "./pages/VerifySignup";
import Profile from "./pages/Profile";
import Orders from "./pages/Orders";
import Notifications from "./pages/Notifications";
import CampaignLanding from "./pages/CampaignLanding";
import PushMessageLanding from "./pages/PushMessageLanding";
import Search from "./pages/Search";
import Menu from "./pages/Menu";
import Contact from "./pages/Contact";
import NotFound from "./pages/NotFound";
import ForgotPassword from "./pages/ForgotPassword";
import SavedAddresses from "./pages/SavedAddresses";
import TrackOrder from "./pages/TrackOrder";
import Admin from "./pages/Admin";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import Terms from "./pages/Terms";
import About from "./pages/About";
import PolicyDocument from "./pages/PolicyDocument";

const queryClient = new QueryClient();
type NotificationBridgePlugin = {
  openNotificationSettings(): Promise<void>;
  openAppSettings(): Promise<void>;
  showNotification(options: { title: string; body: string; channelId: string; route: string }): Promise<void>;
};
const NotificationBridge = registerPlugin<NotificationBridgePlugin>("NotificationBridge");
let androidRegistrationListeners: Array<{ remove: () => Promise<void> }> = [];


function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Loading your secure session...
      </div>
    );
  }

  return user ? <>{children}</> : <Navigate to="/login" replace />;
}

function AppSwipeWrapper({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const [showPushPrompt, setShowPushPrompt] = useState(false);
  const [pushPermission, setPushPermission] = useState<"prompt" | "denied" | "granted">("prompt");
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMessage, setPushMessage] = useState("");

  useEffect(() => {
    // Create channels whose IDs match the FCM AndroidConfig channel_id values.
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") return;
    void Promise.all([
      PushNotifications.createChannel({
        id: "order_updates",
        name: "Order Updates",
        description: "Order placement, payment and delivery tracking updates",
        importance: 4,
        visibility: 0,
        vibration: true,
        lights: true,
        lightColor: "#39764d",
      }),
      PushNotifications.createChannel({
        id: "marketing_updates_v2",
        name: "Offers and Announcements",
        description: "Promotional offers and Amma Home Foods announcements",
        importance: 4,
        visibility: 0,
        vibration: true,
      }),
    ]).catch((error) => {
      console.warn("Unable to create Android notification channels:", error);
    });
  }, []);

  useEffect(() => {
    // Reopen Checkout if a saved Razorpay order needs recovery after restart.
    if (!user?.id || location.pathname === "/checkout") return;
    if (localStorage.getItem("ahf_pending_razorpay_order")) {
      navigate("/checkout", { replace: true });
    }
  }, [user?.id, location.pathname, navigate]);

  useEffect(() => {
    // Each screen starts at its own top instead of inheriting the prior page's scroll.
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const registerAndroidDevice = useCallback(async () => {
    await Promise.all(androidRegistrationListeners.map((listener) => listener.remove().catch(() => undefined)));
    androidRegistrationListeners = [];
    const permission = await PushNotifications.checkPermissions();
    if (permission.receive !== "granted") {
      throw new Error("Notification permission is not enabled.");
    }

    const tokenListener = await PushNotifications.addListener("registration", async ({ value }) => {
      if (!value) return;
      localStorage.setItem("android_fcm_token", value);
      try {
        await apiJson("/push/android/register", {
          method: "POST",
          body: JSON.stringify({
            token: value,
            order_updates_opt_in: true,
            marketing_opt_in: localStorage.getItem("android_fcm_marketing_opt_in") === "true",
          }),
        });
        setPushMessage("This device is registered for order notifications.");
      } catch (error) {
        console.error("Android push token registration failed:", error);
        setPushMessage("Permission is enabled, but device registration failed. Please retry.");
      }
    });
    const errorListener = await PushNotifications.addListener("registrationError", (error) => {
      console.error("Android push registration error:", error);
      setPushMessage("Android could not register this device for notifications.");
    });
    await PushNotifications.register();
    // Listeners remain active for this app session; they are removed on unmount.
    androidRegistrationListeners = [tokenListener, errorListener];
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android" || !user?.id) return;
    let active = true;
    const checkPermission = async () => {
      try {
        const result = await PushNotifications.checkPermissions();
        if (!active) return;
        const granted = result.receive === "granted";
        setPushPermission(granted ? "granted" : result.receive === "denied" ? "denied" : "prompt");
        if (granted) {
          setShowPushPrompt(false);
          await registerAndroidDevice();
        } else {
          const dismissed = sessionStorage.getItem(`ahf:push-prompt-dismissed:${user.id}`) === "1";
          setShowPushPrompt(!dismissed);
        }
      } catch (error) {
        console.warn("Unable to check Android notification permission:", error);
      }
    };
    void checkPermission();
    const stateListener = CapacitorApp.addListener("appStateChange", ({ isActive }) => {
      if (isActive) void checkPermission();
    });
    return () => {
      active = false;
      void stateListener.then((handle) => handle.remove());
      void Promise.all(androidRegistrationListeners.map((listener) => listener.remove().catch(() => undefined)));
      androidRegistrationListeners = [];
    };
  }, [user?.id, registerAndroidDevice]);

  const requestAndroidPush = async () => {
    setPushBusy(true);
    setPushMessage("");
    try {
      let permission = await PushNotifications.checkPermissions();
      if (permission.receive === "prompt" || permission.receive === "prompt-with-rationale") {
        permission = await PushNotifications.requestPermissions();
      }
      if (permission.receive === "granted") {
        setPushPermission("granted");
        setShowPushPrompt(false);
        sessionStorage.removeItem(`ahf:push-prompt-dismissed:${user?.id || ""}`);
        await registerAndroidDevice();
      } else {
        setPushPermission("denied");
        setPushMessage("Notifications are blocked by Android. Open App notification settings and allow them there.");
        await NotificationBridge.openNotificationSettings();
      }
    } catch (error) {
      setPushMessage(error instanceof Error ? error.message : "Unable to enable notifications.");
    } finally {
      setPushBusy(false);
    }
  };

  const dismissPushPrompt = () => {
    if (user?.id) sessionStorage.setItem(`ahf:push-prompt-dismissed:${user.id}`, "1");
    setShowPushPrompt(false);
  };

  useEffect(() => {
    let listener: { remove: () => void } | undefined;
    let pushActionListener: { remove: () => Promise<void> } | undefined;
    let pushReceivedListener: { remove: () => Promise<void> } | undefined;
    let appUrlListener: { remove: () => Promise<void> } | undefined;

    CapacitorApp.addListener("backButton", () => {
      const noBackPages = ["/", "/home", "/login"];

      if (noBackPages.includes(location.pathname)) {
        CapacitorApp.exitApp();
      } else {
        navigate(-1);
      }
    }).then((sub) => {
      listener = sub;
    });

    if (Capacitor.isNativePlatform()) {
      void CapacitorApp.addListener("appUrlOpen", ({ url }) => {
        try {
          const opened = new URL(url);
          if (opened.protocol !== "ammahomefoods:" || opened.hostname !== "open") return;
          const route = opened.pathname || "/home";
          if (route.startsWith("/") && !route.startsWith("//")) navigate(route + opened.search);
        } catch (error) {
          console.warn("Unable to handle notification deep link:", error);
        }
      }).then((sub) => {
        // appUrlOpen listener is removed with the other native listeners.
        appUrlListener = sub;
      });
    }

    if (Capacitor.isNativePlatform()) {
      void PushNotifications.addListener("pushNotificationReceived", (notification) => {
        const data = notification.data || {};
        const type = String(data.type || "");
        const campaignId = String(data.campaign_id || "").trim();
        const targetPath = String(data.target_path || "").trim();
        const customMessageParams = new URLSearchParams({
          title: notification.title || "Amma Home Foods update",
          body: notification.body || "Explore the latest update from Amma Home Foods.",
          image: String(data.image_url || ""),
          cta: String(data.cta_text || "Shop Amma Home Foods"),
          url: String(data.url || "/home"),
        });
        const route = campaignId
          ? `/campaign/${encodeURIComponent(campaignId)}`
          : type === "order_status" ? "/notifications"
          : type === "custom_marketing" ? `/message?${customMessageParams.toString()}`
          : targetPath.startsWith("/") && !targetPath.startsWith("//") ? targetPath : "/home";
        const channelId = type === "order_status" ? "order_updates" : "marketing_updates_v2";
        toast({
          title: notification.title || "Amma Home Foods update",
          description: notification.body || "You have a new update.",
        });
        if (Capacitor.getPlatform() === "android") {
          void NotificationBridge.showNotification({
            title: notification.title || "Amma Home Foods update",
            body: notification.body || "You have a new update.",
            channelId,
            route,
          }).catch((error) => console.warn("Foreground tray notification failed:", error));
        }
        window.dispatchEvent(new Event("ahf:notifications-updated"));
      }).then((sub) => {
        pushReceivedListener = sub;
      });

      void PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
        const data = notification.data || {};
        const type = String(data.type || "");
        const campaignId = String(data.campaign_id || "").trim();
        const targetPath = String(data.target_path || "").trim();

        if (type === "order_status") {
          navigate("/notifications");
          return;
        }

        if (type === "marketing_campaign" || type === "custom_marketing") {
          if (campaignId) {
            navigate(`/campaign/${encodeURIComponent(campaignId)}`);
            return;
          }
          if (type === "custom_marketing") {
            const params = new URLSearchParams({
              title: notification.title || "Amma Home Foods update",
              body: notification.body || "Explore the latest update from Amma Home Foods.",
              image: String(data.image_url || ""),
              cta: String(data.cta_text || "Shop Amma Home Foods"),
              url: String(data.url || "/home"),
            });
            navigate(`/message?${params.toString()}`);
            return;
          }
          if (targetPath.startsWith("/") && !targetPath.startsWith("//")) navigate(targetPath);
          else navigate("/home");
        }
      }).then((sub) => {
        pushActionListener = sub;
      });
    }

    return () => {
      listener?.remove();
      void pushActionListener?.remove();
      void pushReceivedListener?.remove();
      void appUrlListener?.remove();
    };
  }, [location.pathname, navigate, toast]);

  return (
    <div className="min-h-[100dvh] w-full touch-pan-y">
      {showPushPrompt && Capacitor.isNativePlatform() && user?.id && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-4 sm:items-center">
          <section role="dialog" aria-modal="true" aria-labelledby="ahf-push-title" className="w-full max-w-md rounded-[1.8rem] bg-white p-6 shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#edf4ec] text-[#39764d]">
              <span className="text-2xl">🔔</span>
            </div>
            <h2 id="ahf-push-title" className="mt-4 text-center font-display text-xl font-bold text-[#293a30]">Enable Amma Home Foods notifications</h2>
            <p className="mt-2 text-center text-sm leading-6 text-[#657268]">
              Get order, payment, delivery and (if you opt in) festival offer updates in your Android notification panel.
            </p>
            {pushPermission === "denied" && (
              <p className="mt-3 rounded-xl bg-[#fbf5e7] p-3 text-xs leading-5 text-[#795c2b]">
                Android has blocked the permission request. Use App notification settings to enable notifications. You can continue using the app without them.
              </p>
            )}
            {pushMessage && <p className="mt-3 text-center text-xs text-[#39764d]">{pushMessage}</p>}
            <button type="button" disabled={pushBusy} onClick={() => void requestAndroidPush()} className="mt-5 min-h-12 w-full rounded-xl bg-[#1f5b3a] px-4 text-sm font-semibold text-white disabled:opacity-60">
              {pushBusy ? "Checking permission…" : pushPermission === "denied" ? "Open notification settings" : "Allow notifications"}
            </button>
            <button type="button" onClick={dismissPushPrompt} className="mt-2 min-h-11 w-full rounded-xl border border-[#dfe5de] px-4 text-sm font-semibold text-[#536159]">
              Not now
            </button>
          </section>
        </div>
      )}
      {/* Do not transform the route wrapper: transformed ancestors break
          position:fixed navigation in Android WebView and can trap scrolling. */}
      <div key={location.pathname} className="min-h-[100dvh] w-full">
        {children}
      </div>
    </div>
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const handleSplashFinish = useCallback(() => setShowSplash(false), []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <CartProvider>
          <TooltipProvider>
            <Toaster />

            <div className="relative mx-auto min-h-[100dvh] w-full max-w-md overflow-x-clip bg-background shadow-2xl">
              {showSplash && <SplashScreen onFinish={handleSplashFinish} />}

              <BrowserRouter>
                <AppSwipeWrapper>
                  <Routes>
                    <Route path="/" element={<Login />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/signup" element={<Signup />} />
                    <Route path="/verify-signup" element={<VerifySignup />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />

                    <Route path="/home" element={<ProtectedRoute><Home /></ProtectedRoute>} />
                    <Route path="/pickles" element={<ProtectedRoute><CategoryPage /></ProtectedRoute>} />
                    <Route path="/pindi-vantalu" element={<ProtectedRoute><CategoryPage /></ProtectedRoute>} />
                    <Route path="/product/:id" element={<ProtectedRoute><ProductDetail /></ProtectedRoute>} />
                    <Route path="/cart" element={<ProtectedRoute><Cart /></ProtectedRoute>} />
                    <Route path="/checkout" element={<ProtectedRoute><Checkout /></ProtectedRoute>} />
                    <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
                    <Route path="/orders" element={<ProtectedRoute><Orders /></ProtectedRoute>} />
                    <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
                    <Route path="/campaign/:campaignId" element={<ProtectedRoute><CampaignLanding /></ProtectedRoute>} />
                    <Route path="/message" element={<ProtectedRoute><PushMessageLanding /></ProtectedRoute>} />
                    <Route path="/search" element={<ProtectedRoute><Search /></ProtectedRoute>} />
                    <Route path="/menu" element={<ProtectedRoute><Menu /></ProtectedRoute>} />
                    <Route path="/contact" element={<ProtectedRoute><Contact /></ProtectedRoute>} />
                    <Route path="/privacy" element={<PrivacyPolicy />} />
                    <Route path="/terms" element={<Terms />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/refund-policy" element={<PolicyDocument policy="refund" />} />
                    <Route path="/shipping-policy" element={<PolicyDocument policy="shipping" />} />
                    <Route path="/addresses" element={<ProtectedRoute><SavedAddresses /></ProtectedRoute>} />
                    <Route path="/track" element={<ProtectedRoute><TrackOrder /></ProtectedRoute>} />
                    <Route path="/admin" element={<ProtectedRoute><Admin /></ProtectedRoute>} />
                    <Route path="/ops-admin-7k9x" element={<ProtectedRoute><Admin /></ProtectedRoute>} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>

                  <FloatingCartBar />
                </AppSwipeWrapper>
              </BrowserRouter>
            </div>
          </TooltipProvider>
        </CartProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
