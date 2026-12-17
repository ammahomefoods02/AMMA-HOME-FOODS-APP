import { ArrowLeft, FileText, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import BottomNav from "@/components/BottomNav";

type PolicyDocumentProps = { policy: "refund" | "shipping" };

const documents = {
  refund: {
    title: "Refund & Cancellation Policy",
    subtitle: "Cancellations, refunds and order support",
    url: "https://www.ammahomepickles.in/legal/Cancellation-and-Refund-Policy.pdf",
  },
  shipping: {
    title: "Shipping & Delivery Policy",
    subtitle: "Shipping, dispatch and delivery information",
    url: "https://www.ammahomepickles.in/legal/Shipping-and-Delivery-Policy.pdf",
  },
};

export default function PolicyDocument({ policy }: PolicyDocumentProps) {
  const navigate = useNavigate();
  const document = documents[policy];

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-[#f5f7f1] pb-28">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,_rgba(203,177,103,0.24),_transparent_68%)]" />

      <header className="gradient-brand safe-top relative overflow-hidden px-5 pb-8 pt-5 text-white">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-sm font-medium text-white/90 backdrop-blur-xl transition hover:bg-white/15"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        <div className="mt-6 flex items-start gap-3">
          <div className="mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 shadow-inner backdrop-blur-xl">
            <FileText className="h-5 w-5 text-[#f0d58e]" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#f0d58e]">Amma Home Foods · Information</p>
            <h1 className="mt-1 font-display text-[1.65rem] font-bold leading-tight">{document.title}</h1>
            <p className="mt-2 text-xs leading-5 text-white/75">{document.subtitle}</p>
          </div>
        </div>
      </header>

      <main className="relative flex flex-1 flex-col px-4 pt-5">
        <div className="glass premium-shadow rounded-[1.65rem] p-3">
          <div className="mb-3 flex items-center gap-3 rounded-2xl bg-white/65 px-3 py-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e9f1e8] text-[#286342]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#294333]">Official policy document</p>
              <p className="mt-0.5 text-[11px] text-[#718074]">Amma Home Foods · Read below</p>
            </div>
            <span className="ml-auto rounded-full border border-[#dce8d9] bg-[#f5faf2] px-2.5 py-1 text-[10px] font-semibold text-[#39764d]">Policy</span>
          </div>

          <div className="overflow-hidden rounded-[1.15rem] border border-white/90 bg-white shadow-[0_8px_28px_rgba(33,73,47,0.08)]">
            <iframe
              title={document.title}
              src={document.url}
              className="block h-[68vh] min-h-[520px] w-full bg-white"
              loading="eager"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
          <p className="px-2 pb-1 pt-3 text-center text-[10px] leading-4 text-[#778378]">
            The policy is displayed within the Amma Home Foods app.
          </p>
        </div>
      </main>

      <BottomNav />
    </div>
  );
}
