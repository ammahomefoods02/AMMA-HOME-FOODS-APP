import logo from "@/assets/logo.jpg";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { apiJson } from "@/lib/api";

export default function ForgotPassword() {
  const navigate = useNavigate();

  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  const [email, setEmail] = useState("");
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [loading, setLoading] = useState(false);

  const otp = otpDigits.join("");

  useEffect(() => {
    if (!otpSent || seconds <= 0) return;

    const timer = setInterval(() => {
      setSeconds((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [otpSent, seconds]);

  const formatTime = () => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;

    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const handleOtpChange = (index: number, value: string) => {
    const digit = value.replace(/\D/g, "").slice(-1);

    const updated = [...otpDigits];
    updated[index] = digit;
    setOtpDigits(updated);

    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const sendOtp = async () => {
    if (!email.trim()) return;

    setLoading(true);

    try {
      await apiJson("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setOtpSent(true);
      setOtpDigits(["", "", "", "", "", ""]);
      setSeconds(600);
    } catch (error) {
      alert(error instanceof Error ? error.message : "Unable to send recovery OTP.");

    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async () => {
    if (newPassword.length < 8 || newPassword.length > 72) {
      alert("Password must be between 8 and 72 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      alert("Passwords do not match");
      return;
    }

    setLoading(true);

    try {
      await apiJson("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          email,
          otp,
          password: newPassword,
        }),
      });
      alert("Password reset successful");
      navigate("/login");
    } catch (error) {
      alert(error instanceof Error ? error.message : "Invalid or expired OTP.");

    } finally {
      setLoading(false);
    }
  };

  const canReset =
    otp.length === 6 &&
    newPassword.length >= 8 &&
    newPassword.length <= 72 &&
    confirmPassword.length >= 8 &&
    confirmPassword.length <= 72 &&
    newPassword === confirmPassword;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f8f7f1] px-4 pb-10 pt-5 safe-top">
      <div className="pointer-events-none absolute -left-24 top-24 h-72 w-72 rounded-full bg-[#dcebdd]/70 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-20 h-72 w-72 rounded-full bg-[#f0dfb8]/55 blur-3xl" />

      <div className="relative z-10 mx-auto max-w-md">
        <button
          type="button"
          onClick={() => navigate("/login")}
          className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white bg-white/80 text-[#45574d] shadow-sm"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-5 rounded-[2.2rem] border border-white bg-white/80 p-6 shadow-[0_28px_80px_rgba(42,73,52,0.12)] backdrop-blur-2xl"
        >
          <div className="text-center">
            <motion.img
              animate={{ y: [0, -4, 0] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              src={logo}
              alt="Amma Home Foods"
              className="mx-auto h-18 w-18 h-[72px] rounded-[1.4rem] object-cover shadow-lg"
            />

            <div className="mx-auto mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#edf4ec] px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#39764d]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Secure Recovery
            </div>

            <h1 className="mt-4 font-display text-3xl font-bold text-[#293a30]">
              Reset Your Password
            </h1>

            <p className="mt-2 text-xs leading-5 text-[#7b857d]">
              Verify your email and set a new password securely.
            </p>
          </div>

          <div className="mt-6">
            <div className="flex items-center gap-3 rounded-2xl border border-[#dfe5de] bg-[#fbfcf9] px-4">
              <Mail className="h-4 w-4 text-[#39764d]" />

              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                disabled={otpSent}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-[54px] w-full bg-transparent text-sm text-[#293a30] outline-none"
              />

              {otpSent && (
                <button
                  type="button"
                  onClick={() => {
                    setOtpSent(false);
                    setSeconds(0);
                  }}
                  className="text-xs font-bold text-[#39764d]"
                >
                  Change
                </button>
              )}
            </div>

            {!otpSent && (
              <motion.button
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={() => void sendOtp()}
                disabled={!email.trim() || loading}
                className="mt-4 flex min-h-[54px] w-full items-center justify-center rounded-2xl bg-[#1f5b3a] font-semibold text-white shadow-[0_14px_30px_rgba(31,91,58,0.22)] disabled:opacity-50"
              >
                {loading ? "Sending..." : "Send OTP"}
              </motion.button>
            )}
          </div>

          {otpSent && (
            <>
              <div className="mt-6">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#536159]">
                    Enter 6-digit OTP
                  </p>

                  <span className="text-[10px] font-bold text-[#b57d26]">
                    {formatTime()}
                  </span>
                </div>

                <div className="grid grid-cols-6 gap-2">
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
                      onChange={(e) =>
                        handleOtpChange(index, e.target.value)
                      }
                      onKeyDown={(e) =>
                        handleOtpKeyDown(index, e)
                      }
                      className="h-14 rounded-2xl border border-[#dfe5de] bg-[#fbfcf9] text-center text-xl font-bold text-[#2d4336] outline-none focus:border-[#78a183] focus:ring-4 focus:ring-[#78a183]/10"
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => void sendOtp()}
                  disabled={seconds > 0 || loading}
                  className="mt-3 w-full py-2 text-xs font-semibold text-[#39764d] disabled:text-[#a0a7a2]"
                >
                  {seconds > 0
                    ? `Resend OTP in ${formatTime()}`
                    : "Resend OTP"}
                </button>
              </div>

              <div className="mt-5 space-y-3 border-t border-[#e4e9e3] pt-5">
                <div className="flex items-center gap-3 rounded-2xl border border-[#dfe5de] bg-[#fbfcf9] px-4">
                  <Lock className="h-4 w-4 text-[#39764d]" />

                  <input
                    type={showPw ? "text" : "password"}
                    value={newPassword}
                    minLength={8}
                    maxLength={72}
                    autoComplete="new-password"
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (8–72 characters)"
                    className="min-h-[54px] w-full bg-transparent text-sm outline-none"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPw((value) => !value)}
                    className="text-[#758078]"
                  >
                    {showPw ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-3 rounded-2xl border border-[#dfe5de] bg-[#fbfcf9] px-4">
                  <Lock className="h-4 w-4 text-[#39764d]" />

                  <input
                    type={showConfirmPw ? "text" : "password"}
                    value={confirmPassword}
                    minLength={8}
                    maxLength={72}
                    autoComplete="new-password"
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    className="min-h-[54px] w-full bg-transparent text-sm outline-none"
                  />

                  <button
                    type="button"
                    onClick={() => setShowConfirmPw((value) => !value)}
                    className="text-[#758078]"
                  >
                    {showConfirmPw ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <motion.button
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={() => void resetPassword()}
                  disabled={!canReset || loading}
                  className="flex min-h-[54px] w-full items-center justify-center rounded-2xl bg-[#1f5b3a] font-semibold text-white shadow-[0_14px_30px_rgba(31,91,58,0.22)] disabled:opacity-50"
                >
                  {loading ? "Updating..." : "Reset Password"}
                </motion.button>
              </div>
            </>
          )}

          <div className="mt-5 flex items-center justify-center gap-2 text-[9px] text-[#8a938c]">
            <Sparkles className="h-3.5 w-3.5 text-[#b57d26]" />
            Protected account recovery
          </div>
        </motion.section>
      </div>
    </div>
  );
}

