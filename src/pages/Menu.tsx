import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  ChevronRight,
  Sparkles,
  Package,
  ShieldCheck,
  Truck,
} from "lucide-react";

import type { Product } from "@/data/products";
import { getProducts } from "@/services/productsApi";
import ProductCard from "@/components/ProductCard";
import BottomNav from "@/components/BottomNav";
import Footer from "@/components/Footer";

export default function Menu() {
  const navigate = useNavigate();
  const [products, setProducts] = useState<Product[]>([]);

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

useEffect(() => {
  let mounted = true;

  const loadProducts = async () => {
    try {
      const data = await getProducts();

      if (mounted) {
        setProducts(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error("Failed to load menu products:", error);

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

  return (
    <div className="min-h-screen bg-[#fffaf4] pb-28 overflow-x-hidden">
      {/* PREMIUM HEADER */}
      <section className="relative overflow-hidden rounded-b-[36px] bg-gradient-to-br from-[#4b2114] via-[#71351d] to-[#a95c25] px-5 pt-6 pb-8 safe-top shadow-[0_18px_45px_rgba(76,35,19,0.25)]">
        <motion.div
          className="absolute -top-16 -right-16 h-44 w-44 rounded-full bg-[#ffca63]/20 blur-2xl"
          animate={{ scale: [1, 1.15, 1] }}
          transition={{ duration: 5, repeat: Infinity }}
        />

        <motion.div
          className="absolute -bottom-16 -left-12 h-40 w-40 rounded-full bg-orange-300/10 blur-2xl"
          animate={{ scale: [1.1, 1, 1.1] }}
          transition={{ duration: 6, repeat: Infinity }}
        />

        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative z-10"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 backdrop-blur-xl">
            <Sparkles size={13} className="text-[#ffd36a]" />
            <span className="text-[10px] font-semibold tracking-wide text-[#ffe8b5]">
              HOMEMADE WITH LOVE
            </span>
          </div>

          <h1 className="mt-4 text-[30px] font-extrabold tracking-tight text-white">
            Explore Our Menu
          </h1>

          <p className="mt-1 max-w-[300px] text-xs leading-5 text-orange-100/80">
            Authentic homemade pickles & traditional snacks prepared with care.
          </p>

          <div className="mt-5 grid grid-cols-3 gap-2">
            {[
              { icon: Package, text: "Fresh Packed" },
              { icon: ShieldCheck, text: "Quality First" },
              { icon: Truck, text: "Fast Delivery" },
            ].map(({ icon: Icon, text }) => (
              <div
                key={text}
                className="rounded-2xl border border-white/10 bg-white/10 p-2.5 text-center backdrop-blur-xl"
              >
                <Icon size={16} className="mx-auto mb-1 text-[#ffd36a]" />
                <p className="text-[9px] font-medium text-white/90">{text}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* PICKLES */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="mt-7"
      >
        <div className="mb-3 flex items-end justify-between px-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#c17830]">
              Signature Collection
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-[#32190f]">
              Pickles
            </h2>
            <p className="text-[11px] text-[#8a6b5a]">
              Traditional recipes, bold homemade taste
            </p>
          </div>

          <button
            onClick={() => navigate("/pickles")}
            className="flex items-center gap-0.5 rounded-full bg-[#fff0dc] px-3 py-2 text-[10px] font-bold text-[#8a451f] active:scale-95"
          >
            View All
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="flex gap-3 overflow-x-auto px-4 pb-4 hide-scrollbar">
          {pickles.map((product, index) => (
            <motion.div
              key={product.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.035 }}
              className="min-w-[170px] max-w-[170px]"
            >
              <ProductCard product={product} />
            </motion.div>
          ))}
        </div>
      </motion.section>

      {/* DIVIDER */}
      <div className="mx-4 my-3 h-px bg-gradient-to-r from-transparent via-[#e8d3bd] to-transparent" />

      {/* PINDI VANTALU */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="mt-5"
      >
        <div className="mb-3 flex items-end justify-between px-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#c17830]">
              Traditional Favourites
            </p>

            <h2 className="mt-1 text-xl font-extrabold text-[#32190f]">
              Pindi Vantalu
            </h2>

            <p className="text-[11px] text-[#8a6b5a]">
              Crispy snacks made just like home
            </p>
          </div>

          <button
            onClick={() => navigate("/pindi-vantalu")}
            className="flex items-center gap-0.5 rounded-full bg-[#fff0dc] px-3 py-2 text-[10px] font-bold text-[#8a451f] active:scale-95"
          >
            View All
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="flex gap-3 overflow-x-auto px-4 pb-5 hide-scrollbar">
          {pindiVantalu.map((product, index) => (
            <motion.div
              key={product.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.035 }}
              className="min-w-[170px] max-w-[170px]"
            >
              <ProductCard product={product} />
            </motion.div>
          ))}
        </div>
      </motion.section>

      <Footer />
      <BottomNav />
    </div>
  );
}