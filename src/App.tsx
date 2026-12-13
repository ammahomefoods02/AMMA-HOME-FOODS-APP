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
import { useSwipeable } from "react-swipeable";
import { App as CapacitorApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import {
  ANDROID_ORDER_PUSH_OPT_IN_KEY,
  startAndroidPushRegistration,
} from "@/lib/androidPush";

import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CartProvider } from "@/context/CartContext";
import { AuthProvider, useAuth } from "@/context/AuthContext";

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

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !user?.id) return;

    let active = true;
    let stopRegistration: (() => void) | undefined;

    const startIfConsented = async () => {
      stopRegistration?.();
      stopRegistration = undefined;
      if (localStorage.getItem(ANDROID_ORDER_PUSH_OPT_IN_KEY) !== "true") return;
      try {
        const stop = await startAndroidPushRegistration();
        if (!active) {
          stop();
          return;
        }
        stopRegistration = stop;
      } catch (error) {
        console.error("Android push registration setup failed:", error);
      }
    };

    const handleConsentChange = () => void startIfConsented();
    window.addEventListener("ahf:android-order-push-consent", handleConsentChange);
    void startIfConsented();

    return () => {
      active = false;
      window.removeEventListener("ahf:android-order-push-consent", handleConsentChange);
      stopRegistration?.();
    };
  }, [user?.id]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let active = true;
    let listener: { remove: () => Promise<void> } | undefined;

    void PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
      const type = String(notification.data?.type || "");
      if (type === "order_status") navigate("/orders");
      else if (type === "marketing_campaign") navigate("/home");
    }).then((registeredListener) => {
      if (active) listener = registeredListener;
      else void registeredListener.remove();
    });

    return () => {
      active = false;
      void listener?.remove();
    };
  }, [navigate]);

  useEffect(() => {
    let listener: { remove: () => void } | undefined;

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

    return () => {
      listener?.remove();
    };
  }, [location.pathname, navigate]);

  const handlers = useSwipeable({
    onSwipedRight: (e) => {
      const startX = e.initial[0];
      const noBackPages = ["/", "/home", "/login"];

      if (
        startX < 35 &&
        e.deltaX > 100 &&
        !noBackPages.includes(location.pathname)
      ) {
        navigate(-1);
      }
    },
    trackTouch: true,
    trackMouse: false,
  });

  return (
    <div {...handlers} className="min-h-screen">
      {children}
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

            <div className="max-w-md mx-auto min-h-screen bg-background relative overflow-hidden shadow-2xl">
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
                    <Route path="/search" element={<ProtectedRoute><Search /></ProtectedRoute>} />
                    <Route path="/menu" element={<ProtectedRoute><Menu /></ProtectedRoute>} />
                    <Route path="/contact" element={<ProtectedRoute><Contact /></ProtectedRoute>} />
                    <Route path="/privacy" element={<PrivacyPolicy />} />
                    <Route path="/terms" element={<Terms />} />
                    <Route path="/addresses" element={<ProtectedRoute><SavedAddresses /></ProtectedRoute>} />
                    <Route
  path="/track"
  element={
    <ProtectedRoute>
      <TrackOrder />
    </ProtectedRoute>
  }
/>

<Route
  path="/admin"
  element={
    <ProtectedRoute>
      <Admin />
    </ProtectedRoute>
  }
/>

<Route
  path="/ops-admin-7k9x"
  element={
    <ProtectedRoute>
      <Admin />
    </ProtectedRoute>
  }
/>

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

