import logo from "@/assets/logo.jpg";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { GoogleSignIn } from "@capawesome/capacitor-google-sign-in";

import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";

const API = (
  import.meta.env.VITE_API_URL || "http://localhost:8000/api"
).replace(/\/$/, "");

const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

export default function Login() {
  const navigate = useNavigate();

  const { login, googleLogin } = useAuth();
  const { toast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);

  const completeGoogleLogin = async (idToken: string) => {
    try {
      setLoading(true);

      const res = await fetch(`${API}/auth/google`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          credential: idToken,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          data?.detail ||
            data?.message ||
            "Backend Google login failed."
        );
      }
      // Website Admin Google login may require the same 2FA
      // challenge used by normal Website Admin login.
      const token = data?.token || data?.access_token;

      if (data?.requires_2fa && data?.challenge_token) {
        const code = window.prompt(
          "Enter the 6-digit Admin Authenticator code:"
        );

        if (!code || !/^\d{6}$/.test(code.trim())) {
          throw new Error(
            "Admin 2FA verification is required."
          );
        }

        const verifyRes = await fetch(
          `${API}/auth/admin/2fa/verify`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              challenge_token: data.challenge_token,
              code: code.trim(),
            }),
          }
        );

        const verifyData =
          await verifyRes.json().catch(() => ({}));

        if (!verifyRes.ok || !verifyData?.token || !verifyData?.user) {
          throw new Error(
            verifyData?.detail ||
              verifyData?.message ||
              "Admin 2FA verification failed."
          );
        }

        const adminUser = verifyData.user;

        const loggedUser = {
          id: adminUser._id || adminUser.id,
          full_name:
            adminUser.name ||
            adminUser.full_name ||
            "",
          email: adminUser.email || "",
          phone: adminUser.phone || "",
          is_admin:
            adminUser.role === "admin" ||
            adminUser.is_admin === true,
          access_token: verifyData.token,
        };

        localStorage.setItem(
          "amma-user",
          JSON.stringify({
            id: loggedUser.id,
            name: loggedUser.full_name,
            email: loggedUser.email,
            phone: loggedUser.phone,
            isAdmin: loggedUser.is_admin,
          })
        );

        localStorage.setItem(
          "token",
          verifyData.token
        );

        googleLogin(loggedUser);

        toast({
          title: "Admin Google login successful",
        });

        navigate("/admin", {
          replace: true,
        });

        return;
      }

      if (!token || !data?.user) {
        throw new Error(
          "Invalid response received from the server."
        );
      }

      const rawUser = data.user;

      const loggedUser = {
        id: rawUser._id || rawUser.id,
        full_name:
          rawUser.name ||
          rawUser.full_name ||
          "",
        email: rawUser.email || "",
        phone: rawUser.phone || "",
        is_admin:
          rawUser.role === "admin" ||
          rawUser.is_admin === true,
        access_token: token,
      };

if (!loggedUser.id || !loggedUser.email) {
  console.error(
    "Google login returned incomplete user:",
    rawUser
  );
  throw new Error(
    "Google account information is incomplete."
  );
}

localStorage.setItem(
  "amma-user",
  JSON.stringify({
    id: loggedUser.id,
    name: loggedUser.full_name,
    email: loggedUser.email,
    phone: loggedUser.phone,
    isAdmin: loggedUser.is_admin,
  })
);

