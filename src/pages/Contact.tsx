import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  Sparkles,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import { useToast } from "@/hooks/use-toast";
import BottomNav from "@/components/BottomNav";

const contactInfo = [
  {
    icon: MapPin,
    title: "Address",
    text: "Bellampalli, Mancherial, Telangana",
  },
  {
    icon: Mail,
    title: "Email",
    text: "ammahomefoods02@gmail.com",
  },
  {
    icon: Phone,
    title: "Phone",
    text: "+91 6300787801 / 9652023437",
  },
  {
    icon: Clock,
    title: "Hours",
    text: "Mon–Sat: 9 AM – 8 PM",
  },
];

export default function Contact() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [form, setForm] = useState({
    name: "",
    email: "",
    message: "",
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    toast({
      title: "Message sent!",
      description: "We'll get back to you soon.",
    });

    setForm({
      name: "",
      email: "",
      message: "",
    });
  };

  const inputClass =
    "min-h-[52px] w-full rounded-2xl border border-[#dfe5de] bg-[#fbfcf9] px-4 text-sm text-[#293a30] outline-none transition focus:border-[#78a183] focus:ring-4 focus:ring-[#78a183]/10";

  return (
    <div className="min-h-screen bg-[#f8f7f1] pb-28">
      <header className="gradient-brand safe-top relative overflow-hidden rounded-b-[2rem] px-4 pb-7 pt-3">
        <div className="pointer-events-none absolute -right-12 -top-10 h-36 w-36 rounded-full bg-[#e5c66f]/15 blur-2xl" />

        <div className="relative z-10 flex items-center gap-3">
          <motion.button
            whileTap={{ scale: 0.88 }}
            type="button"
            onClick={() => navigate(-1)}
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white backdrop-blur-xl"
          >
            <ArrowLeft className="h-5 w-5" />
          </motion.button>

          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#e5c877]">
              We’re here to help
            </p>
            <h1 className="font-display text-2xl font-bold text-white">
              Contact Us
            </h1>
          </div>
        </div>

        <div className="relative z-10 mt-5 rounded-[1.5rem] border border-white/15 bg-white/10 p-4 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#e5c877]" />
            <p className="text-xs font-semibold text-white">
              Amma Home Foods Support
            </p>
          </div>

          <p className="mt-2 text-[10px] leading-5 text-white/60">
            Questions about products, orders or delivery? Reach out and we’ll
            help you.
          </p>
        </div>
      </header>

      <main className="px-4 pt-5">
        <section className="grid grid-cols-2 gap-3">
          {contactInfo.map((item, index) => {
            const Icon = item.icon;

            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="rounded-[1.5rem] border border-white bg-white/88 p-4 shadow-[0_12px_35px_rgba(38,72,50,0.06)]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#edf4ec] text-[#39764d]">
                  <Icon className="h-5 w-5" />
                </div>

                <p className="mt-3 text-[9px] font-semibold uppercase tracking-wider text-[#8b948e]">
                  {item.title}
                </p>

                <p className="mt-1 break-words text-[11px] font-semibold leading-5 text-[#31453a]">
                  {item.text}
                </p>
              </motion.div>
            );
          })}
        </section>

        <motion.form
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          onSubmit={handleSubmit}
          className="mt-5 rounded-[1.8rem] border border-white bg-white/88 p-5 shadow-[0_14px_40px_rgba(38,72,50,0.07)]"
        >
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b57d26]">
              Send a message
            </p>

            <h2 className="mt-1 font-display text-2xl font-bold text-[#293a30]">
              How can we help?
            </h2>

            <p className="mt-1 text-[10px] leading-5 text-[#828c85]">
              Fill in the form and our team will get back to you.
            </p>
          </div>

          <div className="mt-4 space-y-3">
            <input
              className={inputClass}
              placeholder="Your name"
              value={form.name}
              onChange={(event) =>
                setForm({
                  ...form,
                  name: event.target.value,
                })
              }
              required
            />

            <input
              type="email"
              className={inputClass}
              placeholder="Email address"
              value={form.email}
              onChange={(event) =>
                setForm({
                  ...form,
                  email: event.target.value,
                })
              }
              required
            />

            <textarea
              className={`${inputClass} min-h-[120px] resize-none py-4`}
              placeholder="Your message"
              value={form.message}
              onChange={(event) =>
                setForm({
                  ...form,
                  message: event.target.value,
                })
              }
              required
            />

            <motion.button
              whileTap={{ scale: 0.97 }}
              type="submit"
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1f5b3a] font-semibold text-white shadow-[0_12px_26px_rgba(31,91,58,0.18)]"
            >
              <Send className="h-4 w-4" />
              Send Message
            </motion.button>
          </div>
        </motion.form>

        <motion.a
          whileTap={{ scale: 0.98 }}
          href="https://wa.me/916300787801"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 flex min-h-[56px] w-full items-center justify-center gap-3 rounded-[1.5rem] border border-[#cfe4d4] bg-[#eaf6ec] font-semibold text-[#287448]"
        >
          <MessageCircle className="h-5 w-5" />
          Chat on WhatsApp
        </motion.a>
      </main>

      <BottomNav />
    </div>
  );
}
