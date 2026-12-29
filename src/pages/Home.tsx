import { createPortal } from "react-dom";
import logo from "@/assets/logo.jpg";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Leaf,
  LocateFixed,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  UtensilsCrossed,
  X,
} from "lucide-react";

import type { Product } from "@/data/products";
import { getNewArrivals, getProducts } from "@/services/productsApi";
import { apiJson } from "@/lib/api";
import ProductCard from "@/components/ProductCard";
import BottomNav from "@/components/BottomNav";
import { getUserLocation } from "@/utils/location.tsx";

type HomeSlide = {
  id: string; type: "banner" | "offer"; enabled: boolean; image_url: string;
  badge: string; title: string; subtitle: string; cta_text: string; target_path: string;
};
type HomeContent = {
  enabled: boolean; carousel_enabled: boolean; offers_enabled: boolean;
  new_arrivals_enabled: boolean; new_arrivals_title: string; slides: HomeSlide[];
};
const defaultHomeContent: HomeContent = {
  enabled: true, carousel_enabled: true, offers_enabled: true,
  new_arrivals_enabled: true, new_arrivals_title: "Just Arrived",
  slides: [{
    id: "welcome-banner", type: "banner", enabled: true,
    image_url: "https://www.ammahomepickles.in/logo.jpg",
    badge: "Loved by home-food lovers", title: "Homemade taste, beautifully packed.",
    subtitle: "Authentic Telangana flavours prepared with care.",
    cta_text: "Explore Pickles", target_path: "/pickles"
  }],
};

type SavedAddress = {
  text?: string;
  name?: string;
  address?: string;
  landmark?: string;
  house?: string;
  street?: string;
  city?: string;
  is_default?: boolean;
  state?: string;
  pincode?: string;
};

function addressLabel(address: SavedAddress) {
  if (address.text) return address.text;

  const parts = [
    address.address,
    address.landmark,
    address.house,
    address.street,
    address.city,
    address.state,
    address.pincode,
  ].filter(Boolean);

  return parts.length ? parts.join(", ") : "Saved address";
}

