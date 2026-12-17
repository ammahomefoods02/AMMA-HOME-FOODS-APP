import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, CalendarDays, Tag } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import { apiJson } from "@/lib/api";
import { formatISTDateTime } from "@/lib/dateTime";

type Campaign = {
  _id?: string;
  name?: string;
  event?: string;
  announcement?: string;
  eyebrow?: string;
  hero_title?: string;
  hero_subtitle?: string;
  offer_text?: string;
  hero_image?: string;
  cta_text?: string;
  cta_link?: string;
  featured_category?: string;
  start_at?: string;
  end_at?: string;
  theme?: string;
};

function safeInternalPath(value: string | undefined): string {
  if (!value) return "/home";
  try {
    const url = new URL(value, "https://www.ammahomepickles.in");
    if (!["ammahomepickles.in", "www.ammahomepickles.in"].includes(url.hostname)) {
      return "/home";
    }
    const path = url.pathname;
    if (path === "/pickles" || path === "/pindi-vantalu" || path === "/home") return path;
    if (/^\/product\/[a-zA-Z0-9_-]+$/.test(path)) return path;
    return "/home";
  } catch {
    return "/home";
  }
}

export default function CampaignLanding() {
  const { campaignId = "" } = useParams();
  const navigate = useNavigate();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    apiJson<Campaign>(`/campaigns/${encodeURIComponent(campaignId)}/public`)
      .then((data) => {
        if (active) setCampaign(data);
      })
      .catch((reason) => {
        if (active) setError(reason instanceof Error ? reason.message : "This campaign is unavailable.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [campaignId]);

  const imageUrl = campaign?.hero_image && /^https:\/\//i.test(campaign.hero_image)
    ? campaign.hero_image
    : "";

  return (
    <div className="min-h-[100dvh] bg-[#f8f7f1] pb-24">
      <header className="bg-[#173e2a] px-4 pb-5 pt-5 text-white">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/20 px-3 text-xs font-semibold"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#efd47e]">
          Amma Home Foods · Special Campaign
        </p>
        <h1 className="mt-2 font-display text-2xl font-bold">
          {campaign?.hero_title || campaign?.name || "Special Offer"}
        </h1>
        {campaign?.hero_subtitle && (
          <p className="mt-2 text-sm leading-6 text-white/75">{campaign.hero_subtitle}</p>
        )}
      </header>

      <main className="px-4 pt-5">
        {loading ? (
          <div className="rounded-2xl bg-white p-6 text-center text-sm text-[#657268]">Loading campaign…</div>
        ) : error || !campaign ? (
          <div className="rounded-2xl border border-[#e2e8df] bg-white p-6 text-center">
            <h2 className="font-semibold text-[#293a30]">Campaign unavailable</h2>
            <p className="mt-2 text-sm text-[#657268]">{error || "This offer may have ended."}</p>
            <button onClick={() => navigate("/home")} className="mt-4 rounded-xl bg-[#1f5b3a] px-5 py-3 text-sm font-semibold text-white">
              Browse Amma Home Foods
            </button>
          </div>
        ) : (
          <article className="overflow-hidden rounded-[1.6rem] border border-[#e2e8df] bg-white shadow-sm">
            {imageUrl ? (
              <img src={imageUrl} alt={campaign.hero_title || campaign.name || "Amma Home Foods offer"} className="aspect-[16/9] w-full object-cover" />
            ) : (
              <div className="flex aspect-[16/9] items-center justify-center bg-gradient-to-br from-[#1f5b3a] to-[#b57d26] text-center text-white">
                <div className="px-6">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em]">{campaign.eyebrow || "Amma Home Foods"}</p>
                  <p className="mt-2 font-display text-3xl font-bold">{campaign.hero_title || campaign.name}</p>
                </div>
              </div>
            )}
            <div className="p-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#b57d26]">
                {campaign.eyebrow || campaign.event || "Limited-time offer"}
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#293a30]">
                {campaign.hero_title || campaign.name || "Special Offer"}
              </h2>
              {campaign.announcement && <p className="mt-3 text-sm leading-6 text-[#657268]">{campaign.announcement}</p>}
              {campaign.offer_text && (
                <div className="mt-4 rounded-2xl border border-[#eadcb9] bg-[#fbf5e7] p-4">
                  <div className="flex items-center gap-2 text-[#8b6425]">
                    <Tag className="h-4 w-4" />
                    <span className="text-xs font-bold uppercase tracking-wide">Offer details</span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-[#465348]">{campaign.offer_text}</p>
                </div>
              )}
              {(campaign.start_at || campaign.end_at) && (
                <div className="mt-4 flex items-start gap-2 text-xs text-[#7b857d]">
                  <CalendarDays className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {campaign.start_at ? `Starts: ${formatISTDateTime(campaign.start_at)}` : ""}
                    {campaign.start_at && campaign.end_at ? " · " : ""}
                    {campaign.end_at ? `Ends: ${formatISTDateTime(campaign.end_at)}` : ""}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => navigate(safeInternalPath(campaign.cta_link))}
                className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1f5b3a] px-5 text-sm font-bold text-white shadow-lg active:scale-[0.99]"
              >
                {campaign.cta_text || "Shop Amma Home Foods"} <ArrowRight className="h-4 w-4" />
              </button>
              {campaign.featured_category && (
                <p className="mt-3 text-center text-[11px] text-[#7b857d]">Featured collection: {campaign.featured_category}</p>
              )}
            </div>
          </article>
        )}
      </main>
      <BottomNav />
    </div>
  );
}
