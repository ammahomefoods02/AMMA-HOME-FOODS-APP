import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Search as SearchIcon,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import type { Product } from "@/data/products";
import { getProducts } from "@/services/productsApi";
import ProductCard from "@/components/ProductCard";
import BottomNav from "@/components/BottomNav";

const suggestions = ["Mango", "Chicken", "Mutton", "Murukulu", "Sweet"];

export default function Search() {
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
  let mounted = true;

  const loadProducts = async () => {
    try {
      setLoading(true);

      const data = await getProducts();

      if (mounted) {
        setProducts(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error("Failed to load search products:", error);

      if (mounted) {
        setProducts([]);
      }
    } finally {
      if (mounted) {
        setLoading(false);
      }
    }
  };

  void loadProducts();

  return () => {
    mounted = false;
  };
}, []);

  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    if (!normalized) {
      return [];
    }


    return products.filter(
      (product) =>
        product.name.toLowerCase().includes(normalized) ||
        product.subtitle.toLowerCase().includes(normalized) ||
        product.tags.some((tag) => tag.toLowerCase().includes(normalized))
    );
  }, [query, products]);

  return (
    <div className="min-h-screen bg-[#f8f7f1] pb-28">
      <header className="gradient-brand safe-top relative overflow-hidden rounded-b-[2rem] px-4 pb-6 pt-3">
        <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-[#e5c66f]/15 blur-2xl" />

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
              Find favourites
            </p>
            <h1 className="font-display text-2xl font-bold text-white">
              Search
            </h1>
          </div>
        </div>

        <div className="relative z-10 mt-5 flex items-center gap-3 rounded-2xl border border-white/15 bg-white/95 px-4 shadow-lg">
          <SearchIcon className="h-5 w-5 shrink-0 text-[#39764d]" />

          <input
            autoFocus
            className="min-h-[54px] w-full bg-transparent text-sm text-[#293a30] outline-none placeholder:text-[#99a19b]"
            placeholder="Search pickles, snacks..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />

          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#eef2ed] text-[#718078]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      <main className="px-4 pt-5">
        {!query.trim() && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="rounded-[1.8rem] border border-white bg-white/82 p-5 shadow-[0_14px_40px_rgba(38,72,50,0.07)]">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#edf4ec] text-[#39764d]">
                <SearchIcon className="h-6 w-6" />
              </div>

              <h2 className="mt-4 font-display text-2xl font-bold text-[#293a30]">
                What are you craving?
              </h2>

              <p className="mt-2 text-xs leading-5 text-[#7f8982]">
                Search our homemade pickles, snacks and traditional favourites.
              </p>
            </div>

            <section className="mt-6">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#b57d26]" />
                <h3 className="font-display text-lg font-bold text-[#2b3d32]">
                  Popular searches
                </h3>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {suggestions.map((suggestion, index) => (
                  <motion.button
                    key={suggestion}
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: index * 0.05 }}
                    whileTap={{ scale: 0.94 }}
                    type="button"
                    onClick={() => setQuery(suggestion)}
                    className="rounded-full border border-[#dce5db] bg-white px-4 py-2 text-xs font-semibold text-[#39764d] shadow-sm"
                  >
                    {suggestion}
                  </motion.button>
                ))}
              </div>
            </section>

            <div className="mt-6 flex items-center gap-2 rounded-2xl border border-[#dfe7de] bg-[#edf4ea] p-4">
              <Sparkles className="h-5 w-5 shrink-0 text-[#b57d26]" />
              <p className="text-[10px] leading-5 text-[#748078]">
                Tip: You can search by product name, flavour or category tag.
              </p>
            </div>
          </motion.section>
        )}

        {query.trim() && (
          <div className="mb-4 flex items-end justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b57d26]">
                Search results
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#293a30]">
                {results.length} match{results.length === 1 ? "" : "es"}
              </h2>
            </div>

            <span className="max-w-[140px] truncate rounded-full bg-[#edf4ec] px-3 py-1.5 text-[9px] font-semibold text-[#39764d]">
              “{query}”
            </span>
          </div>
        )}

        <AnimatePresence mode="popLayout">
          {query.trim() && !loading && results.length === 0 && (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="rounded-[1.8rem] border border-dashed border-[#dce4dc] bg-white/70 px-6 py-12 text-center"
            >
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#edf4ec] text-[#7d9183]">
                <SearchIcon className="h-7 w-7" />
              </div>

              <h3 className="mt-4 font-display text-xl font-bold text-[#293a30]">
                No products found
              </h3>

              <p className="mt-2 text-xs leading-5 text-[#7f8982]">
                Try a different product name or browse the menu.
              </p>

              <button
                type="button"
                onClick={() => navigate("/menu")}
                className="mt-5 rounded-2xl bg-[#1f5b3a] px-6 py-3 text-xs font-semibold text-white"
              >
                Browse Menu
              </button>
            </motion.div>
          )}

          {!loading && results.length > 0 && (
            <motion.div
              key="results"
              layout
              className="grid grid-cols-2 gap-3"
            >
              {results.map((product, index) => (
                <motion.div
                  layout
                  key={product.id}
                  initial={{ opacity: 0, y: 12, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ delay: Math.min(index * 0.035, 0.2) }}
                >
                  <ProductCard product={product} />
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <BottomNav />
    </div>
  );
}
