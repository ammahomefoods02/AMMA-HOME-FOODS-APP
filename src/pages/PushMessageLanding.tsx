import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Bell, Tag } from "lucide-react";
import BottomNav from "@/components/BottomNav";

function safeShopPath(value: string): string {
  if (!value) return "/home";
  try {
    const url = new URL(value, "https://www.ammahomepickles.in");
    if (!["ammahomepickles.in", "www.ammahomepickles.in"].includes(url.hostname)) return "/home";
    if (["/home", "/pickles", "/pindi-vantalu"].includes(url.pathname)) return url.pathname;
    const productMatch = url.pathname.match(/^\/product\/([a-zA-Z0-9_-]+)$/);
    return productMatch ? `/product/${productMatch[1]}` : "/home";
  } catch {
    return "/home";
  }
}

export default function PushMessageLanding() {
  const location = useLocation();
  const navigate = useNavigate();
  const message = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return {
      title: params.get("title") || "Amma Home Foods update",
      body: params.get("body") || "Explore the latest update from Amma Home Foods.",
      image: params.get("image") || "",
      ctaText: params.get("cta") || "Shop Amma Home Foods",
      ctaLink: params.get("url") || "/home",
    };
  }, [location.search]);
  const imageUrl = /^https:\/\//i.test(message.image) ? message.image : "";

  return (
    <div className="min-h-[100dvh] bg-[#f8f7f1] pb-24">
      <header className="bg-[#173e2a] px-4 pb-6 pt-5 text-white">
        <button type="button" onClick={() => navigate(-1)} className="mb-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/20 px-3 text-xs font-semibold">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#efd47e]">Amma Home Foods · Message</p>
        <h1 className="mt-2 font-display text-2xl font-bold">Special update</h1>
      </header>
      <main className="px-4 pt-5">
        <article className="overflow-hidden rounded-[1.6rem] border border-[#e2e8df] bg-white shadow-sm">
          {imageUrl ? <img src={imageUrl} alt="Amma Home Foods promotion" className="aspect-[16/9] w-full object-cover" /> : (
            <div className="flex aspect-[16/9] items-center justify-center bg-gradient-to-br from-[#1f5b3a] to-[#b57d26] text-white">
              <div className="text-center"><Bell className="mx-auto h-10 w-10" /><p className="mt-2 font-display text-xl font-bold">Amma Home Foods</p></div>
            </div>
          )}
          <div className="p-5">
            <p className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#b57d26]"><Tag className="h-4 w-4" /> Special message</p>
            <h2 className="mt-2 font-display text-2xl font-bold text-[#293a30]">{message.title}</h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#657268]">{message.body}</p>
            <button type="button" onClick={() => navigate(safeShopPath(message.ctaLink))} className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1f5b3a] px-5 text-sm font-bold text-white">
              {message.ctaText} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </article>
      </main>
      <BottomNav />
    </div>
  );
}
