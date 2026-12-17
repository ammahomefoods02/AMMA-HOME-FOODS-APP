import { useEffect, useState } from "react";
import { apiJson } from "@/lib/api";
import { Plus, Trash2, Save, RefreshCw, Image as ImageIcon } from "lucide-react";

type HomeSlide = {
  id: string;
  type: "banner" | "offer";
  enabled: boolean;
  image_url: string;
  badge: string;
  title: string;
  subtitle: string;
  cta_text: string;
  target_path: string;
};

type HomeContent = {
  enabled: boolean;
  carousel_enabled: boolean;
  offers_enabled: boolean;
  new_arrivals_enabled: boolean;
  new_arrivals_title: string;
  slides: HomeSlide[];
};

const defaultContent: HomeContent = {
  enabled: true,
  carousel_enabled: true,
  offers_enabled: true,
  new_arrivals_enabled: true,
  new_arrivals_title: "Just Arrived",
  slides: [{
    id: "welcome-banner",
    type: "banner",
    enabled: true,
    image_url: "https://www.ammahomepickles.in/assets/hero-pickles-BoanxIPh.jpg",
    badge: "Loved by home-food lovers",
    title: "Homemade taste, beautifully packed.",
    subtitle: "Authentic Telangana flavours prepared with care.",
    cta_text: "Explore Pickles",
    target_path: "/pickles",
  }],
};

const fieldStyle: React.CSSProperties = {
  width: "100%",
  padding: "11px 12px",
  border: "1px solid #dfe5de",
  borderRadius: 10,
  background: "#fff",
  color: "#26372d",
  fontSize: 13,
};

function Toggle({ label, checked, onChange, hint }: {
  label: string; checked: boolean; onChange: (value: boolean) => void; hint: string;
}) {
  return (
    <label style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: 14, border: "1px solid #e3e9e1", borderRadius: 14, background: "#fff", cursor: "pointer" }}>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} style={{ marginTop: 3 }} />
      <span><strong style={{ display: "block", color: "#26372d", fontSize: 13 }}>{label}</strong><small style={{ display: "block", marginTop: 4, color: "#748078", lineHeight: 1.5 }}>{hint}</small></span>
    </label>
  );
}

