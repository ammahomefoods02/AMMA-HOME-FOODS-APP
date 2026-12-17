import logo from "@/assets/logo.jpg";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Check, ShieldCheck, X, Loader2, Sparkles } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { apiJson } from "@/lib/api";

export default function VerifyResetOTP() {
  const navigate = useNavigate();
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const email = sessionStorage.getItem("reset_email") || "";
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [seconds, setSeconds] = useState(30);
  const [loading, setLoading] = useState(false);
  const [state, setState] = useState<"idle" | "success" | "error">("idle");
  const [error, setError] = useState("");
  const otp = digits.join("");

  useEffect(() => {
    if (!email) navigate("/forgot-password", { replace: true });
  }, [email, navigate]);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = window.setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);

  const updateDigit = (index: number, raw: string) => {
    const digit = raw.replace(/\D/g, "").slice(-1);
    setDigits((current) => {
      const next = [...current];
      next[index] = digit;
      return next;
    });
    setState("idle");
    setError("");
    if (digit && index < 5) inputs.current[index + 1]?.focus();
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    setDigits(pasted.split("").concat(["", "", "", "", "", ""]).slice(0, 6));
    inputs.current[Math.min(pasted.length, 6) - 1]?.focus();
    setState("idle");
    setError("");
  };

  const verify = async () => {
    if (otp.length !== 6) {
      setError("Enter all 6 digits of the verification code.");
      setState("error");
      return;
    }
    setLoading(true);
    setState("idle");
    setError("");
    try {
      await apiJson("/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ email, otp }),
      });
      // Keep the OTP only for the reset request. The reset endpoint validates
      // it again and consumes it atomically when the password is changed.
      sessionStorage.setItem("reset_token", otp);
      setState("success");
      window.setTimeout(() => navigate("/reset-password"), 900);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Invalid or expired OTP.");
      setState("error");
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    if (seconds > 0 || loading) return;
    setLoading(true);
    setError("");
    try {
      await apiJson("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setDigits(["", "", "", "", "", ""]);
      setSeconds(30);
      setState("idle");
      inputs.current[0]?.focus();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to resend OTP.");
      setState("error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-[#f8f7f1] px-4 pb-10 pt-5 safe-top">
      <div className="pointer-events-none absolute -left-24 top-24 h-72 w-72 rounded-full bg-[#dcebdd]/70 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-20 h-72 w-72 rounded-full bg-[#f0dfb8]/55 blur-3xl" />
      <div className="relative z-10 mx-auto w-full max-w-md">
        <Link to="/forgot-password" aria-label="Back to email entry" className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white bg-white/80 text-[#45574d] shadow-sm">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <motion.section initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="mt-5 rounded-[2.2rem] border border-white bg-white/80 p-6 shadow-[0_28px_80px_rgba(42,73,52,0.12)] backdrop-blur-2xl">
          <div className="text-center">
            <img src={logo} alt="Amma Home Foods" className="mx-auto h-[72px] w-[72px] rounded-[1.4rem] object-cover shadow-lg" />
            <div className="mx-auto mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#edf4ec] px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#39764d]">
              <ShieldCheck className="h-3.5 w-3.5" /> Verify your identity
            </div>
            <h1 className="mt-4 font-display text-3xl font-bold text-[#293a30]">Enter OTP</h1>
            <p className="mt-2 text-xs leading-5 text-[#7b857d]">Enter the 6-digit code sent to<br /><strong className="text-[#45574d]">{email}</strong></p>
          </div>

          <AnimatePresence mode="wait">
            {state === "success" ? (
              <motion.div key="success" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="py-8 text-center">
                <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#e8f4e9] text-[#2d8a4b]"><Check className="h-10 w-10" /></div>
                <h2 className="mt-5 text-2xl font-bold text-[#293a30]">OTP Verified!</h2>
                <p className="mt-2 text-sm text-[#7b857d]">Your email has been verified successfully.</p>
                <p className="mt-5 text-xs font-semibold text-[#39764d]">Opening password reset…</p>
              </motion.div>
            ) : (
              <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-7">
                <div className="grid grid-cols-6 gap-2">
                  {digits.map((digit, index) => (
                    <input
                      key={index}
                      ref={(element) => { inputs.current[index] = element; }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={index === 0 ? "one-time-code" : "off"}
                      maxLength={1}
                      value={digit}
                      aria-label={`OTP digit ${index + 1}`}
                      onChange={(event) => updateDigit(index, event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Backspace" && !digits[index] && index > 0) inputs.current[index - 1]?.focus();
                      }}
                      onPaste={handlePaste}
                      className="h-14 min-w-0 rounded-2xl border border-[#dfe5de] bg-[#fbfcf9] text-center text-xl font-bold text-[#2d4336] outline-none focus:border-[#78a183] focus:ring-4 focus:ring-[#78a183]/10"
                    />
                  ))}
                </div>
                {state === "error" && (
                  <motion.div initial={{ x: -8 }} animate={{ x: [0, -5, 5, -3, 3, 0] }} className="mt-4 flex items-start gap-2 rounded-xl bg-[#fff0ef] p-3 text-xs text-[#b43b35]">
                    <X className="h-4 w-4 shrink-0" /> {error}
                  </motion.div>
                )}
                <button type="button" onClick={() => void verify()} disabled={loading || otp.length !== 6} className="mt-5 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1f5b3a] font-semibold text-white shadow-[0_14px_30px_rgba(31,91,58,0.22)] disabled:opacity-50">
                  {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Verifying…</> : "Verify OTP"}
                </button>
                <div className="mt-4 text-center text-xs text-[#7b857d]">
                  {seconds > 0 ? <>Resend OTP in <strong className="text-[#b57d26]">00:{String(seconds).padStart(2, "0")}</strong></> : <button type="button" onClick={() => void resend()} disabled={loading} className="font-bold text-[#39764d] disabled:opacity-50">Resend OTP</button>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="mt-6 flex items-center justify-center gap-2 text-[9px] text-[#8a938c]"><Sparkles className="h-3.5 w-3.5 text-[#b57d26]" /> Protected account recovery</div>
        </motion.section>
      </div>
    </div>
  );
}
