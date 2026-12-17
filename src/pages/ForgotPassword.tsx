import logo from "@/assets/logo.jpg";
import { FormEvent, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { apiJson } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

export default function ForgotPassword() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const sendOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) return;

    setLoading(true);
    try {
      await apiJson("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: normalizedEmail }),
      });
      sessionStorage.setItem("reset_email", normalizedEmail);
      sessionStorage.removeItem("reset_token");
      toast({
        title: "Verification code sent",
        description: "Check your registered email, WhatsApp and SMS for the 6-digit OTP.",
      });
      navigate("/verify-reset-otp");
    } catch (error) {
      toast({
        title: "Unable to send OTP",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-[#f8f7f1] px-4 pb-10 pt-5 safe-top">
      <div className="pointer-events-none absolute -left-24 top-24 h-72 w-72 rounded-full bg-[#dcebdd]/70 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-20 h-72 w-72 rounded-full bg-[#f0dfb8]/55 blur-3xl" />
      <div className="relative z-10 mx-auto w-full max-w-md">
        <Link to="/login" aria-label="Back to login" className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white bg-white/80 text-[#45574d] shadow-sm">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-5 rounded-[2.2rem] border border-white bg-white/80 p-6 shadow-[0_28px_80px_rgba(42,73,52,0.12)] backdrop-blur-2xl"
        >
          <div className="text-center">
            <img src={logo} alt="Amma Home Foods" className="mx-auto h-[72px] w-[72px] rounded-[1.4rem] object-cover shadow-lg" />
            <div className="mx-auto mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#edf4ec] px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#39764d]">
              <ShieldCheck className="h-3.5 w-3.5" /> Secure Recovery
            </div>
            <h1 className="mt-4 font-display text-3xl font-bold text-[#293a30]">Forgot Password?</h1>
            <p className="mt-2 text-xs leading-5 text-[#7b857d]">
              Enter your registered email address. We’ll send a secure 6-digit verification code.
            </p>
          </div>

          <form onSubmit={sendOtp} className="mt-6">
            <label htmlFor="recovery-email" className="mb-2 block text-xs font-semibold text-[#536159]">Registered email address</label>
            <div className="flex items-center gap-3 rounded-2xl border border-[#dfe5de] bg-[#fbfcf9] px-4 focus-within:border-[#78a183] focus-within:ring-4 focus-within:ring-[#78a183]/10">
              <Mail className="h-4 w-4 shrink-0 text-[#39764d]" />
              <input
                id="recovery-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Enter your registered email"
                className="min-h-[54px] w-full bg-transparent text-sm text-[#293a30] outline-none"
              />
            </div>
            <motion.button
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={loading || !email.trim()}
              className="mt-5 flex min-h-[54px] w-full items-center justify-center rounded-2xl bg-[#1f5b3a] font-semibold text-white shadow-[0_14px_30px_rgba(31,91,58,0.22)] disabled:opacity-50"
            >
              {loading ? "Sending verification code..." : "Send OTP"}
            </motion.button>
          </form>

          <div className="mt-5 flex items-center justify-center gap-2 text-[9px] text-[#8a938c]">
            <Sparkles className="h-3.5 w-3.5 text-[#b57d26]" />
            Your account information stays secure.
          </div>
          <p className="mt-5 text-center text-xs text-[#7e8881]">
            Remembered your password? <Link to="/login" className="font-bold text-[#39764d]">Back to Login</Link>
          </p>
        </motion.section>
      </div>
    </div>
  );
}