export default function HomePromotionsAdmin() {
  const [content, setContent] = useState<HomeContent>(defaultContent);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    apiJson<HomeContent>("/admin/home-content")
      .then((data) => { if (active) setContent({ ...defaultContent, ...data, slides: Array.isArray(data?.slides) ? data.slides : defaultContent.slides }); })
      .catch((error) => { if (active) setMessage(error instanceof Error ? error.message : "Unable to load Home content."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const update = <K extends keyof HomeContent,>(key: K, value: HomeContent[K]) => setContent((current) => ({ ...current, [key]: value }));
  const updateSlide = <K extends keyof HomeSlide,>(index: number, key: K, value: HomeSlide[K]) => {
    setContent((current) => ({ ...current, slides: current.slides.map((slide, i) => i === index ? { ...slide, [key]: value } : slide) }));
  };
  const addSlide = () => {
    if (content.slides.length >= 12) { setMessage("You can add up to 12 slides."); return; }
    setContent((current) => ({ ...current, slides: [...current.slides, {
      id: `home-slide-${Date.now()}`, type: "offer", enabled: true, image_url: "",
      badge: "Special offer", title: "Add your offer title", subtitle: "Add offer details here.",
      cta_text: "Shop now", target_path: "/pickles",
    }] }));
  };
  const save = async () => {
    setSaving(true); setMessage("");
    try {
      const saved = await apiJson<HomeContent>("/admin/home-content", { method: "PUT", body: JSON.stringify(content) });
      setContent({ ...defaultContent, ...saved, slides: Array.isArray(saved?.slides) ? saved.slides : [] });
      setMessage("Home screen content saved. Changes will appear in the app after refresh.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save Home content.");
    } finally { setSaving(false); }
  };

  if (loading) return <section className="accountcard" style={{ padding: 24 }}>Loading Home content settings…</section>;

  return (
    <section className="accountcard">
      <div className="sectionbar">
        <div><h2>Home Screen Content</h2><small>Manage the rotating Home banner, offers and newly arrived products.</small></div>
      </div>
      <div style={{ padding: 20, display: "grid", gap: 18 }}>
        <div style={{ display: "grid", gap: 10 }}>
          <Toggle label="Enable Home promotional content" checked={content.enabled} onChange={(v) => update("enabled", v)} hint="Master switch for the promotional carousel and New Arrivals section." />
          <Toggle label="Enable rotating image carousel" checked={content.carousel_enabled} onChange={(v) => update("carousel_enabled", v)} hint="Show rotating banners in the existing Homemade taste area." />
          <Toggle label="Show offer slides" checked={content.offers_enabled} onChange={(v) => update("offers_enabled", v)} hint="Allow slides marked as Special Offer to appear in the carousel." />
          <Toggle label="Show New Arrivals section" checked={content.new_arrivals_enabled} onChange={(v) => update("new_arrivals_enabled", v)} hint="Display the latest active products from the catalogue on Home." />
        </div>

        <div>
          <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 7, color: "#26372d" }}>New Arrivals heading</label>
          <input style={fieldStyle} value={content.new_arrivals_title} maxLength={60} onChange={(e) => update("new_arrivals_title", e.target.value)} placeholder="Just Arrived" />
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <div><h3 style={{ margin: 0, color: "#26372d" }}>Carousel slides</h3><small style={{ color: "#748078" }}>Add image URLs, offer copy and a button destination. Maximum 12 slides.</small></div>
          <button type="button" onClick={addSlide} className="dashboard-primary-btn" style={{ display: "inline-flex", alignItems: "center", gap: 7 }}><Plus size={16} /> Add slide</button>
        </div>

        {content.slides.map((slide, index) => (
          <article key={slide.id} style={{ border: "1px solid #e2e8df", borderRadius: 16, padding: 15, background: "#fbfcfa", display: "grid", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <strong style={{ color: "#26372d" }}>Slide {index + 1}</strong>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12 }}><input type="checkbox" checked={slide.enabled} onChange={(e) => updateSlide(index, "enabled", e.target.checked)} /> Visible</label>
                <button type="button" aria-label={`Remove slide ${index + 1}`} onClick={() => update("slides", content.slides.filter((_, i) => i !== index))} style={{ border: 0, background: "#fff0ed", color: "#a23c2e", borderRadius: 9, padding: 8 }}><Trash2 size={15} /></button>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 10 }}>
              <label style={{ fontSize: 12, fontWeight: 600 }}>Slide type
                <select style={fieldStyle} value={slide.type} onChange={(e) => updateSlide(index, "type", e.target.value as HomeSlide["type"])}><option value="banner">Brand banner</option><option value="offer">Special offer</option></select>
              </label>
              <label style={{ fontSize: 12, fontWeight: 600 }}>Badge text
                <input style={fieldStyle} value={slide.badge} maxLength={60} onChange={(e) => updateSlide(index, "badge", e.target.value)} placeholder="Christmas Special" />
              </label>
            </div>
            <label style={{ fontSize: 12, fontWeight: 600 }}>Image URL
              <input style={fieldStyle} value={slide.image_url} onChange={(e) => updateSlide(index, "image_url", e.target.value)} placeholder="https://…/banner-image.jpg" />
            </label>
            {slide.image_url.startsWith("https://") || slide.image_url.startsWith("http://") ? <img src={slide.image_url} alt="" style={{ width: "100%", maxHeight: 170, objectFit: "cover", borderRadius: 12, background: "#eef1ec" }} /> : <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#879188", fontSize: 12 }}><ImageIcon size={16} /> Add a valid image URL to preview this slide.</div>}
            <label style={{ fontSize: 12, fontWeight: 600 }}>Main heading
              <input style={fieldStyle} value={slide.title} maxLength={90} onChange={(e) => updateSlide(index, "title", e.target.value)} />
            </label>
            <label style={{ fontSize: 12, fontWeight: 600 }}>Description
              <textarea style={{ ...fieldStyle, minHeight: 70, resize: "vertical" }} value={slide.subtitle} maxLength={180} onChange={(e) => updateSlide(index, "subtitle", e.target.value)} />
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10 }}>
              <label style={{ fontSize: 12, fontWeight: 600 }}>Button label
                <input style={fieldStyle} value={slide.cta_text} maxLength={32} onChange={(e) => updateSlide(index, "cta_text", e.target.value)} />
              </label>
              <label style={{ fontSize: 12, fontWeight: 600 }}>App destination
                <select style={fieldStyle} value={slide.target_path} onChange={(e) => updateSlide(index, "target_path", e.target.value)}>
                  <option value="/pickles">Pickles</option><option value="/pindi-vantalu">Pindi Vantalu</option><option value="/home">Home</option><option value="/search">Search</option>
                </select>
              </label>
            </div>
          </article>
        ))}

        {message && <p role="status" style={{ margin: 0, padding: 12, borderRadius: 10, background: message.includes("saved") ? "#edf6ed" : "#fff4e8", color: message.includes("saved") ? "#28633b" : "#8a5421", fontSize: 13 }}>{message}</p>}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="dashboard-primary-btn" disabled={saving} onClick={() => void save()} style={{ display: "inline-flex", alignItems: "center", gap: 8, opacity: saving ? .65 : 1 }}><Save size={16} /> {saving ? "Saving…" : "Save Home Content"}</button>
          <button type="button" onClick={() => { setLoading(true); setMessage(""); apiJson<HomeContent>("/admin/home-content").then((data) => setContent({ ...defaultContent, ...data, slides: Array.isArray(data?.slides) ? data.slides : [] })).catch((e) => setMessage(e.message || "Refresh failed.")).finally(() => setLoading(false)); }} style={{ border: "1px solid #dfe5de", borderRadius: 10, background: "#fff", padding: "10px 14px", color: "#526158", display: "inline-flex", alignItems: "center", gap: 7 }}><RefreshCw size={15} /> Reload</button>
        </div>
      </div>
    </section>
  );
}
