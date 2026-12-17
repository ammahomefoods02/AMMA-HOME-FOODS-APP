import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import BottomNav from "@/components/BottomNav";

const DOCUMENTS: Record<string, { title: string; pdfUrl: string; description: string }> = {
  terms: {
    title: "Terms & Conditions",
    pdfUrl: "https://www.ammahomepickles.in/legal/Terms-and-Conditions.pdf",
    description: "Terms governing orders, payments and use of Amma Home Foods services.",
  },
  privacy: {
    title: "Privacy Policy",
    pdfUrl: "https://www.ammahomepickles.in/legal/Privacy-Policy.pdf",
    description: "How account, contact, order and payment-related information is handled.",
  },
  "refund-policy": {
    title: "Refund Policy",
    pdfUrl: "https://www.ammahomepickles.in/legal/Cancellation-and-Refund-Policy.pdf",
    description: "Refund requests and the existing returns and refund terms.",
  },
  "cancellation-policy": {
    title: "Cancellation Policy",
    pdfUrl: "https://www.ammahomepickles.in/legal/Cancellation-and-Refund-Policy.pdf",
    description: "Order cancellation requests and the existing cancellation and refund terms.",
  },
};

export default function LegalDocument() {
  const navigate = useNavigate();
  const { policy = "" } = useParams();
  const documentInfo = useMemo(() => DOCUMENTS[policy], [policy]);
  const pageContainerRef = useRef<HTMLDivElement>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const container = pageContainerRef.current;
    if (!container || !documentInfo) return;

    let cancelled = false;
    let loadingTask: { destroy: () => Promise<void> } | undefined;
    container.replaceChildren();
    setLoadState("loading");

    const renderDocument = async () => {
      try {
        // PDF.js renders each official policy page as HTML canvas content in this screen.
        const pdfJsModuleUrl = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs";
        const pdfjs = await import(/* @vite-ignore */ pdfJsModuleUrl);
        pdfjs.GlobalWorkerOptions.workerSrc =
          "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";

        loadingTask = pdfjs.getDocument({ url: documentInfo.pdfUrl });
        const pdf = await loadingTask.promise;
        if (cancelled) return;

        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        const availableWidth = Math.max(container.clientWidth - 24, 280);

        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
          if (cancelled) return;
          const page = await pdf.getPage(pageNumber);
          const baseViewport = page.getViewport({ scale: 1 });
          const scale = Math.min(availableWidth / baseViewport.width, 1.5);
          const viewport = page.getViewport({ scale });
          const canvas = window.document.createElement("canvas");
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Unable to prepare the document viewer.");

          canvas.width = Math.floor(viewport.width * pixelRatio);
          canvas.height = Math.floor(viewport.height * pixelRatio);
          canvas.style.width = `${viewport.width}px`;
          canvas.style.height = `${viewport.height}px`;
          canvas.className = "mx-auto mb-4 block max-w-full rounded-lg bg-white shadow-sm";
          context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
          container.appendChild(canvas);
          await page.render({ canvasContext: context, viewport }).promise;
        }

        if (!cancelled) setLoadState("ready");
      } catch {
        if (!cancelled) setLoadState("error");
      }
    };

    void renderDocument();

    return () => {
      cancelled = true;
      if (loadingTask) void loadingTask.destroy();
      container.replaceChildren();
    };
  }, [documentInfo, reloadKey]);

  if (!documentInfo) {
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
          <h1 className="truncate font-display text-xl font-bold">{documentInfo.title}</h1>
        </div>
        <ShieldCheck className="h-6 w-6 text-[#39764d]" />
      </header>

      <main className="mx-auto mt-5 max-w-2xl rounded-[1.8rem] border border-white/80 bg-white/75 p-4 shadow-[0_20px_60px_rgba(38,72,50,.12)]">
        <p className="mb-4 text-xs leading-5 text-[#6f7c72]">{documentInfo.description}</p>
        {loadState === "loading" && (
          <div className="py-12 text-center text-sm text-[#6f7c72]">Loading document…</div>
        )}
        {loadState === "error" && (
          <div className="py-10 text-center">
            <p className="text-sm font-semibold text-[#293a30]">Unable to display this document.</p>
            <p className="mt-2 text-xs leading-5 text-[#7b857d]">Check your internet connection and try again.</p>
            <button type="button" onClick={() => setReloadKey((value) => value + 1)} className="mt-4 rounded-xl bg-[#1f5b3a] px-5 py-3 text-xs font-semibold text-white">Try again</button>
          </div>
        )}
        <div ref={pageContainerRef} className="max-h-[72dvh] space-y-4 overflow-y-auto rounded-xl bg-[#f1f3ef] p-3" aria-label={documentInfo.title}>
          {loadState === "ready" && <p className="sr-only">Document loaded successfully.</p>}
        </div>
        {loadState === "ready" && <p className="mt-3 text-center text-[10px] text-[#858f88]">End of document</p>}
      </main>
      <BottomNav />
    </div>
  );
}