export default function Home() {
  const navigate = useNavigate();

  const [products, setProducts] = useState<Product[]>([]);
  const [newArrivals, setNewArrivals] = useState<Product[]>([]);
  const [homeContent, setHomeContent] = useState<HomeContent>(defaultHomeContent);
  const [activeSlide, setActiveSlide] = useState(0);
  const visibleSlides = homeContent.slides.filter((slide) => slide.enabled && (slide.type !== "offer" || homeContent.offers_enabled));
  const activePromo = visibleSlides[Math.min(activeSlide, Math.max(visibleSlides.length - 1, 0))];

const pickles = products.filter(
  (product) =>
    String(product.category).toLowerCase() === "pickles"
);

const pindiVantalu = products.filter((product) => {
  const category = String(product.category).toLowerCase();

  return (
    category === "pindi-vantalu" ||
    category === "pindi vantalu"
  );
});

const bestSellers = [
  ...pickles.slice(0, 3),
  ...pindiVantalu.slice(0, 2),
];

const categories = [
  {
    id: "pickles",
    name: "Pickles",
    subtitle: "Traditional & bold",
    icon: Leaf,
    path: "/pickles",
    count: pickles.length,
  },
  {
    id: "pindi",
    name: "Pindi Vantalu",
    subtitle: "Crispy homemade snacks",
    icon: UtensilsCrossed,
    path: "/pindi-vantalu",
    count: pindiVantalu.length,
  },
];

  const [locationText, setLocationText] = useState("Detecting location...");
  const [showLocationSheet, setShowLocationSheet] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
  let mounted = true;

  const loadProducts = async () => {
    try {
      const data = await getProducts();

      if (mounted) {
        setProducts(Array.isArray(data) ? data : []);
        const arrivals = await getNewArrivals().catch(() => []);
        if (mounted) setNewArrivals(Array.isArray(arrivals) ? arrivals : []);
      }
    } catch (error) {
      console.error("Failed to load products:", error);

      if (mounted) {
        setProducts([]);
      }
    }
  };

  void loadProducts();

  return () => {
    mounted = false;
  };
}, []);

  useEffect(() => {
    let mounted = true;
    apiJson<HomeContent>("/home-content")
      .then((data) => {
        if (mounted) setHomeContent({ ...defaultHomeContent, ...data, slides: Array.isArray(data?.slides) ? data.slides : defaultHomeContent.slides });
      })
      .catch((error) => console.error("Failed to load Home content:", error));
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (visibleSlides.length < 2) { setActiveSlide(0); return; }
    const timer = window.setInterval(() => setActiveSlide((current) => (current + 1) % visibleSlides.length), 5000);
    return () => window.clearInterval(timer);
  }, [visibleSlides.length]);

  const detectLocation = async () => {
    setLocating(true);

    try {
      const loc = await getUserLocation();
      const text = `${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)}`;

      setLocationText(text);

      localStorage.setItem(
        "selected_address",
        JSON.stringify({ text, lat: loc.lat, lng: loc.lng })
      );

      setShowLocationSheet(false);
    } catch {
      setLocationText("Enable location");
      setShowLocationSheet(true);
    } finally {
      setLocating(false);
    }
  };

  useEffect(() => {
    const savedAddress = localStorage.getItem("selected_address");

    if (!savedAddress) {
      setShowLocationSheet(true);
    } else {
      try {
        const parsed = JSON.parse(savedAddress) as SavedAddress;
        setLocationText(addressLabel(parsed));
      } catch {
        setLocationText("Saved location");
      }
    }

    // The server is the source of truth for saved delivery addresses.
    // Local storage is only a display cache and must not hide newer server data.
    void apiJson<unknown>("/addresses")
      .then((data) => {
        const serverAddresses = Array.isArray(data) ? data as SavedAddress[] : [];
        setSavedAddresses(serverAddresses);
        localStorage.setItem("saved_addresses", JSON.stringify(serverAddresses));
        const preferred = serverAddresses.find((item) => item.is_default) || serverAddresses[0];
        if (preferred) {
          const text = addressLabel(preferred);
          setLocationText(text);
          localStorage.setItem("selected_address", JSON.stringify({ ...preferred, text }));
          setShowLocationSheet(false);
        }
      })
      .catch((error) => {
        console.error("Unable to sync Home saved addresses:", error);
        const storedAddresses = localStorage.getItem("saved_addresses");
        if (storedAddresses) {
          try { setSavedAddresses(JSON.parse(storedAddresses)); } catch { setSavedAddresses([]); }
        }
      });

    if (!savedAddress) setShowLocationSheet(true);
  }, []);

  const chooseSavedAddress = (address: SavedAddress) => {
    const text = addressLabel(address);

    localStorage.setItem(
      "selected_address",
      JSON.stringify({ ...address, text })
    );

    setLocationText(text);
    setShowLocationSheet(false);
  };

  return (
    <div className="premium-page min-h-screen bg-[#f8f7f1] pb-32">
      {/* PREMIUM TOP */}
      <section className="gradient-brand safe-top relative overflow-hidden px-4 pb-7 pt-3">
        <div className="pointer-events-none absolute -right-12 -top-10 h-40 w-40 rounded-full bg-[#e5c66f]/15 blur-2xl" />
        <div className="pointer-events-none absolute -left-10 bottom-0 h-32 w-32 rounded-full bg-white/5 blur-2xl" />

        <div className="relative z-10 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowLocationSheet(true)}
            className="min-w-0 flex-1 text-left"
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#e4c97b]">
              Delivering to
            </p>

            <div className="mt-1 flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-[#efd47e]" />
              <p className="truncate text-sm font-semibold text-white">
                {locationText}
              </p>
              <ChevronRight className="h-4 w-4 shrink-0 text-white/55" />
            </div>
          </button>

          <button
            onClick={() => navigate("/profile")}
            className="relative h-11 w-11 shrink-0 overflow-hidden rounded-2xl border border-white/20 bg-white/10 p-1 shadow-lg backdrop-blur-xl active:scale-95"
          >
            <img
              src={logo}
              alt="Profile"
              className="h-full w-full rounded-xl object-cover"
            />
          </button>
        </div>

        <button
          onClick={() => navigate("/search")}
          className="relative mt-4 flex w-full items-center gap-3 overflow-hidden rounded-2xl border border-white/15 bg-white/10 px-4 py-3.5 text-left backdrop-blur-xl active:scale-[0.99]"
        >
          <Search className="h-5 w-5 text-[#efd47e]" />
          <span className="text-sm text-white/70">
            Search pickles, snacks, specials...
          </span>
          <Sparkles className="ml-auto h-4 w-4 text-white/40" />
        </button>

        {homeContent.enabled && homeContent.carousel_enabled && activePromo && (
          <div className="relative mt-4 h-52 overflow-hidden rounded-[1.8rem] border border-white/15 shadow-2xl">
            <img key={activePromo.id} src={activePromo.image_url || logo} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = logo; }} alt={activePromo.title} className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-black/10" />
            <div className="absolute inset-y-0 left-0 flex max-w-[76%] flex-col justify-center p-5">
              {activePromo.badge && <div className="flex w-fit items-center gap-1.5 rounded-full border border-white/15 bg-black/25 px-3 py-1.5 text-[10px] font-semibold text-[#f2d57d] backdrop-blur-xl">
                <Star className="h-3 w-3 fill-current" /> {activePromo.badge}
              </div>}
              <h1 className="mt-3 font-display text-[27px] font-bold leading-[1.05] text-white">{activePromo.title}</h1>
              {activePromo.subtitle && <p className="mt-2 text-[11px] leading-5 text-white/75">{activePromo.subtitle}</p>}
              {activePromo.cta_text && <button onClick={() => navigate(activePromo.target_path || "/pickles")} className="gradient-golden mt-4 w-fit rounded-xl px-4 py-2.5 text-xs font-bold text-[#24402d] shadow-lg active:scale-95">{activePromo.cta_text}</button>}
            </div>
            {visibleSlides.length > 1 && <>
              <button type="button" aria-label="Previous promotion" onClick={() => setActiveSlide((current) => (current - 1 + visibleSlides.length) % visibleSlides.length)} className="absolute right-12 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur"><ChevronLeft className="h-4 w-4" /></button>
              <button type="button" aria-label="Next promotion" onClick={() => setActiveSlide((current) => (current + 1) % visibleSlides.length)} className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur"><ChevronRight className="h-4 w-4" /></button>
              <div className="absolute bottom-3 right-4 flex items-center gap-1.5">{visibleSlides.map((slide, index) => <button key={slide.id} type="button" aria-label={`Show slide ${index + 1}`} onClick={() => setActiveSlide(index)} className={index === activeSlide ? "h-1.5 w-5 rounded-full bg-[#f1d47d]" : "h-1.5 w-1.5 rounded-full bg-white/65"} />)}</div>
            </>}
          </div>
        )}
      </section>

      {/* CONTENT */}
      <main className="-mt-1 rounded-t-[2rem] bg-[#f8f7f1] px-4 pt-6">
        <div className="mb-3 flex items-end justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#b57d26]">
              Explore
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#26372d]">
              Shop by category
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {categories.map((cat) => {
            const Icon = cat.icon;

            return (
              <button
                key={cat.id}
                onClick={() => navigate(cat.path)}
                className="premium-card premium-press group rounded-[1.6rem] p-4 text-left"
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#eaf2e8] text-[#2f6945]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#a3aaa5]" />
                </div>

                <p className="mt-4 font-display text-lg font-bold text-[#2a3c31]">
                  {cat.name}
                </p>
                <p className="mt-1 text-[10px] leading-4 text-[#7b857d]">
                  {cat.subtitle}
                </p>
                <p className="mt-3 text-[10px] font-semibold uppercase tracking-wider text-[#b57d26]">
                  {cat.count} items
                </p>
              </button>
            );
          })}
        </div>

        {/* BEST SELLERS */}
        <section className="mt-8">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Flame className="h-5 w-5 text-[#d8892d]" />
                <h2 className="font-display text-2xl font-bold text-[#26372d]">
                  Best sellers
                </h2>
              </div>
              <p className="mt-1 text-[11px] text-[#849087]">
                Customer favourites this week
              </p>
            </div>
          </div>

          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 hide-scrollbar">
            {bestSellers.map((product) => (
              <div key={product.id} className="min-w-[174px] max-w-[174px]">
                <ProductCard product={product} />
              </div>
            ))}
          </div>
        </section>

        {homeContent.enabled && homeContent.new_arrivals_enabled && newArrivals.length > 0 && (
          <section className="mt-8">
            <div className="mb-3 flex items-end justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b57d26]">Fresh additions</p>
                <h2 className="mt-1 font-display text-2xl font-bold text-[#26372d]">{homeContent.new_arrivals_title || "Just Arrived"}</h2>
                <p className="mt-1 text-[11px] text-[#849087]">Discover the latest additions to our kitchen.</p>
              </div>
            </div>
            <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 hide-scrollbar">
              {newArrivals.map((product) => <div key={product.id} className="min-w-[174px] max-w-[174px]"><ProductCard product={product} /></div>)}
            </div>
          </section>
        )}

        {/* PICKLES */}
        <section className="mt-8">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b57d26]">
                Traditional collection
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#26372d]">
                Pickles
              </h2>
            </div>

            <button
              onClick={() => navigate("/pickles")}
              className="rounded-full bg-[#e9f1e7] px-3 py-1.5 text-[10px] font-bold text-[#2f6945]"
            >
              View all
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {pickles.slice(0, 4).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>

        {/* PINDI VANTALU */}
        <section className="mt-8">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b57d26]">
                Homemade snacks
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#26372d]">
                Pindi Vantalu
              </h2>
            </div>

            <button
              onClick={() => navigate("/pindi-vantalu")}
              className="rounded-full bg-[#e9f1e7] px-3 py-1.5 text-[10px] font-bold text-[#2f6945]"
            >
              View all
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {pindiVantalu.slice(0, 4).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>

        {/* TRUST STRIP */}
        <section className="mt-8 rounded-[1.7rem] border border-[#e2e8df] bg-[#edf4ea] p-4">
          <div className="grid grid-cols-3 divide-x divide-[#d8e2d6]">
            {[
              { icon: Leaf, title: "Natural", text: "Fresh ingredients" },
              { icon: ShieldCheck, title: "Hygienic", text: "Prepared safely" },
              { icon: Sparkles, title: "Homemade", text: "Made with care" },
            ].map((item) => {
              const Icon = item.icon;

              return (
                <div key={item.title} className="px-2 text-center">
                  <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#39764d] shadow-sm">
                    <Icon className="h-4 w-4" />
                  </div>
                  <p className="mt-2 text-[10px] font-bold text-[#33463a]">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[8px] text-[#839087]">{item.text}</p>
                </div>
              );
            })}
          </div>
        </section>
      </main>


      {/* LOCATION SHEET */}
      {showLocationSheet && createPortal(
        <div className="premium-backdrop fixed inset-0 z-[90] flex items-end justify-center bg-black/35 px-3 pt-4">
          <div className="premium-sheet safe-bottom mb-2 max-h-[min(82dvh,640px)] w-full max-w-md overflow-y-auto rounded-[2rem] border border-white bg-[#fbfaf6] p-5 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#b57d26]">
                  Delivery location
                </p>
                <h3 className="mt-1 font-display text-2xl font-bold text-[#293a30]">
                  Where should we deliver?
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setShowLocationSheet(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#eef1ec] text-[#657169]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => void detectLocation()}
              disabled={locating}
              className="mt-5 flex w-full items-center gap-3 rounded-2xl bg-[#1f5b3a] p-4 text-left text-white shadow-lg disabled:opacity-60"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/12">
                <LocateFixed className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold">
                  {locating ? "Detecting location..." : "Use current location"}
                </p>
                <p className="mt-0.5 text-[10px] text-white/60">
                  Fastest way to set your delivery point
                </p>
              </div>
            </button>

            {savedAddresses.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8b948e]">
                  Saved addresses
                </p>

                <div className="max-h-44 space-y-2 overflow-y-auto">
                  {savedAddresses.map((address, index) => (
                    <button
                      key={`${addressLabel(address)}-${index}`}
                      type="button"
                      onClick={() => chooseSavedAddress(address)}
                      className="flex w-full items-start gap-3 rounded-2xl border border-[#e0e6de] bg-white p-3 text-left"
                    >
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#39764d]" />
                      <span className="text-xs leading-5 text-[#5f6c63]">
                        {addressLabel(address)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => navigate("/addresses")}
              className="mt-4 w-full rounded-2xl border border-[#dce4db] bg-white py-3 text-sm font-semibold text-[#39764d]"
            >
              Manage saved addresses
            </button>
          </div>
        </div>,
        document.body
      )}

      <BottomNav />
    </div>
  );
}

