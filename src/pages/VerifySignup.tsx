import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Capacitor } from "@capacitor/core";
import {
  ArrowLeft,
  CheckCircle2,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { useToast } from "@/hooks/use-toast";
import { apiJson } from "@/lib/api";

interface SignupVerifyResponse {
  user?: Record<string, unknown>;
  csrf_token?: string;
  access_token?: string;
}

export default function VerifySignup() {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  const signupDetails = location.state || {};
  const email = signupDetails.email || "";

  useEffect(() => {
    if (!signupDetails.name || !signupDetails.phone || !signupDetails.password || !email) {
      navigate("/signup", { replace: true });
    }
  }, [email, navigate, signupDetails.name, signupDetails.phone, signupDetails.password]);

  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(60);
  const [seconds, setSeconds] = useState(600);

  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  const otp = otpDigits.join("");

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSeconds((prev) => Math.max(0, prev - 1));
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  const formatTime = () => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;

    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const handleResend = async () => {
    if (resending || resendCooldown > 0) return;
    if (!signupDetails.name || !signupDetails.phone || !signupDetails.password || !email) {
      toast({ title: "Signup details expired. Please start again.", variant: "destructive" });
      navigate("/signup", { replace: true });
      return;
    }

    try {
      setResending(true);
      await apiJson("/auth/signup/resend-otp", {
        method: "POST",
        body: JSON.stringify({
          name: signupDetails.name,
          email,
          phone: signupDetails.phone,
          password: signupDetails.password,
          marketing_opt_in: false,
        }),
      });
      setOtpDigits(["", "", "", "", "", ""]);
      setSeconds(600);
      setResendCooldown(60);
      otpRefs.current[0]?.focus();
      toast({ title: "A new verification code has been sent." });
    } catch (error) {
      toast({
        title: error instanceof Error ? error.message : "Unable to resend OTP",
        variant: "destructive",
      });
    } finally {
      setResending(false);
    }
  };

  const setDigit = (index: number, value: string) => {
    const digit = value.replace(/\D/g, "").slice(-1);

    const next = [...otpDigits];
    next[index] = digit;
    setOtpDigits(next);

    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleVerify = async () => {
    if (seconds <= 0) {
      toast({
        title: "OTP expired. Request a new code to continue.",
        variant: "destructive",
      });
      return;
    }

    if (otp.length !== 6) {
      toast({
        title: "Enter valid OTP",
        variant: "destructive",
      });

      return;
    }

    try {
      setLoading(true);

      if (!signupDetails.name || !signupDetails.phone || !signupDetails.password || !email) {
        throw new Error("Signup details expired. Please start registration again.");
      }

      const verifyData = await apiJson<SignupVerifyResponse>("/auth/signup/verify-otp", {
        method: "POST",
        body: JSON.stringify({
          name: signupDetails.name,
          email,
          phone: signupDetails.phone,
          password: signupDetails.password,
          otp,
        }),
      });

      const hasSession = Capacitor.isNativePlatform()
        ? Boolean(verifyData.access_token)
        : Boolean(verifyData.csrf_token);
      if (!verifyData.user || !hasSession) {
        throw new Error("Account verification did not create a secure session. Please try again.");
      }

      const verifiedUser = verifyData.user;
      const normalizedUser = {
        id: String(verifiedUser.id || verifiedUser._id || ""),
        name: String(verifiedUser.full_name || verifiedUser.name || ""),
        email: String(verifiedUser.email || email),
        phone: String(verifiedUser.phone || ""),
        isAdmin: verifiedUser.is_admin === true || verifiedUser.role === "admin",
      };

      if (!normalizedUser.id || normalizedUser.isAdmin) {
        throw new Error("This account must use the Website Admin login.");
      }

      localStorage.setItem("amma-user", JSON.stringify(normalizedUser));
      localStorage.setItem("user", JSON.stringify(normalizedUser));
      // Native access tokens are stored by apiFetch in Android Keystore.
      // Browser sessions continue to use the website's HttpOnly cookie.
      localStorage.removeItem("token");

      toast({
        title: "Account verified successfully",
      });

      window.location.replace("/home");
    } catch (err) {
      toast({
        title:
          err instanceof Error
            ? err.message
            : "OTP verification failed",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f8f7f1] px-4 pb-10 pt-5 safe-top">
      <div className="pointer-events-none absolute -left-24 top-24 h-72 w-72 rounded-full bg-[#dcebdd]/70 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-20 h-72 w-72 rounded-full bg-[#f0dfb8]/55 blur-3xl" />

      <div className="relative z-10 mx-auto max-w-md">
        <motion.button
          whileTap={{ scale: 0.88 }}
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white bg-white/80 text-[#45574d] shadow-sm"
        >
          <ArrowLeft className="h-5 w-5" />
        </motion.button>

        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-6 rounded-[2.2rem] border border-white bg-white/80 p-6 shadow-[0_28px_80px_rgba(42,73,52,0.12)] backdrop-blur-2xl"
        >
          <motion.div
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            className="mx-auto flex h-20 w-20 items-center justify-center rounded-[1.6rem] bg-[#edf4ec] text-[#39764d]"
          >
            <Mail className="h-8 w-8" />
          </motion.div>

          <div className="mt-5 text-center">
            <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-[#edf4ec] px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#39764d]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Secure Verification
            </div>

            <h1 className="mt-4 font-display text-3xl font-bold text-[#293a30]">
              Verify Your Account
            </h1>

            <p className="mt-2 text-xs leading-5 text-[#7b857d]">
              Enter the 6-digit OTP sent to
            </p>

            <p className="mt-1 truncate text-sm font-semibold text-[#39764d]">
              {email}
            </p>
          </div>

          <div className="mt-7 grid grid-cols-6 gap-2">
            {otpDigits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  otpRefs.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => setDigit(index, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Backspace" && !digit && index > 0) {
                    otpRefs.current[index - 1]?.focus();
                  }
                }}
                className="h-14 rounded-2xl border border-[#dfe5de] bg-[#fbfcf9] text-center text-xl font-bold text-[#2d4336] outline-none transition focus:border-[#78a183] focus:ring-4 focus:ring-[#78a183]/10"
              />
            ))}
          </div>

          <div className="mt-5 flex items-center justify-between rounded-2xl bg-[#f5f7f2] px-4 py-3">
            <span className="text-[10px] text-[#7d877f]">OTP expires in</span>
            <span className="text-xs font-bold text-[#b57d26]">
              {seconds > 0 ? formatTime() : "Expired"}
            </span>
          </div>

          <button
            type="button"
            onClick={handleResend}
            disabled={resending || resendCooldown > 0}
            className="mt-3 min-h-[42px] w-full rounded-xl border border-[#dfe5de] bg-white/80 px-4 text-xs font-semibold text-[#39764d] disabled:opacity-50"
          >
            {resending
              ? "Sending new code…"
              : resendCooldown > 0
                ? `Resend OTP in ${resendCooldown}s`
                : "Resend OTP"}
          </button>

          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={handleVerify}
            disabled={loading || seconds <= 0}
            className="mt-5 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1f5b3a] font-semibold text-white shadow-[0_14px_30px_rgba(31,91,58,0.22)] disabled:opacity-55"
          >
            <CheckCircle2 className="h-4 w-4" />
            {loading ? "Verifying..." : "Verify OTP"}
          </motion.button>

          <div className="mt-5 flex items-center justify-center gap-2 text-[9px] text-[#8a938c]">
            <Sparkles className="h-3.5 w-3.5 text-[#b57d26]" />
            Almost there — one secure step left
          </div>
        </motion.section>
      </div>
    </div>
  );
}

