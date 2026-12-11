import logo from "@/assets/logo.jpg";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";

import { useToast } from "@/hooks/use-toast";
import { API } from "@/lib/api";

export default function Signup() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim() || !email.trim() || !phone.trim() || !password.trim()) {
      toast({
        title: "Please fill all fields",
        variant: "destructive",
      });
      return;
    }

    if (password.length < 6) {
      toast({
        title: "Password must be at least 6 characters",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(
        `${API}/auth/send-signup-otp`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            full_name: name.trim(),
            email: email.trim(),
            phone: phone.trim(),
            password,
          }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.detail || "Signup failed");
      }

      toast({
        title: "OTP sent to your email",
      });

      localStorage.setItem("signup-password", password);

      navigate("/verify-signup", {
        state: {
          email: email.trim(),
        },
      });
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Signup failed",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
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
              Join Amma Home Foods
            </div>

            <h1 className="mt-3 font-display text-3xl font-bold text-white">
              Create Account
            </h1>

            <p className="mt-1 text-xs text-white/60">
              Sign up for faster ordering, saved addresses and order tracking.
            </p>
          </div>

          <form onSubmit={handleSignup} className="p-5 sm:p-6">
            <div className="space-y-4">
              <div>
                <label className="text-[11px] font-semibold text-[#536159]">
                  Full Name
                </label>

                <div className="mt-1.5 flex items-center gap-3 rounded-2xl border border-[#dfe5de] bg-[#fbfcf9] px-4 focus-within:border-[#78a183] focus-within:ring-4 focus-within:ring-[#78a183]/10">
                  <UserRound className="h-4 w-4 text-[#39764d]" />

                  <input
                    type="text"
                    placeholder="Your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="min-h-[54px] w-full bg-transparent text-sm text-[#293a30] outline-none"
                  />
                </div>
              </div>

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
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="min-h-[54px] w-full bg-transparent text-sm text-[#293a30] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#536159]">
                  Phone Number
                </label>

                <div className="mt-1.5 flex items-center gap-3 rounded-2xl border border-[#dfe5de] bg-[#fbfcf9] px-4 focus-within:border-[#78a183] focus-within:ring-4 focus-within:ring-[#78a183]/10">
                  <Phone className="h-4 w-4 text-[#39764d]" />

                  <input
                    type="tel"
                    inputMode="tel"
                    placeholder="+91 XXXXX XXXXX"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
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
                    type={showPw ? "text" : "password"}
                    placeholder="Minimum 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    className="min-h-[54px] w-full bg-transparent text-sm text-[#293a30] outline-none"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPw((value) => !value)}
                    className="text-[#758078]"
                    aria-label={showPw ? "Hide password" : "Show password"}
                  >
                    {showPw ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-[#dfe7de] bg-[#edf4ec] p-3">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#39764d]" />

                  <p className="text-[10px] leading-5 text-[#6f7d73]">
                    We&apos;ll send a 6-digit OTP to your email to verify your
                    account before sign-in.
                  </p>
                </div>
              </div>

              <motion.button
                whileTap={{ scale: 0.97 }}
                type="submit"
                disabled={loading}
                className="flex min-h-[54px] w-full items-center justify-center rounded-2xl bg-[#1f5b3a] font-semibold text-white shadow-[0_14px_30px_rgba(31,91,58,0.22)] disabled:opacity-60"
              >
                {loading ? "Sending OTP..." : "Create Account"}
              </motion.button>

              <p className="text-center text-xs text-[#7e8881]">
                Already have an account?{" "}
                <Link to="/login" className="font-bold text-[#39764d]">
                  Login
                </Link>
              </p>
            </div>
          </form>
        </motion.section>
      </div>
    </div>
  );
}

