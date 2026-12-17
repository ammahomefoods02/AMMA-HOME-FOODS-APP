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
import { Capacitor } from "@capacitor/core";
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

const queryClient = new QueryClient();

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
        id: "marketing_updates",
        name: "Offers and Announcements",
        description: "Promotional offers and Amma Home Foods announcements",
        importance: 3,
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

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !user?.id) return;

    let active = true;
    let registrationListener: { remove: () => Promise<void> } | undefined;
    let errorListener: { remove: () => Promise<void> } | undefined;

    const registerForOrderUpdates = async () => {
      // Push consent is managed explicitly in Profile. Re-register only a
      // device that already opted in, so login never prompts unexpectedly.
      if (!localStorage.getItem("android_fcm_token")) return;
      const marketingOptIn = localStorage.getItem("android_fcm_marketing_opt_in") === "true";

      try {
        let permission = await PushNotifications.checkPermissions();
        if (permission.receive !== "granted") {
          permission = await PushNotifications.requestPermissions();
        }
        if (!active || permission.receive !== "granted") return;

        registrationListener = await PushNotifications.addListener("registration", async ({ value }) => {
          if (!active || !value) return;
          localStorage.setItem("android_fcm_token", value);
          try {
            await apiJson("/push/android/register", {
              method: "POST",
              body: JSON.stringify({
                token: value,
                order_updates_opt_in: true,
                marketing_opt_in: marketingOptIn,
              }),
            });
          } catch (error) {
            console.error("Order notification registration failed:", error);
          }
        });

        errorListener = await PushNotifications.addListener("registrationError", (error) => {
          console.error("Android push registration error:", error);
        });

        await PushNotifications.register();
      } catch (error) {
        console.error("Android push setup failed:", error);
      }
    };

    void registerForOrderUpdates();

    return () => {
      active = false;
      void registrationListener?.remove();
      void errorListener?.remove();
    };
  }, [user?.id]);

  useEffect(() => {
    let listener: { remove: () => void } | undefined;
    let pushActionListener: { remove: () => Promise<void> } | undefined;
    let pushReceivedListener: { remove: () => Promise<void> } | undefined;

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
      void PushNotifications.addListener("pushNotificationReceived", (notification) => {
        toast({
          title: notification.title || "Amma Home Foods update",
          description: notification.body || "Your order has a new update.",
        });
        // Keep the in-app notification inbox synchronized while the app is open.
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
          // Independent custom messages may not be linked to a website campaign.
          // Only accept safe same-app routes from the server.
          if (targetPath.startsWith("/") && !targetPath.startsWith("//")) {
            navigate(targetPath);
          } else {
            navigate("/home");
          }
        }
      }).then((sub) => {
        pushActionListener = sub;
      });
    }

    return () => {
      listener?.remove();
      void pushActionListener?.remove();
      void pushReceivedListener?.remove();
    };
  }, [location.pathname, navigate, toast]);

  return (
    <div className="min-h-[100dvh] w-full touch-pan-y">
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
                    <Route path="/search" element={<ProtectedRoute><Search /></ProtectedRoute>} />
                    <Route path="/menu" element={<ProtectedRoute><Menu /></ProtectedRoute>} />
                    <Route path="/contact" element={<ProtectedRoute><Contact /></ProtectedRoute>} />
                    <Route path="/privacy" element={<PrivacyPolicy />} />
                    <Route path="/terms" element={<Terms />} />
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
