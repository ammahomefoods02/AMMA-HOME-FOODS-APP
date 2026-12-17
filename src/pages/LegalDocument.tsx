import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ExternalLink, ShieldCheck } from "lucide-react";
import BottomNav from "@/components/BottomNav";

const DOCUMENTS: Record<string, { title: string; url: string; description: string }> = {
  terms: {
    title: "Terms & Conditions",
    url: "https://www.ammahomepickles.in/terms?app=1",
    description: "Terms governing orders, payments and use of Amma Home Foods services.",
  },
  privacy: {
    title: "Privacy Policy",
    url: "https://www.ammahomepickles.in/privacy?app=1",
    description: "How account, contact, order and payment-related information is handled.",
  },
  "refund-policy": {
    title: "Refund Policy",
    url: "https://www.ammahomepickles.in/refund-policy?app=1",
    description: "When a refund may be considered and how to contact customer support.",
  },
  "cancellation-policy": {
    title: "Cancellation Policy",
    url: "https://www.ammahomepickles.in/cancellation-policy?app=1",
    description: "How to request cancellation of an order.",
  },
};

export default function LegalDocument() {
  const navigate = useNavigate();
  const { policy = "" } = useParams();
  const document = useMemo(() => DOCUMENTS[policy], [policy]);

  if (!document) {
    return (
      <div className="min-h-screen bg-[#f8f7f1] px-5 py-10 text-center text-[#293a30]">
        <p className="font-semibold">Document not found</p>
        <button onClick={() => navigate("/profile")} className="mt-4 rounded-xl bg-[#1f5b3a] px-5 py-3 text-sm font-semibold text-white">Back to Profile</button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,#e8f0e5,transparent_45%),#f8f7f1] px-4 pb-28 pt-5 text-[#293a30]">
      <header className="mx-auto flex max-w-2xl items-center gap-3">
        <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-white/80 bg-white/75 shadow-sm backdrop-blur-xl">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#a77b31]">Amma Home Foods · Legal</p>
          <h1 className="truncate font-display text-xl font-bold">{document.title}</h1>
        </div>
        <ShieldCheck className="h-6 w-6 text-[#39764d]" />
      </header>
      <main className="mx-auto mt-5 max-w-2xl overflow-hidden rounded-[1.8rem] border border-white/80 bg-white/65 shadow-[0_20px_60px_rgba(38,72,50,.12)] backdrop-blur-2xl">
        <div className="border-b border-[#e7ece5] bg-white/50 px-5 py-4">
          <p className="text-xs leading-5 text-[#6f7c72]">{document.description}</p>
          <p className="mt-2 text-[10px] font-semibold text-[#39764d]">Official website document · Opens securely inside this app</p>
        </div>
        <iframe title={document.title} src={document.url} className="block h-[calc(100dvh-245px)] min-h-[480px] w-full bg-white" referrerPolicy="strict-origin-when-cross-origin" />
        <a href={document.url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 border-t border-[#e7ece5] px-5 py-3 text-xs font-semibold text-[#39764d]">
          <ExternalLink className="h-3.5 w-3.5" /> Open public website version
        </a>
      </main>
      <BottomNav />
    </div>
  );
}
