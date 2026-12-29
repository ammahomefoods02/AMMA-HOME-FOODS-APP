import { useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  Minus,
  Plus,
  ShoppingBag,
  Star,
} from "lucide-react";

import type { Product } from "@/data/products";
import { useCart } from "@/context/CartContext";

interface ProductCardProps {
  product: Product;
  compact?: boolean;
}

export default function ProductCard({
  product,
  compact,
}: ProductCardProps) {
  const navigate = useNavigate();
  const {
    addToCart,
    items,
    updateQuantity,
  } = useCart();

  const [selectedVariant] = useState(0);
  const variant = product.variants[selectedVariant];

  const cartItem = items.find(
    (item) =>
      item.product.id === product.id &&
      item.variant.weight === variant.weight
  );

  const qty = cartItem?.quantity || 0;

  if (compact) {
    return (
      <button
        type="button"
        onClick={() => navigate(`/product/${product.id}`)}
        className="w-[106px] shrink-0 text-left active:scale-[0.98]"
      >
        <div className="relative h-[92px] w-[92px] overflow-hidden rounded-[1.4rem] border border-white bg-white shadow-[0_10px_25px_rgba(38,72,50,0.10)]">
          <img
            src={product.image || "/placeholder.svg"}
            onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = "/placeholder.svg"; }}
            alt={product.name}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        </div>

        <p className="mt-2 line-clamp-2 text-xs font-semibold leading-4 text-[#2e4035]">
          {product.name}
        </p>

        <p className="mt-1 text-xs font-bold text-[#2f6945]">
          ₹{variant.price}
        </p>
      </button>
    );
  }

  return (
    <motion.article initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} whileHover={{ y: -3 }} transition={{ duration: 0.28, ease: "easeOut" }} className="premium-card animate-fade-in overflow-hidden">
      <button
        type="button"
        onClick={() => navigate(`/product/${product.id}`)}
        className="block w-full text-left"
      >
        <div className="premium-image relative h-40 overflow-hidden">
          <img
            src={product.image || "/placeholder.svg"}
            onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = "/placeholder.svg"; }}
            alt={product.name}
            className="h-full w-full object-cover"
            loading="lazy"
          />

          <div className="absolute inset-0 bg-gradient-to-t from-black/22 via-transparent to-transparent" />

          {!product.isVeg && (
            <span className="absolute left-2.5 top-2.5 rounded-full border border-white/20 bg-[#6f2c2c]/90 px-2 py-1 text-[9px] font-bold text-white backdrop-blur-xl">
              Non-Veg
            </span>
          )}

          <div className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-full border border-white/70 bg-white/88 px-2 py-1 text-[10px] font-bold text-[#3e4d43] backdrop-blur-xl">
            <Star className="h-3 w-3 fill-[#d5a84d] text-[#d5a84d]" />
            {product.rating}
          </div>
        </div>
      </button>

      <div className="p-3">
        <button
          type="button"
          onClick={() => navigate(`/product/${product.id}`)}
          className="w-full text-left"
        >
          <h3 className="truncate font-display text-[16px] font-bold text-[#2a3c31]">
            {product.name}
          </h3>

          <p className="mt-1 line-clamp-1 text-[10px] text-[#7e8981]">
            {product.subtitle}
          </p>
        </button>

        <div className="mt-3 flex items-end justify-between gap-2">
          <div>
            <p className="text-[16px] font-bold text-[#255d3b]">
              ₹{variant.price}
            </p>
            <p className="text-[9px] font-medium text-[#9aa19c]">
              {variant.weight}
            </p>
          </div>

          {qty === 0 ? (
            <button
              type="button"
              onClick={() => addToCart(product, variant)}
              className="premium-press flex h-10 items-center gap-1.5 rounded-xl bg-[#1f5b3a] px-3 text-[10px] font-bold text-white shadow-[0_8px_20px_rgba(31,91,58,0.20)]"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              ADD
            </button>
          ) : (
            <div className="flex h-10 items-center overflow-hidden rounded-xl border border-[#d6e2d5] bg-[#edf4eb]">
              <button
                type="button"
                onClick={() =>
                  updateQuantity(
                    product.id,
                    variant.weight,
                    qty - 1
                  )
                }
                className="premium-press flex h-full w-9 items-center justify-center text-[#2f6945] active:bg-[#dfeadd]"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>

              <span className="min-w-5 text-center text-xs font-bold text-[#2d4336]">
                {qty}
              </span>

              <button
                type="button"
                onClick={() => addToCart(product, variant, 1)}
                className="flex h-full w-9 items-center justify-center text-[#2f6945] active:bg-[#dfeadd]"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </motion.article>
  );
}

