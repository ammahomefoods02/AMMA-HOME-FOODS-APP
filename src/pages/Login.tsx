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
import { apiJson } from "@/lib/api";

const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

export default function Login() {
  const navigate = useNavigate();

  const { login, googleLogin, refreshSession, completeAdminSetup, verifyAdminTwoFactor, user, loading: authLoading } = useAuth();
  const { toast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleInitState, setGoogleInitState] = useState<"loading" | "ready" | "error">("loading");
  const [googleInitError, setGoogleInitError] = useState<string | null>(null);
  const [checkingAdminSession, setCheckingAdminSession] = useState(false);
  const [adminStep, setAdminStep] = useState<"none" | "setup" | "verify" | "recovery">("none");
  const [adminSetupToken, setAdminSetupToken] = useState("");
  const [adminChallengeToken, setAdminChallengeToken] = useState("");
  const [adminQrDataUri, setAdminQrDataUri] = useState("");
  const [adminTotpSecret, setAdminTotpSecret] = useState("");
  const [adminCode, setAdminCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);

  const completeGoogleLogin = async (idToken: string) => {
    try {
      setLoading(true);
      await googleLogin(idToken);
      toast({ title: "Google login successful" });
      navigate("/home", { replace: true });
    } catch (error: unknown) {
      console.error("Google backend login failed:", error);
      toast({
        title: "Google Login Failed",
        description: error instanceof Error ? error.message : "Unable to sign in with Google.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && user) {
      navigate(user.isAdmin ? "/admin" : "/home", { replace: true });
    }
  }, [authLoading, user, navigate]);

  useEffect(() => {
    const initializeGoogle = async () => {
      try {
        if (!GOOGLE_CLIENT_ID.trim()) {
          throw new Error("Google Sign-In is not configured. Please contact support or use email login.");
        }

        if (Capacitor.getPlatform() === "web") {
          await GoogleSignIn.initialize({
            clientId: GOOGLE_CLIENT_ID,
            redirectUrl: `${window.location.origin}/login`,
          });

          setGoogleInitState("ready");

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

          setGoogleInitState("ready");
        }
      } catch (error) {
        console.error(
          "Google Sign-In initialization failed:",
          error
        );

        setGoogleInitState("error");
        setGoogleInitError(error instanceof Error ? error.message : "Google Sign-In could not initialize.");
      }
    };

    initializeGoogle();
  }, []);

  const verifyWebsiteAdminSession = async () => {
    setCheckingAdminSession(true);
    try {
      const verified = await refreshSession();
      if (verified?.isAdmin) {
        toast({ title: "Website Admin session verified" });
        navigate("/admin", { replace: true });
      } else {
        toast({
          title: "Admin session not found",
          description: "Complete the Website Admin 2FA login first, then verify again.",
          variant: "destructive",
        });
      }
    } finally {
      setCheckingAdminSession(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);

    try {
      const result = await login(email, password);
      if (result.status === "authenticated") {
        toast({ title: "Welcome to Amma Home Foods!" });
        navigate("/home");
        return;
      }

      if (result.status === "admin_2fa_required") {
        setAdminChallengeToken(result.challengeToken);
        setAdminCode("");
        setAdminStep("verify");
        toast({ title: "Administrator password accepted", description: "Complete the required authenticator verification." });
        return;
      }

      setAdminSetupToken(result.setupToken);
      const setup = await apiJson<{ qr_data_uri?: string; secret?: string }>("/auth/admin/2fa/setup", {
        method: "POST",
        body: JSON.stringify({ setup_token: result.setupToken }),
      });
      if (!setup.qr_data_uri || !setup.secret) {
        throw new Error("The administrator 2FA setup could not be loaded. Please try again.");
      }
      setAdminQrDataUri(setup.qr_data_uri);
      setAdminTotpSecret(setup.secret);
      setAdminCode("");
      setAdminStep("setup");
      toast({ title: "Administrator 2FA setup required", description: "Set up the authenticator before opening the Admin dashboard." });
    } catch (error: unknown) {
      console.error("Password login failed:", error);
      toast({
        title: "Login Failed",
        description: error instanceof Error ? error.message : "Unable to sign in.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAdminCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || !adminCode.trim()) return;
    setLoading(true);
    try {
      if (adminStep === "setup") {
        const codes = await completeAdminSetup(adminSetupToken, adminCode.trim());
        setRecoveryCodes(codes);
        setAdminCode("");
        setAdminStep("recovery");
        toast({ title: "Authenticator enabled", description: "Save the recovery codes before continuing." });
      } else if (adminStep === "verify") {
        await verifyAdminTwoFactor(adminChallengeToken, adminCode.trim());
        toast({ title: "Administrator verification successful" });
        navigate("/admin", { replace: true });
      }
    } catch (error: unknown) {
      toast({
        title: "Administrator verification failed",
        description: error instanceof Error ? error.message : "Unable to verify the authenticator code.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const resetAdminChallenge = () => {
    setAdminStep("none");
    setAdminSetupToken("");
    setAdminChallengeToken("");
    setAdminQrDataUri("");
    setAdminTotpSecret("");
    setAdminCode("");
    setRecoveryCodes([]);
  };

  const handleGoogleLogin = async () => {
    if (googleInitState !== "ready") {
      toast({
        title: googleInitState === "loading" ? "Please wait" : "Google Sign-In unavailable",
        description: googleInitError || "Google Sign-In is still initializing. Please try again shortly.",
        variant: googleInitState === "error" ? "destructive" : "default",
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
            style={{ display: adminStep === "none" ? "block" : "none" }}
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
                disabled={loading || googleInitState === "loading"}
                className="flex min-h-[52px] w-full items-center justify-center rounded-2xl border border-[#dfe5de] bg-white text-sm font-semibold text-[#39483f] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {googleInitState === "loading"
                  ? "Preparing Google..."
                  : googleInitState === "error"
                    ? "Google Sign-In Unavailable"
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

              <div className="rounded-2xl border border-[#e8d7a4] bg-[#fffaf0] p-3 text-center">
                <p className="text-xs font-semibold text-[#6b5730]">
                  Store administrator?
                </p>
                <p className="mt-1 text-[10px] leading-5 text-[#82765f]">
                  Administrator access uses the existing Website Admin login and mandatory 2FA verification.
                </p>
                <button
                  type="button"
                  onClick={() => window.open("https://www.ammahomepickles.in/login", "_blank", "noopener,noreferrer")}
                  className="mt-2 text-xs font-bold text-[#39764d] underline underline-offset-2"
                >
                  Open Website Admin Login
                </button>
                <button
                  type="button"
                  onClick={() => void verifyWebsiteAdminSession()}
                  disabled={checkingAdminSession}
                  className="mt-3 block w-full text-xs font-semibold text-[#39764d] disabled:opacity-60"
                >
                  {checkingAdminSession ? "Checking session..." : "I completed 2FA — verify session"}
                </button>
              </div>

              <div className="flex items-center justify-center gap-2 pt-1 text-[9px] text-[#8a938c]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#39764d]" />
                Secure customer login
              </div>
            </div>
          </form>
          {adminStep !== "none" && (
            <div className="space-y-4 p-5 sm:p-6">
              {adminStep === "setup" && (
                <div className="space-y-4 text-center">
                  <h2 className="text-xl font-bold text-[#293a30]">Set up administrator 2FA</h2>
                  <p className="text-sm leading-6 text-[#68756c]">Scan this QR code with your authenticator app. If scanning is unavailable, enter the setup key manually.</p>
                  <img src={adminQrDataUri} alt="Administrator authenticator setup QR code" className="mx-auto h-52 w-52 rounded-2xl border border-[#e2e8df] bg-white p-3" />
                  <div className="rounded-xl bg-[#f4f7f2] p-3 text-left">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[#68756c]">Manual setup key</p>
                    <code className="mt-1 block break-all text-sm text-[#293a30]">{adminTotpSecret}</code>
                  </div>
                  <p className="text-xs text-[#68756c]">Enter the current six-digit code from your authenticator to enable 2FA.</p>
                </div>
              )}
              {adminStep === "verify" && (
                <div className="space-y-2 text-center">
                  <h2 className="text-xl font-bold text-[#293a30]">Verify administrator identity</h2>
                  <p className="text-sm leading-6 text-[#68756c]">Enter the current authenticator code or an unused recovery code. The Admin dashboard remains locked until verification succeeds.</p>
                </div>
              )}
              {adminStep === "setup" || adminStep === "verify" ? (
                <form onSubmit={handleAdminCodeSubmit} className="space-y-4">
                  <input
                    type="text"
                    inputMode="text"
                    autoComplete="one-time-code"
                    value={adminCode}
                    onChange={(event) => setAdminCode(event.target.value.replace(/[^a-zA-Z0-9]/g, "").slice(0, 16))}
                    placeholder={adminStep === "setup" ? "6-digit authenticator code" : "Authenticator or recovery code"}
                    maxLength={16}
                    required
                    className="min-h-[54px] w-full rounded-2xl border border-[#dfe5de] bg-[#fbfcf9] px-4 text-center text-lg font-semibold tracking-[0.16em] text-[#293a30] outline-none focus:border-[#78a183]"
                  />
                  <button type="submit" disabled={loading || !adminCode.trim()} className="min-h-[54px] w-full rounded-2xl bg-[#1f5b3a] font-semibold text-white disabled:opacity-60">
                    {loading ? "Verifying..." : adminStep === "setup" ? "Enable 2FA and continue" : "Verify and open Admin"}
                  </button>
                </form>
              ) : null}
              {adminStep === "recovery" && (
                <div className="space-y-4">
                  <h2 className="text-xl font-bold text-[#293a30]">Save your recovery codes</h2>
                  <p className="text-sm leading-6 text-[#68756c]">These codes are shown only once. Store them securely. Each code can be used once if your authenticator is unavailable.</p>
                  <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#f4f7f2] p-4">
                    {recoveryCodes.map((code) => <code key={code} className="rounded-lg bg-white px-2 py-2 text-center text-sm font-semibold text-[#293a30]">{code}</code>)}
                  </div>
                  <button type="button" onClick={() => navigate("/admin", { replace: true })} className="min-h-[54px] w-full rounded-2xl bg-[#1f5b3a] font-semibold text-white">
                    I saved my recovery codes — open Admin
                  </button>
                </div>
              )}
              {adminStep !== "recovery" && (
                <button type="button" onClick={resetAdminChallenge} disabled={loading} className="w-full py-2 text-xs font-semibold text-[#39764d] disabled:opacity-60">
                  Back to login
                </button>
              )}
            </div>
          )}
        </motion.section>
      </div>
    </div>
  );
}