localStorage.setItem("token", token);

      googleLogin(loggedUser);

      toast({
        title: "Google login successful",
      });

      navigate("/home", {
        replace: true,
      });
    } catch (error: unknown) {
  console.error(
    "Google backend login failed:",
    error
  );

  toast({
    title: "Google Login Failed",
    description:
      error instanceof Error
        ? error.message
        : "Unable to sign in with Google.",
    variant: "destructive",
  });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initializeGoogle = async () => {
      try {
        if (!GOOGLE_CLIENT_ID) {
          console.error(
            "VITE_GOOGLE_CLIENT_ID is missing"
          );
          return;
        }

        if (Capacitor.getPlatform() === "web") {
          await GoogleSignIn.initialize({
            clientId: GOOGLE_CLIENT_ID,
            redirectUrl: `${window.location.origin}/login`,
          });

          setGoogleReady(true);

          const hasGoogleCallback =
  window.location.hash.includes("state=") ||
  window.location.hash.includes("code=") ||
  window.location.search.includes("code=") ||
  window.location.search.includes("error=");

if (hasGoogleCallback) {
  const result =
    await GoogleSignIn.handleRedirectCallback();

  if (result?.idToken) {
    await completeGoogleLogin(
      result.idToken
    );
  }
}
        } else {
          await GoogleSignIn.initialize({
            clientId: GOOGLE_CLIENT_ID,
          });

          setGoogleReady(true);
        }
      } catch (error) {
        console.error(
          "Google Sign-In initialization failed:",
          error
        );

        setGoogleReady(false);
      }
    };

    initializeGoogle();
  }, []);

  const handleLogin = async (
    e: React.FormEvent
  ) => {
    e.preventDefault();

    if (loading) {
      return;
    }

    setLoading(true);

    try {
      const success = await login(
        email,
        password
      );

      if (success) {
        toast({
          title: "Welcome to Amma Home Foods!",
        });

        navigate("/home");
      } else {
        toast({
          title: "Invalid credentials",
          description:
            "Check your email and password",
          variant: "destructive",
        });
      }
    } catch (error: unknown) {
  console.error(
    "Password login failed:",
    error
  );

  toast({
    title: "Login Failed",
    description:
      error instanceof Error
        ? error.message
        : "Unable to sign in.",
    variant: "destructive",
  });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (!googleReady) {
      toast({
        title: "Please wait",
        description:
          "Google Sign-In is still initializing.",
      });

      return;
    }

    if (loading) {
      return;
    }

    try {
      if (Capacitor.getPlatform() === "web") {
        await GoogleSignIn.signIn();
        return;
      }

      setLoading(true);

      const result =
        await GoogleSignIn.signIn();

      if (!result?.idToken) {
        throw new Error(
          "Google did not return an ID token."
        );
      }

      await completeGoogleLogin(
        result.idToken
      );
    } catch (error: unknown) {
  console.error(
    "Google Sign-In failed:",
    error
  );

  if (
    Capacitor.getPlatform() !== "web"
  ) {
    toast({
      title: "Google Login Failed",
      description:
        error instanceof Error
          ? error.message
          : "Google Sign-In was cancelled or failed.",
      variant: "destructive",
    });
  }
    } finally {
      if (
        Capacitor.getPlatform() !== "web"
      ) {
        setLoading(false);
      }
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f8f7f1] px-4 pb-10 pt-5 safe-top">
      <div className="pointer-events-none absolute -left-24 top-28 h-72 w-72 rounded-full bg-[#dcebdd]/70 blur-3xl" />

      <div className="pointer-events-none absolute -right-24 bottom-20 h-72 w-72 rounded-full bg-[#f0dfb8]/55 blur-3xl" />

      <div className="relative z-10 mx-auto w-full max-w-md">
        <motion.button
          whileTap={{ scale: 0.88 }}
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white bg-white/80 text-[#45574d] shadow-sm backdrop-blur-xl"
        >
          <ArrowLeft className="h-5 w-5" />
        </motion.button>

        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-5 overflow-hidden rounded-[2.2rem] border border-white bg-white/78 shadow-[0_28px_80px_rgba(42,73,52,0.12)] backdrop-blur-2xl"
        >
          <div className="gradient-brand relative overflow-hidden px-6 pb-7 pt-7 text-center">
            <div className="pointer-events-none absolute -right-10 -top-8 h-32 w-32 rounded-full bg-[#e5c66f]/15 blur-2xl" />

            <motion.img
              animate={{ y: [0, -4, 0] }}
              transition={{
                duration: 3.2,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              src={logo}
              alt="Amma Home Foods"
              className="mx-auto h-20 w-20 rounded-[1.5rem] border border-white/15 object-cover shadow-xl"
            />

            <div className="mx-auto mt-4 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#e6c977] backdrop-blur-xl">
              <Sparkles className="h-3.5 w-3.5" />
              Welcome Back
            </div>

            <h1 className="mt-3 font-display text-3xl font-bold text-white">
              Amma Home Foods
            </h1>

            <p className="mt-1 text-xs text-white/60">
              Sign in to continue your homemade food journey.
            </p>
          </div>

          <form
            onSubmit={handleLogin}
            className="p-5 sm:p-6"
          >
            <div className="space-y-4">
              <div>
                <label className="text-[11px] font-semibold text-[#536159]">
                  Email
                </label>

                <div className="mt-1.5 flex items-center gap-3 rounded-2xl border border-[#dfe5de] bg-[#fbfcf9] px-4 focus-within:border-[#78a183] focus-within:ring-4 focus-within:ring-[#78a183]/10">
                  <Mail className="h-4 w-4 text-[#39764d]" />

                  <input
                    type="email"
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) =>
                      setEmail(e.target.value)
                    }
                    required
                    className="min-h-[54px] w-full bg-transparent text-sm text-[#293a30] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#536159]">
                  Password
                </label>

                <div className="mt-1.5 flex items-center gap-3 rounded-2xl border border-[#dfe5de] bg-[#fbfcf9] px-4 focus-within:border-[#78a183] focus-within:ring-4 focus-within:ring-[#78a183]/10">
                  <LockKeyhole className="h-4 w-4 text-[#39764d]" />

                  <input
                    type={
                      showPw
                        ? "text"
                        : "password"
                    }
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) =>
                      setPassword(e.target.value)
                    }
                    required
                    className="min-h-[54px] w-full bg-transparent text-sm text-[#293a30] outline-none"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowPw(
                        (value) => !value
                      )
                    }
                    className="text-[#758078]"
                  >
                    {showPw ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="text-right">
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-[#39764d]"
                >
                  Forgot Password?
                </Link>
              </div>

              <motion.button
                whileTap={{ scale: 0.97 }}
                type="submit"
                disabled={loading}
                className="flex min-h-[54px] w-full items-center justify-center rounded-2xl bg-[#1f5b3a] font-semibold text-white shadow-[0_14px_30px_rgba(31,91,58,0.22)] disabled:opacity-60"
              >
                {loading
                  ? "Signing in..."
                  : "Login"}
              </motion.button>

              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-[#e3e7e2]" />

                <span className="text-[9px] font-semibold uppercase tracking-wider text-[#8a938c]">
                  Or
                </span>

                <div className="h-px flex-1 bg-[#e3e7e2]" />
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={
                  loading || !googleReady
                }
                className="flex min-h-[52px] w-full items-center justify-center rounded-2xl border border-[#dfe5de] bg-white text-sm font-semibold text-[#39483f] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {!googleReady
                  ? "Loading Google..."
                  : "Continue with Google"}
              </button>

              <p className="text-center text-xs text-[#7e8881]">
                Don&apos;t have an account?{" "}
                <Link
                  to="/signup"
                  className="font-bold text-[#39764d]"
                >
                  Sign Up
                </Link>
              </p>

              <div className="flex items-center justify-center gap-2 pt-1 text-[9px] text-[#8a938c]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#39764d]" />
                Secure customer login
              </div>
            </div>
          </form>
        </motion.section>
      </div>
    </div>
  );
}

