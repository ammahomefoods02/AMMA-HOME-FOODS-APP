import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ChevronRight,
  Minus,
  Plus,
  ReceiptText,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
} from "lucide-react";

import { useCart } from "@/context/CartContext";
import BottomNav from "@/components/BottomNav";

export default function Cart() {
  const {
    items,
    updateQuantity,
    removeFromCart,
    totalPrice,
    totalItems,
  } = useCart();

  const navigate = useNavigate();

  if (items.length === 0) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#f8f7f1] px-6 pb-28 text-center">
        <div className="pointer-events-none absolute -left-24 top-28 h-72 w-72 rounded-full bg-[#dcebdd]/70 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 bottom-24 h-72 w-72 rounded-full bg-[#f0dfb8]/55 blur-3xl" />

        <motion.div
          initial={{ opacity: 0, scale: 0.86, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="relative z-10"
        >
          <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-[2rem] border border-white bg-white/80 text-[#39764d] shadow-[0_18px_50px_rgba(42,73,52,0.10)] backdrop-blur-xl">
            <ShoppingBag className="h-10 w-10" />
          </div>

          <div className="mx-auto mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#edf4ec] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#39764d]">
            <Sparkles className="h-3.5 w-3.5" />
            Your basket
          </div>

          <h2 className="mt-4 font-display text-3xl font-bold text-[#293a30]">
            Your cart is empty
          </h2>

          <p className="mx-auto mt-3 max-w-xs text-sm leading-6 text-[#7b857d]">
            Add your favourite pickles and homemade snacks to start an order.
          </p>

          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={() => navigate("/menu")}
            className="mt-7 inline-flex min-h-[52px] items-center gap-2 rounded-2xl bg-[#1f5b3a] px-7 font-semibold text-white shadow-[0_14px_30px_rgba(31,91,58,0.22)]"
          >
            Browse Menu
            <ChevronRight className="h-4 w-4" />
          </motion.button>
        </motion.div>

        <BottomNav />
      </div>
    );
  }

  return (
    <div className="premium-page min-h-screen bg-[#f8f7f1] pb-48">
      {/* HEADER */}
      <header className="gradient-brand safe-top relative overflow-hidden rounded-b-[2rem] px-4 pb-6 pt-3">
        <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-[#e5c66f]/15 blur-2xl" />

        <div className="relative z-10 flex items-center gap-3">
          <motion.button
            whileTap={{ scale: 0.88 }}
            onClick={() => navigate(-1)}
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white backdrop-blur-xl"
          >
            <ArrowLeft className="h-5 w-5" />
          </motion.button>

          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#e6c977]">
              Ready to order
            </p>
            <h1 className="font-display text-2xl font-bold text-white">
              Your Cart
            </h1>
          </div>

          <div className="ml-auto rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-semibold text-white/85 backdrop-blur-xl">
            {totalItems} item{totalItems === 1 ? "" : "s"}
          </div>
        </div>
      </header>

      {/* ITEMS */}
      <section className="px-4 pt-5">
        <div className="mb-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b57d26]">
            Basket
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-[#2a3c31]">
            Review your items
          </h2>
        </div>

        <div className="space-y-3">
          {items.map((item, index) => (
            <motion.article
              key={`${item.product.id}-${item.variant.weight}`}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(index * 0.05, 0.25) }}
              className="rounded-[1.6rem] border border-white bg-white/88 p-3 shadow-[0_12px_35px_rgba(38,72,50,0.07)] backdrop-blur-xl"
            >
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => navigate(`/product/${item.product.id}`)}
                  className="h-24 w-24 shrink-0 overflow-hidden rounded-[1.25rem] bg-[#eef1eb]"
                >
                  <img
                    src={item.product.image}
                    alt={item.product.name}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/product/${item.product.id}`)}
                      className="min-w-0 text-left"
                    >
                      <h3 className="truncate font-display text-[17px] font-bold text-[#2b3d32]">
                        {item.product.name}
                      </h3>
                      <p className="mt-1 text-[10px] font-medium text-[#8a938d]">
                        {item.variant.weight}
                      </p>
                    </button>

                    <motion.button
                      whileTap={{ scale: 0.86 }}
                      type="button"
                      onClick={() =>
                        removeFromCart(
                          item.product.id,
                          item.variant.weight
                        )
                      }
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-500"
                      aria-label={`Remove ${item.product.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </motion.button>
                  </div>

                  <div className="mt-3 flex items-end justify-between gap-2">
                    <div>
                      <p className="text-[9px] uppercase tracking-wider text-[#8c958f]">
                        Item total
                      </p>
                      <p className="mt-0.5 text-lg font-bold text-[#235c3a]">
                        ₹{item.variant.price * item.quantity}
                      </p>
                    </div>

                    <div className="flex h-10 items-center overflow-hidden rounded-xl border border-[#d7e2d6] bg-[#edf4eb]">
                      <motion.button
                        whileTap={{ scale: 0.82 }}
                        type="button"
                        onClick={() =>
                          updateQuantity(
                            item.product.id,
                            item.variant.weight,
                            item.quantity - 1
                          )
                        }
                        className="flex h-full w-10 items-center justify-center text-[#2f6945]"
                      >
                        <Minus className="h-4 w-4" />
                      </motion.button>

                      <span className="min-w-7 text-center text-sm font-bold text-[#2d4336]">
                        {item.quantity}
                      </span>

                      <motion.button
                        whileTap={{ scale: 0.82 }}
                        type="button"
                        onClick={() =>
                          updateQuantity(
                            item.product.id,
                            item.variant.weight,
                            item.quantity + 1
                          )
                        }
                        className="flex h-full w-10 items-center justify-center text-[#2f6945]"
                      >
                        <Plus className="h-4 w-4" />
                      </motion.button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </section>

      {/* BILL */}
      <section className="px-4 pt-5">
        <div className="rounded-[1.7rem] border border-[#dfe6dd] bg-[#edf4ea] p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#39764d] shadow-sm">
              <ReceiptText className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#2b3d32]">
                Bill Details
              </h3>
              <p className="text-[9px] text-[#7f8b82]">
                Clear pricing, no hidden surprises
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[#748078]">Item Total</span>
              <span className="font-semibold text-[#31453a]">₹{totalPrice}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[#748078]">
                <Truck className="h-4 w-4 text-[#39764d]" />
                Delivery
              </span>
              <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-[#2f7a4d]">
                FREE
              </span>
            </div>

            <div className="border-t border-[#d5e0d4] pt-3">
              <div className="flex items-center justify-between">
                <span className="font-display text-lg font-bold text-[#293a30]">
                  Grand Total
                </span>
                <span className="text-xl font-bold text-[#235c3a]">
                  ₹{totalPrice}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-center gap-2 text-[10px] text-[#7f8a82]">
          <ShieldCheck className="h-4 w-4 text-[#39764d]" />
          Secure checkout & protected payments
        </div>
      </section>

      {/* CHECKOUT DOCK */}
      <div className="fixed bottom-[76px] left-3 right-3 z-[66]">
        <div className="mx-auto flex max-w-md items-center gap-3 rounded-[1.6rem] border border-white/15 bg-[#173f2d]/96 p-3 shadow-[0_18px_55px_rgba(20,61,41,0.28)] backdrop-blur-2xl">
          <div className="min-w-0 flex-1">
            <p className="text-[9px] uppercase tracking-wider text-white/45">
              {totalItems} item{totalItems === 1 ? "" : "s"}
            </p>
            <p className="mt-0.5 text-xl font-bold text-white">₹{totalPrice}</p>
          </div>

          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => navigate("/checkout")}
            className="flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#e1c26f] px-5 text-sm font-bold text-[#24402d] shadow-lg"
          >
            Checkout
            <ChevronRight className="h-4 w-4" />
          </motion.button>
        </div>
      </div>

      <BottomNav />
    </div>
  );
}

