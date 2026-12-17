import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate, useParams } from "react-router-dom";
import type { Product } from "@/data/products";
import { getProduct } from "@/services/productsApi";

import {
  ArrowLeft,
  Heart,
  Minus,
  Plus,
  Package,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Star,
  Truck,
  Check,
} from "lucide-react";

import { useCart } from "@/context/CartContext";

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const { addToCart, items, updateQuantity } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
const [error, setError] = useState("");

const [selectedVariant, setSelectedVariant] = useState(0);
const [liked, setLiked] = useState(false);

useEffect(() => {
  let mounted = true;

  const loadProduct = async () => {
    if (!id) {
      if (mounted) {
        setError("Product not found");
        setLoading(false);
      }
      return;
    }

    try {
      setLoading(true);
      setError("");

      const data = await getProduct(id);

      if (mounted) {
        setProduct(data);
        setSelectedVariant(0);
      }
    } catch (err) {
      console.error("Product load error:", err);

      if (mounted) {
        setProduct(null);
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load product"
        );
      }
    } finally {
      if (mounted) {
        setLoading(false);
      }
    }
  };

  void loadProduct();

  return () => {
    mounted = false;
  };
}, [id]);

  if (loading) {
  return (
    <div className="premium-page min-h-screen bg-[#fffaf4] flex flex-col items-center justify-center">
      <div className="h-11 w-11 rounded-full border-4 border-[#ead7c3] border-t-[#8b4a26] animate-spin" />

      <p className="mt-4 text-sm font-semibold text-[#75513d]">
        Loading deliciousness...
      </p>
    </div>
  );
}  
   
   if (error || !product || !product.variants?.length) {
  return (
    <div className="min-h-screen bg-[#fffaf4] flex flex-col items-center justify-center px-6 text-center">
      <Package size={52} className="text-[#c8a58c]" />

      <h2 className="mt-4 text-xl font-extrabold text-[#382116]">
        Product unavailable
      </h2>

      <p className="mt-2 text-sm text-[#8a6b5a]">
        {error || "No pack sizes are currently available."}
      </p>

      <button
        onClick={() => navigate("/menu")}
        className="mt-6 rounded-2xl bg-gradient-to-r from-[#552716] to-[#9a5225] px-7 py-3 font-bold text-white"
      >
        Back to Menu
      </button>
    </div>
  );
}
  
  

  const variant = product.variants[selectedVariant];

  const cartItem = items.find(
    (item) =>
      item.product.id === product.id &&
      item.variant.weight === variant.weight
  );

  const qty = cartItem?.quantity || 0;

  return (
    <div className="min-h-screen bg-[#fffaf4] pb-32">
      {/* PRODUCT IMAGE HERO */}
      <section className="relative h-[390px] overflow-hidden rounded-b-[38px] bg-[#f4e8da]">
        <motion.img
          key={product.image}
          initial={{ scale: 1.08, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.55 }}
          src={product.image}
          alt={product.name}
          className="h-full w-full object-cover"
        />

        <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/35" />

        {/* TOP ACTIONS */}
        <div className="absolute left-0 right-0 top-0 flex items-center justify-between px-4 pt-4 safe-top">
          <motion.button
            whileTap={{ scale: 0.88 }}
            onClick={() => navigate(-1)}
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/30 bg-white/85 shadow-lg backdrop-blur-xl"
          >
            <ArrowLeft size={20} className="text-[#382116]" />
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.82 }}
            onClick={() => setLiked((current) => !current)}
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/30 bg-white/85 shadow-lg backdrop-blur-xl"
          >
            <motion.div
              animate={liked ? { scale: [1, 1.35, 1] } : {}}
            >
              <Heart
                size={20}
                className={
                  liked
                    ? "fill-red-500 text-red-500"
                    : "text-[#382116]"
                }
              />
            </motion.div>
          </motion.button>
        </div>

        {/* BADGES */}
        <div className="absolute bottom-5 left-4 right-4 flex items-end justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/35 px-3 py-1.5 backdrop-blur-xl">
              <Sparkles size={12} className="text-[#ffd35e]" />

              <span className="text-[9px] font-bold uppercase tracking-wider text-white">
                Homemade Special
              </span>
            </div>

            {!product.isVeg && (
              <div>
                <span className="rounded-full bg-red-500 px-3 py-1.5 text-[9px] font-bold text-white shadow-lg">
                  Non-Veg
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-[#17833c] px-3 py-2 text-white shadow-lg">
            <Star size={13} className="fill-current" />

            <span className="text-xs font-bold">{product.rating}</span>
          </div>
        </div>
      </section>

      {/* DETAILS */}
      <motion.main
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="px-4 pt-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <p className="mb-1 text-[9px] font-bold uppercase tracking-[0.18em] text-[#b36c2d]">
              Amma Home Foods
            </p>

            <h1 className="text-[24px] font-extrabold leading-tight text-[#30180e]">
              {product.name}
            </h1>

            <p className="mt-1 text-xs text-[#886d60]">
              {product.subtitle}
            </p>
          </div>

          <div className="rounded-2xl bg-[#fff0dc] px-3 py-2 text-center">
            <p className="text-[8px] font-semibold uppercase text-[#a27659]">
              Rating
            </p>

            <p className="text-sm font-extrabold text-[#61331d]">
              {product.rating}/5
            </p>
          </div>
        </div>

        <p className="mt-2 text-[10px] font-medium text-[#a18372]">
          {product.reviews} customer reviews
        </p>

        {/* DESCRIPTION */}
        <div className="mt-5 rounded-[24px] border border-[#eadbca] bg-white p-4 shadow-[0_8px_25px_rgba(75,40,20,0.06)]">
          <h3 className="text-sm font-extrabold text-[#382116]">
            About this product
          </h3>

          <p className="mt-2 text-[11px] leading-[1.7] text-[#80695d]">
            {product.description}
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {product.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-[#ead7c3] bg-[#fff9f2] px-3 py-1.5 text-[9px] font-semibold text-[#75513d]"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        {/* BENEFITS */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-2xl border border-[#eadbca] bg-white p-3 text-center">
            <ShieldCheck
              size={19}
              className="mx-auto text-[#8b4a26]"
            />

            <p className="mt-1.5 text-[9px] font-bold text-[#503326]">
              Quality
            </p>

            <p className="text-[8px] text-[#9a8072]">
              Carefully made
            </p>
          </div>

          <div className="rounded-2xl border border-[#eadbca] bg-white p-3 text-center">
            <Sparkles
              size={19}
              className="mx-auto text-[#c7852c]"
            />

            <p className="mt-1.5 text-[9px] font-bold text-[#503326]">
              Fresh
            </p>

            <p className="text-[8px] text-[#9a8072]">
              Home prepared
            </p>
          </div>

          <div className="rounded-2xl border border-[#eadbca] bg-white p-3 text-center">
            <Truck
              size={19}
              className="mx-auto text-[#8b4a26]"
            />

            <p className="mt-1.5 text-[9px] font-bold text-[#503326]">
              Delivery
            </p>

            <p className="text-[8px] text-[#9a8072]">
              Secure packing
            </p>
          </div>
        </div>

        {/* SIZE */}
        <section className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-[#382116]">
                Choose your size
              </h3>

              <p className="text-[10px] text-[#94786a]">
                Select your preferred pack
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {product.variants.map((item, index) => {
              const selected = index === selectedVariant;

              return (
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  key={item.weight}
                  onClick={() => setSelectedVariant(index)}
                  className={`relative rounded-[20px] border-2 p-4 text-left transition-all ${
                    selected
                      ? "border-[#9b5527] bg-[#fff2df] shadow-[0_8px_22px_rgba(129,68,31,0.13)]"
                      : "border-[#eadbca] bg-white"
                  }`}
                >
                  {selected && (
                    <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-[#87451f]">
                      <Check size={11} className="text-white" />
                    </span>
                  )}

                  <p className="text-[10px] font-semibold text-[#917263]">
                    Pack size
                  </p>

                  <p className="mt-0.5 text-sm font-extrabold text-[#3d2115]">
                    {item.weight}
                  </p>

                  <p className="mt-2 text-lg font-extrabold text-[#7b3d1c]">
                    ₹{item.price}
                  </p>
                </motion.button>
              );
            })}
          </div>
        </section>
      </motion.main>

      {/* PREMIUM FIXED CART BAR */}
      <div className="fixed bottom-0 left-0 right-0 z-50">
        <div className="mx-auto max-w-md border-t border-[#ead8c7] bg-white/95 px-4 pb-3 pt-3 shadow-[0_-15px_40px_rgba(57,30,15,0.12)] backdrop-blur-xl safe-bottom">
          <div className="flex items-center gap-3">
            <div className="min-w-[82px]">
              <p className="text-[9px] font-medium text-[#967b6d]">
                {variant.weight}
              </p>

              <AnimatePresence mode="wait">
                <motion.p
                  key={variant.price}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="text-[22px] font-extrabold text-[#4a2516]"
                >
                  ₹{variant.price}
                </motion.p>
              </AnimatePresence>
            </div>

            <div className="flex-1">
              {qty === 0 ? (
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={() => addToCart(product, variant)}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#552716] via-[#7d3d1d] to-[#a65c29] py-3.5 font-bold text-white shadow-[0_8px_22px_rgba(90,42,20,0.28)]"
                >
                  <ShoppingCart size={18} />
                  Add to Cart
                </motion.button>
              ) : (
                <div className="flex h-[52px] items-center justify-between rounded-2xl bg-gradient-to-r from-[#552716] to-[#9a5225] px-2 text-white shadow-lg">
                  <motion.button
                    whileTap={{ scale: 0.8 }}
                    onClick={() =>
                      updateQuantity(
                        product.id,
                        variant.weight,
                        qty - 1
                      )
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15"
                  >
                    <Minus size={18} />
                  </motion.button>

                  <div className="text-center">
                    <motion.p
                      key={qty}
                      initial={{ scale: 1.4 }}
                      animate={{ scale: 1 }}
                      className="text-lg font-extrabold"
                    >
                      {qty}
                    </motion.p>

                    <p className="text-[7px] uppercase tracking-wider text-white/70">
                      in cart
                    </p>
                  </div>

                  <motion.button
                    whileTap={{ scale: 0.8 }}
                    onClick={() => addToCart(product, variant, 1)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15"
                  >
                    <Plus size={18} />
                  </motion.button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
