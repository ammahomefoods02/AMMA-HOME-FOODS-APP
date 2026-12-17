import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Loader2,
  Package,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";

import type { Product } from "@/data/products";
import { getProducts } from "@/services/productsApi";
import ProductCard from "@/components/ProductCard";
import BottomNav from "@/components/BottomNav";

export default function CategoryPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState("");

  const isPickles = location.pathname === "/pickles";

  const categoryName = isPickles
    ? "Pickles"
    : "Pindi Vantalu";

  const title = isPickles
    ? "Homemade Pickles"
    : "Traditional Pindi Vantalu";

  const subtitle = isPickles
    ? "Bold, authentic flavours prepared with traditional homemade recipes."
    : "Fresh, crispy traditional snacks prepared with care.";

  const badge = isPickles
    ? "SIGNATURE PICKLE COLLECTION"
    : "TRADITIONAL SNACK COLLECTION";

  useEffect(() => {
    let mounted = true;

    const loadProducts = async () => {
      try {
        setLoading(true);
        setLoadError(false);

        const data = await getProducts();

        if (mounted) {
          setProducts(
            Array.isArray(data)
              ? data
              : []
          );
        }
      } catch (error) {
        console.error(
          "Failed to load category products:",
          error
        );

        if (mounted) {
          setProducts([]);
          setLoadError(true);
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

  const categoryProducts = useMemo(() => {
    return products.filter((product) => {
      const category = String(
        product.category
      )
        .trim()
        .toLowerCase();

      if (isPickles) {
        return category === "pickles";
      }

      return (
        category === "pindi vantalu" ||
        category === "pindi-vantalu"
      );
    });
  }, [products, isPickles]);

  const filteredProducts = useMemo(() => {
    const query = search
      .trim()
      .toLowerCase();

    if (!query) {
      return categoryProducts;
    }

    return categoryProducts.filter(
      (product) => {
        const name = String(
          product.name ?? ""
        ).toLowerCase();

        const subtitleText = String(
          product.subtitle ?? ""
        ).toLowerCase();

        const tags = Array.isArray(
          product.tags
        )
          ? product.tags
              .join(" ")
              .toLowerCase()
          : "";

        return (
          name.includes(query) ||
          subtitleText.includes(query) ||
          tags.includes(query)
        );
      }
    );
  }, [categoryProducts, search]);

  return (
    <div className="premium-page min-h-screen bg-[#fffaf4] pb-28 overflow-x-hidden">

      {/* PREMIUM HERO */}
      <section className="relative overflow-hidden rounded-b-[38px] bg-gradient-to-br from-[#3d190f] via-[#71351d] to-[#b76728] px-5 pt-5 pb-8 safe-top shadow-[0_20px_50px_rgba(77,35,18,0.25)]">

        <motion.div
          className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#ffd06c]/20 blur-3xl"
          animate={{
            scale: [1, 1.18, 1],
          }}
          transition={{
            duration: 5,
            repeat: Infinity,
          }}
        />

        <motion.div
          className="absolute -bottom-20 -left-16 h-48 w-48 rounded-full bg-orange-300/10 blur-3xl"
          animate={{
            scale: [1.15, 1, 1.15],
          }}
          transition={{
            duration: 6,
            repeat: Infinity,
          }}
        />

        <div className="relative z-10">

          {/* TOP BAR */}
          <div className="flex items-center justify-between">

            <button
              type="button"
              onClick={() => navigate(-1)}
              className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/10 text-white backdrop-blur-xl active:scale-95"
              aria-label="Go back"
            >
              <ArrowLeft size={20} />
            </button>

            <div className="rounded-full border border-white/10 bg-white/10 px-3 py-1.5 backdrop-blur-xl">
              <span className="text-[10px] font-bold tracking-[0.12em] text-[#ffe5ae]">
                AMMA HOME FOODS
              </span>
            </div>

          </div>

          <motion.div
            initial={{
              opacity: 0,
              y: 14,
            }}
            animate={{
              opacity: 1,
              y: 0,
            }}
            transition={{
              duration: 0.4,
            }}
            className="mt-7"
          >

            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 backdrop-blur-xl">
              <Sparkles
                size={13}
                className="text-[#ffd36a]"
              />

              <span className="text-[9px] font-bold tracking-[0.14em] text-[#ffe8b5]">
                {badge}
              </span>
            </div>

            <h1 className="mt-4 max-w-[320px] text-[30px] font-extrabold leading-[1.08] tracking-tight text-white">
              {title}
            </h1>

            <p className="mt-3 max-w-[330px] text-[12px] leading-5 text-orange-100/80">
              {subtitle}
            </p>

            <div className="mt-5 inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-black/10 px-3.5 py-2 backdrop-blur-xl">
              <Package
                size={15}
                className="text-[#ffd36a]"
              />

              <span className="text-[11px] font-semibold text-white/90">
                {categoryProducts.length} products available
              </span>
            </div>

          </motion.div>
        </div>
      </section>

      {/* SEARCH */}
      <div className="relative z-20 -mt-4 px-4">

        <div className="flex items-center gap-2 rounded-[22px] border border-[#eadacb] bg-white p-2 shadow-[0_12px_35px_rgba(80,45,25,0.10)]">

          <div className="relative flex-1">

            <Search
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a47b63]"
            />

            <input
              type="search"
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
              placeholder={`Search ${categoryName.toLowerCase()}...`}
              className="h-11 w-full rounded-2xl bg-[#fff9f3] pl-10 pr-4 text-xs font-medium text-[#32190f] outline-none placeholder:text-[#a98d7c]"
            />

          </div>

          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#6c341d] text-white">
            <SlidersHorizontal size={17} />
          </div>

        </div>
      </div>

      {/* CONTENT */}
      <main className="px-4 pt-7">

        <div className="mb-4 flex items-end justify-between">

          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#c17830]">
              Freshly Prepared
            </p>

            <h2 className="mt-1 text-xl font-extrabold text-[#32190f]">
              {categoryName}
            </h2>
          </div>

          {!loading && !loadError && (
            <span className="rounded-full bg-[#fff0dc] px-3 py-1.5 text-[10px] font-bold text-[#8a451f]">
              {filteredProducts.length} items
            </span>
          )}

        </div>

        {/* LOADING */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-20">

            <div className="flex h-16 w-16 items-center justify-center rounded-[22px] border border-[#f0e2d5] bg-white shadow-lg">
              <Loader2 className="h-7 w-7 animate-spin text-[#9a5427]" />
            </div>

            <p className="mt-4 text-xs font-semibold text-[#8a6b5a]">
              Loading fresh products...
            </p>

          </div>
        )}

        {/* ERROR */}
        {!loading && loadError && (
          <div className="rounded-[26px] border border-red-100 bg-white px-6 py-10 text-center shadow-sm">

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[22px] bg-[#fff1e7]">
              <Package className="h-7 w-7 text-[#b66a42]" />
            </div>

            <h3 className="mt-4 text-base font-extrabold text-[#32190f]">
              Unable to load products
            </h3>

            <p className="mx-auto mt-2 max-w-[250px] text-xs leading-5 text-[#8a6b5a]">
              We couldn't load the products right now. Please check your connection.
            </p>

            <button
              type="button"
              onClick={() =>
                window.location.reload()
              }
              className="mt-5 rounded-xl bg-[#6c341d] px-6 py-3 text-xs font-bold text-white active:scale-95"
            >
              Try Again
            </button>

          </div>
        )}

        {/* EMPTY */}
        {!loading &&
          !loadError &&
          filteredProducts.length === 0 && (
            <motion.div
              initial={{
                opacity: 0,
                scale: 0.97,
              }}
              animate={{
                opacity: 1,
                scale: 1,
              }}
              className="rounded-[26px] border border-[#eadfd3] bg-white px-6 py-12 text-center shadow-sm"
            >

              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[22px] bg-[#fff1df]">
                <Package
                  size={28}
                  className="text-[#a65b2a]"
                />
              </div>

              <h3 className="mt-4 font-extrabold text-[#32190f]">
                {search
                  ? "No matching products"
                  : "No products available"}
              </h3>

              <p className="mt-2 text-xs leading-5 text-[#8a6b5a]">
                {search
                  ? `We couldn't find anything matching "${search}".`
                  : `${categoryName} will appear here when they are available.`}
              </p>

              {search && (
                <button
                  type="button"
                  onClick={() =>
                    setSearch("")
                  }
                  className="mt-4 rounded-xl bg-[#fff0dc] px-5 py-2.5 text-xs font-bold text-[#8a451f]"
                >
                  Clear Search
                </button>
              )}

            </motion.div>
          )}

        {/* PRODUCTS GRID */}
        {!loading &&
          !loadError &&
          filteredProducts.length > 0 && (
            <div className="grid grid-cols-2 gap-3">

              {filteredProducts.map(
                (product, index) => (
                  <motion.div
                    key={product.id}
                    initial={{
                      opacity: 0,
                      y: 16,
                    }}
                    animate={{
                      opacity: 1,
                      y: 0,
                    }}
                    transition={{
                      delay: Math.min(
                        index * 0.04,
                        0.3
                      ),
                    }}
                  >
                    <ProductCard
                      product={product}
                    />
                  </motion.div>
                )
              )}

            </div>
          )}

      </main>

      <BottomNav />
    </div>
  );
}