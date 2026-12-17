import { ArrowLeft, ExternalLink, FileText } from "lucide-react";
import { useNavigate } from "react-router-dom";
import BottomNav from "@/components/BottomNav";

type PolicyDocumentProps = { policy: "refund" | "shipping" };

const documents = {
  refund: {
    title: "Refund & Cancellation Policy",
    url: "https://www.ammahomepickles.in/legal/Cancellation-and-Refund-Policy.pdf",
  },
  shipping: {
    title: "Shipping & Delivery Policy",
    url: "https://www.ammahomepickles.in/legal/Shipping-and-Delivery-Policy.pdf",
  },
};

export default function PolicyDocument({ policy }: PolicyDocumentProps) {
  const navigate = useNavigate();
  const document = documents[policy];
  const viewerUrl = "https://docs.google.com/gview?embedded=1&url=" + encodeURIComponent(document.url);

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f7f1] pb-28">
      <header className="gradient-brand safe-top px-4 pb-5 pt-5 text-white">
        <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-2 text-sm text-white/80">
          <ArrowLeft className="h-4 w-4" /> Back to Profile
        </button>
        <h1 className="mt-4 font-display text-2xl font-bold">{document.title}</h1>
        <p className="mt-1 text-xs text-white/70">Official Amma Home Foods policy document</p>
      </header>

      <main className="flex flex-1 flex-col px-3 py-4">
        <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-[#e6eadf] bg-white p-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#31453a]">
            <FileText className="h-5 w-5 text-[#39764d]" />
            {document.title}
          </div>
          <a href={document.url} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#39764d]">
            Open PDF <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
        <iframe
          title={document.title}
          src={viewerUrl}
          className="min-h-[65vh] w-full flex-1 rounded-2xl border border-[#e6eadf] bg-white"
          loading="lazy"
        />
        <p className="px-2 pt-3 text-center text-xs text-[#7b857d]">
          If the document does not appear, use Open PDF above.
        </p>
      </main>
      <BottomNav />
    </div>
  );
}
