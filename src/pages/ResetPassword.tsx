import logo from "@/assets/logo.jpg";
import { FormEvent, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, Eye, EyeOff, LockKeyhole, ShieldCheck, Sparkles } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { apiJson } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

export default function ResetPassword() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const email = sessionStorage.getItem("reset_email") || "";
  const otp = sessionStorage.getItem("reset_token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const strength = password.length >= 12 ? "Strong" : password.length >= 8 ? "Good" : password.length ? "Too short" : "";
  const savePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!email || !otp) {
      setError("Your verification session is missing or expired. Please start again.");
      return;
    }
    if (password.length < 8 || password.length > 72) {
      setError("Password must contain 8 to 72 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await apiJson("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, otp, password }),
      });
      sessionStorage.removeItem("reset_email");
      sessionStorage.removeItem("reset_token");
      navigate("/password-reset-success", { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to reset password. Please verify your OTP and try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!email || !otp) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#f8f7f1] px-6">
        <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl">
          <ShieldCheck className="mx-auto h-10 w-10 text-[#39764d]" />
          <h1 className="mt-4 text-xl font-bold text-[#293a30]">Verification required</h1>
          <p className="mt-2 text-sm text-[#7b857d]">Please verify your recovery OTP before setting a new password.</p>
          <button onClick={() => navigate("/forgot-password", { replace: true })} className="mt-5 min-h-12 w-full rounded-2xl bg-[#1f5b3a] font-semibold text-white">Start again</button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-[#f8f7f1] px-4 pb-10 pt-5 safe-top">
      <div className="pointer-events-none absolute -left-24 top-24 h-72 w-72 rounded-full bg-[#dcebdd]/70 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-20 h-72 w-72 rounded-full bg-[#f0dfb8]/55 blur-3xl" />
      <div className="relative z-10 mx-auto w-full max-w-md">
        <Link to="/verify-reset-otp" aria-label="Back to OTP verification" className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white bg-white/80 text-[#45574d] shadow-sm"><ArrowLeft className="h-5 w-5" /></Link>
        <motion.section initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="mt-5 rounded-[2.2rem] border border-white bg-white/80 p-6 shadow-[0_28px_80px_rgba(42,73,52,0.12)] backdrop-blur-2xl">
          <div className="text-center">
            <img src={logo} alt="Amma Home Foods" className="mx-auto h-[72px] w-[72px] rounded-[1.4rem] object-cover shadow-lg" />
            <div className="mx-auto mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#edf4ec] px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#39764d]"><ShieldCheck className="h-3.5 w-3.5" /> Secure your account</div>
            <h1 className="mt-4 font-display text-3xl font-bold text-[#293a30]">Reset Password</h1>
            <p className="mt-2 text-xs leading-5 text-[#7b857d]">Create a new password for <strong className="text-[#45574d]">{email}</strong>.</p>
          </div>

          <form onSubmit={savePassword} className="mt-6 space-y-4">
            <div>
              <label htmlFor="new-password" className="mb-2 block text-xs font-semibold text-[#536159]">New password</label>
              <div className="flex items-center gap-3 rounded-2xl border border-[#dfe5de] bg-[#fbfcf9] px-4 focus-within:border-[#78a183] focus-within:ring-4 focus-within:ring-[#78a183]/10">
                <LockKeyhole className="h-4 w-4 shrink-0 text-[#39764d]" />
                <input id="new-password" type={showPassword ? "text" : "password"} autoComplete="new-password" minLength={8} maxLength={72} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter new password" className="min-h-[54px] w-full bg-transparent text-sm outline-none" />
                <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((value) => !value)} className="text-[#758078]">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
              </div>
              {password && <p className="mt-2 text-[10px] font-semibold text-[#7b857d]">Password strength: <span className={strength === "Strong" ? "text-[#2d8a4b]" : "text-[#b57d26]"}>{strength}</span></p>}
              <p className="mt-1 text-[10px] text-[#8a938c]">Use 8–72 characters.</p>
            </div>

            <div>
              <label htmlFor="confirm-password" className="mb-2 block text-xs font-semibold text-[#536159]">Confirm new password</label>
              <div className="flex items-center gap-3 rounded-2xl border border-[#dfe5de] bg-[#fbfcf9] px-4 focus-within:border-[#78a183] focus-within:ring-4 focus-within:ring-[#78a183]/10">
                <LockKeyhole className="h-4 w-4 shrink-0 text-[#39764d]" />
                <input id="confirm-password" type={showConfirm ? "text" : "password"} autoComplete="new-password" minLength={8} maxLength={72} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Confirm new password" className="min-h-[54px] w-full bg-transparent text-sm outline-none" />
                <button type="button" aria-label={showConfirm ? "Hide confirmation" : "Show confirmation"} onClick={() => setShowConfirm((value) => !value)} className="text-[#758078]">{showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
              </div>
            </div>

            {error && <div role="alert" className="rounded-xl bg-[#fff0ef] p-3 text-xs text-[#b43b35]">{error}</div>}
            <button type="submit" disabled={loading || password.length < 8 || password.length > 72 || password !== confirmPassword} className="flex min-h-[54px] w-full items-center justify-center rounded-2xl bg-[#1f5b3a] font-semibold text-white shadow-[0_14px_30px_rgba(31,91,58,0.22)] disabled:opacity-50">{loading ? "Saving new password…" : "Save Password"}</button>
          </form>

          <div className="mt-5 flex items-center justify-center gap-2 text-[9px] text-[#8a938c]"><Sparkles className="h-3.5 w-3.5 text-[#b57d26]" /> Your password is securely updated.</div>
        </motion.section>
      </div>
    </div>
  );
}
