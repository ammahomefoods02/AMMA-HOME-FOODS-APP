import logo from "@/assets/logo.jpg";
import { motion } from "framer-motion";
import { ArrowRight, Check, ShieldCheck, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function PasswordSuccess() {
  const navigate = useNavigate();
  return (
    <div className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-[#f8f7f1] px-4 py-10">
      <div className="pointer-events-none absolute -left-24 top-24 h-72 w-72 rounded-full bg-[#dcebdd]/70 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-20 h-72 w-72 rounded-full bg-[#f0dfb8]/55 blur-3xl" />
      <motion.section initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} className="relative w-full max-w-md overflow-hidden rounded-[2.2rem] border border-white bg-white/85 p-7 text-center shadow-[0_28px_80px_rgba(42,73,52,0.12)] backdrop-blur-2xl">
        <div className="pointer-events-none absolute -right-3 top-5 text-2xl text-[#d8bd70]">✦</div>
        <div className="pointer-events-none absolute left-5 top-16 text-lg text-[#d8bd70]">✧</div>
        <img src={logo} alt="Amma Home Foods" className="mx-auto h-[72px] w-[72px] rounded-[1.4rem] object-cover shadow-lg" />
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 180 }} className="mx-auto mt-8 flex h-24 w-24 items-center justify-center rounded-full bg-[#e8f4e9] text-[#2d8a4b] shadow-[0_12px_35px_rgba(45,138,75,0.14)]">
          <Check className="h-12 w-12" strokeWidth={3} />
        </motion.div>
        <div className="mx-auto mt-6 inline-flex items-center gap-1.5 rounded-full bg-[#edf4ec] px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#39764d]"><Sparkles className="h-3.5 w-3.5" /> All done</div>
        <h1 className="mt-4 font-display text-3xl font-bold text-[#293a30]">Password Changed!</h1>
        <p className="mt-3 text-sm leading-6 text-[#7b857d]">Your password has been reset successfully. You can now sign in using your new password.</p>
        <button type="button" onClick={() => navigate("/login", { replace: true })} className="mt-7 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1f5b3a] font-semibold text-white shadow-[0_14px_30px_rgba(31,91,58,0.22)]">Back to Login <ArrowRight className="h-4 w-4" /></button>
        <div className="mt-5 flex items-center justify-center gap-2 text-[9px] text-[#8a938c]"><ShieldCheck className="h-3.5 w-3.5 text-[#39764d]" /> Your account is protected with your new password.</div>
      </motion.section>
    </div>
  );
}
