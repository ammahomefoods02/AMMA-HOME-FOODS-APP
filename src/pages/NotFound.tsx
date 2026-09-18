import { useEffect } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, Home, Search, Sparkles } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

export default function NotFound() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f8f7f1] px-5 text-center">
      <div className="pointer-events-none absolute -left-24 top-20 h-80 w-80 rounded-full bg-[#dcebdd]/70 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-20 h-80 w-80 rounded-full bg-[#f0dfb8]/55 blur-3xl" />

      <motion.section
        initial={{ opacity: 0, y: 20, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="relative z-10 w-full max-w-sm rounded-[2.2rem] border border-white bg-white/80 p-7 shadow-[0_28px_80px_rgba(42,73,52,0.12)] backdrop-blur-2xl"
      >
        <motion.div
          animate={{ y: [0, -5, 0], rotate: [-2, 2, -2] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
          className="mx-auto flex h-24 w-24 items-center justify-center rounded-[2rem] bg-[#edf4ec] text-[#39764d]"
        >
          <Search className="h-10 w-10" />
        </motion.div>

        <div className="mx-auto mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#edf4ec] px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#39764d]">
          <Sparkles className="h-3.5 w-3.5" />
          Page not found
        </div>

        <h1 className="mt-4 font-display text-6xl font-bold text-[#235c3a]">
          404
        </h1>

        <h2 className="mt-2 font-display text-2xl font-bold text-[#293a30]">
          This page wandered away
        </h2>

        <p className="mx-auto mt-3 max-w-xs text-xs leading-5 text-[#7d877f]">
          The page you tried to open doesn’t exist or may have moved.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border border-[#dce4dc] bg-white text-xs font-semibold text-[#526158]"
          >
            <ArrowLeft className="h-4 w-4" />
            Go Back
          </button>

          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#1f5b3a] text-xs font-semibold text-white shadow-[0_12px_26px_rgba(31,91,58,0.18)]"
          >
            <Home className="h-4 w-4" />
            Home
          </button>
        </div>

        <p className="mt-5 truncate text-[9px] text-[#a0a7a2]">
          {location.pathname}
        </p>
      </motion.section>
    </div>
  );
}
