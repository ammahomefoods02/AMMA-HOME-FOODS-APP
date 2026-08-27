import logo from "@/assets/logo.jpg";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";

import splashBg from "@/assets/splash-bg.jpg";

export default function SplashScreen({
  onFinish,
}: {
  onFinish: () => void;
}) {
  const [phase, setPhase] = useState<"intro" | "fade">("intro");

  useEffect(() => {
    const t1 = setTimeout(() => setPhase("fade"), 2800);
    const t2 = setTimeout(onFinish, 3400);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [onFinish]);

  return (
    <div
      className={`fixed inset-0 z-[100] overflow-hidden transition-opacity duration-700 ${
        phase === "fade" ? "opacity-0" : "opacity-100"
      }`}
    >
      {/* Cinematic food background */}
      <img
        src={splashBg}
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
      />

      <div className="absolute inset-0 bg-gradient-to-b from-[#102d20]/80 via-[#173f2d]/72 to-[#0d251a]/95" />

      {/* Ambient premium lights */}
      <motion.div
        animate={{
          scale: [1, 1.18, 1],
          opacity: [0.22, 0.42, 0.22],
        }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -right-20 -top-16 h-72 w-72 rounded-full bg-[#e3c36f]/30 blur-3xl"
      />

      <motion.div
        animate={{
          scale: [1.15, 1, 1.15],
          opacity: [0.14, 0.3, 0.14],
        }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -bottom-24 -left-20 h-80 w-80 rounded-full bg-[#7caf82]/25 blur-3xl"
      />

      {/* Fine glow ring */}
      <motion.div
        initial={{ scale: 0.55, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 1.2, ease: "easeOut" }}
        className="absolute left-1/2 top-[41%] h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#e7cf84]/20"
      />

      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 16, repeat: Infinity, ease: "linear" }}
        className="absolute left-1/2 top-[41%] h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-white/10"
      />

      <div className="relative z-10 flex h-full flex-col items-center justify-center px-7 text-center">
        {/* Brand mark */}
        <motion.div
          initial={{ opacity: 0, scale: 0.5, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 1, type: "spring", stiffness: 120 }}
          className="relative"
        >
          <motion.div
            animate={{
              boxShadow: [
                "0 0 0 rgba(227,195,111,0.0)",
                "0 0 45px rgba(227,195,111,0.30)",
                "0 0 0 rgba(227,195,111,0.0)",
              ],
            }}
            transition={{ duration: 2.4, repeat: Infinity }}
            className="rounded-[2rem]"
          >
            <img
              src={logo}
              alt="Amma Home Foods"
              className="h-28 w-28 rounded-[2rem] border border-white/20 object-cover shadow-2xl"
              width={112}
              height={112}
            />
          </motion.div>

          <motion.div
            animate={{ scale: [0.85, 1.15, 0.85], rotate: [0, 10, 0] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="absolute -right-3 -top-3 text-xl"
          >
            âœ¨
          </motion.div>
        </motion.div>

        {/* Brand text */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55, duration: 0.7 }}
          className="mt-7"
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.36em] text-[#e1c26f]">
            Pure â€¢ Fresh â€¢ Homemade
          </p>

          <h1 className="mt-3 font-display text-[34px] font-bold tracking-[0.04em] text-white">
            AMMA HOME FOODS
          </h1>

          <p className="mx-auto mt-2 max-w-xs text-xs leading-5 text-white/60">
            Authentic Telangana flavours, crafted with care and delivered with love.
          </p>
        </motion.div>

        {/* Premium loading indicator */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
          className="mt-9 w-full max-w-[210px]"
        >
          <div className="h-[3px] overflow-hidden rounded-full bg-white/10">
            <motion.div
              initial={{ width: "0%" }}
              animate={{ width: "100%" }}
              transition={{ delay: 0.9, duration: 1.9, ease: "easeInOut" }}
              className="h-full rounded-full bg-gradient-to-r from-[#8bb08f] via-[#e1c26f] to-[#f1d687]"
            />
          </div>

          <div className="mt-3 flex items-center justify-center gap-2">
            <motion.span
              animate={{ opacity: [0.35, 1, 0.35] }}
              transition={{ duration: 1.2, repeat: Infinity }}
              className="text-[9px] font-semibold uppercase tracking-[0.22em] text-white/50"
            >
              Preparing your experience
            </motion.span>
          </div>
        </motion.div>
      </div>

      {/* Bottom brand line */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.25 }}
        className="safe-bottom absolute bottom-6 left-0 right-0 z-10 text-center"
      >
        <p className="text-[8px] uppercase tracking-[0.24em] text-white/35">
          Authentic Taste â€¢ Pure Love
        </p>
      </motion.div>
    </div>
  );
}

