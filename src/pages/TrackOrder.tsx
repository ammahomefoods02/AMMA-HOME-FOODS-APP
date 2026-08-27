import { useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  ChefHat,
  Clock,
  MapPin,
  Package,
  Sparkles,
  Truck,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import BottomNav from "@/components/BottomNav";

const stages = [
  { key: "pending", label: "Order Placed", icon: Clock },
  { key: "confirmed", label: "Confirmed", icon: CheckCircle2 },
  { key: "preparing", label: "Preparing", icon: ChefHat },
  { key: "shipped", label: "On the Way", icon: Truck },
  { key: "delivered", label: "Delivered", icon: Package },
] as const;

function normalizeStatus(status?: string) {
  const value = String(status ?? "pending").trim().toLowerCase();

  if (["placed", "pending", "order placed"].includes(value)) return "pending";
  if (["confirmed", "confirm"].includes(value)) return "confirmed";
  if (["preparing", "preparing order", "packed"].includes(value)) return "preparing";
  if (
    ["shipped", "shipping", "out for delivery", "out_for_delivery"].includes(
      value
    )
  ) {
    return "shipped";
  }
  if (value === "delivered") return "delivered";

  return "pending";
}

export default function TrackOrder() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get("order");

  const { orders, user, fetchOrders } = useAuth();

  useEffect(() => {
  if (!user) {
    navigate("/login", { replace: true });
    return;
  }

  // Fetch immediately when Track Order opens.
  void fetchOrders();

  // Refresh tracking automatically every 10 seconds.
  const interval = window.setInterval(() => {
    void fetchOrders();
  }, 10000);

  return () => {
    window.clearInterval(interval);
  };
}, [user, navigate, fetchOrders]);

  const order = useMemo(
    () =>
      orders.find(
        (item) =>
          String(item.id) === String(orderId) ||
          String(item.order_number) === String(orderId)
      ),
    [orders, orderId]
  );

  if (!user) return null;

  if (!orderId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8f7f1] px-6 text-center">
        <div>
          <Package className="mx-auto h-12 w-12 text-[#7b8e82]" />
          <h2 className="mt-4 font-display text-2xl font-bold text-[#293a30]">
            Order ID missing
          </h2>
          <button
            onClick={() => navigate("/orders")}
            className="mt-5 rounded-2xl bg-[#1f5b3a] px-6 py-3 text-sm font-semibold text-white"
          >
            View My Orders
          </button>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8f7f1] px-6 text-center">
        <div>
          <motion.div
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 2.8, repeat: Infinity }}
            className="mx-auto flex h-20 w-20 items-center justify-center rounded-[1.7rem] bg-[#edf4ec] text-[#39764d]"
          >
            <Truck className="h-8 w-8" />
          </motion.div>
          <h2 className="mt-5 font-display text-2xl font-bold text-[#293a30]">
            Loading tracking details
          </h2>
          <p className="mt-2 text-xs text-[#7d877f]">
            If this order was just placed, wait a moment and try again.
          </p>
        </div>
      </div>
    );
  }

  const status = normalizeStatus(order.status);
  const currentIndex = stages.findIndex((stage) => stage.key === status);
  const totalAmount = Number(order.total_amount ?? 0);

  return (
    <div className="min-h-screen bg-[#f8f7f1] pb-28">
      <header className="gradient-brand safe-top relative overflow-hidden rounded-b-[2rem] px-4 pb-7 pt-3">
        <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#e5c66f]/15 blur-2xl" />

        <div className="relative z-10 flex items-center gap-3">
          <motion.button
            whileTap={{ scale: 0.88 }}
            onClick={() => navigate(-1)}
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white backdrop-blur-xl"
          >
            <ArrowLeft className="h-5 w-5" />
          </motion.button>

          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#e5c877]">
              Live journey
            </p>
            <h1 className="font-display text-2xl font-bold text-white">
              Track Order
            </h1>
          </div>
        </div>

        <div className="relative z-10 mt-5 rounded-[1.6rem] border border-white/15 bg-white/10 p-4 backdrop-blur-xl">
          <p className="text-[9px] uppercase tracking-wider text-white/45">
            Order
          </p>
          <p className="mt-1 break-all text-sm font-bold text-white">
            {order.order_number || order.id}
          </p>

          <div className="mt-3 flex items-center justify-between">
            <div>
              <p className="text-[9px] uppercase tracking-wider text-white/45">
                Status
              </p>
              <p className="mt-1 text-sm font-semibold text-[#f0d17b]">
                {stages[currentIndex]?.label || "Order Placed"}
              </p>
            </div>

            <div className="text-right">
              <p className="text-[9px] uppercase tracking-wider text-white/45">
                Total
              </p>
              <p className="mt-1 text-lg font-bold text-white">
                ₹{totalAmount.toLocaleString("en-IN")}
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="px-4 pt-5">
        {/* ANIMATED DELIVERY SCENE */}
        <section className="overflow-hidden rounded-[1.9rem] border border-white bg-white/88 p-4 shadow-[0_14px_40px_rgba(38,72,50,0.07)]">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#b57d26]" />
            <h2 className="font-display text-xl font-bold text-[#293a30]">
              Delivery Journey
            </h2>
          </div>

          <div className="relative mt-5 h-40 overflow-hidden rounded-[1.5rem] bg-gradient-to-b from-[#eaf4ea] to-[#f7f0dd]">
            <div className="absolute bottom-7 left-0 right-0 h-1 bg-[#b5b9ad]" />
            <div className="absolute bottom-8 left-4 h-12 w-14 rounded-t-2xl bg-[#dce8db]" />
            <div className="absolute bottom-8 right-4 h-14 w-12 rounded-t-[1.2rem] bg-[#ead8b6]" />

            <motion.div
              animate={{
                x:
                  status === "pending"
                    ? 8
                    : status === "confirmed"
                    ? 35
                    : status === "preparing"
                    ? 75
                    : status === "shipped"
                    ? 210
                    : 280,
              }}
              transition={{ type: "spring", stiffness: 70, damping: 16 }}
              className="absolute bottom-[29px] left-4"
            >
              <motion.div
                animate={
                  status === "shipped"
                    ? { y: [0, -2, 0] }
                    : status === "delivered"
                    ? { scale: [1, 1.08, 1] }
                    : {}
                }
                transition={{ duration: 0.8, repeat: status === "shipped" ? Infinity : 0 }}
                className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1f5b3a] text-white shadow-lg"
              >
                <Truck className="h-6 w-6" />
              </motion.div>
            </motion.div>

            <div className="absolute left-4 top-4 rounded-full bg-white/80 px-3 py-1.5 text-[9px] font-semibold text-[#39764d]">
              Kitchen
            </div>

            <div className="absolute right-4 top-4 rounded-full bg-white/80 px-3 py-1.5 text-[9px] font-semibold text-[#39764d]">
              Customer
            </div>
          </div>

          <p className="mt-3 text-center text-[10px] text-[#7d877f]">
            {status === "delivered"
              ? "Your order has reached the customer."
              : status === "shipped"
              ? "Your order is currently moving toward the delivery location."
              : "Your order is being prepared for the next step."}
          </p>
        </section>

        {/* TIMELINE */}
        <section className="mt-5 rounded-[1.9rem] border border-white bg-white/88 p-4 shadow-[0_14px_40px_rgba(38,72,50,0.07)]">
          <h2 className="font-display text-xl font-bold text-[#293a30]">
            Order Timeline
          </h2>

          <div className="mt-5 space-y-0">
            {stages.map((stage, index) => {
              const Icon = stage.icon;
              const done = index <= currentIndex;
              const current = index === currentIndex;

              return (
                <div key={stage.key} className="relative flex gap-3 pb-5 last:pb-0">
                  {index < stages.length - 1 && (
                    <div
                      className={`absolute left-[17px] top-9 h-[calc(100%-20px)] w-[2px] ${
                        index < currentIndex ? "bg-[#39764d]" : "bg-[#dfe5de]"
                      }`}
                    />
                  )}

                  <div
                    className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      done
                        ? "bg-[#39764d] text-white"
                        : "bg-[#eef2ed] text-[#9ca49f]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>

                  <div className="pt-1">
                    <p
                      className={`text-sm font-semibold ${
                        done ? "text-[#31453a]" : "text-[#9aa19c]"
                      }`}
                    >
                      {stage.label}
                    </p>

                    <p className="mt-1 text-[10px] text-[#8a938d]">
                      {current
                        ? "Current status"
                        : done
                        ? "Completed"
                        : "Waiting"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-[#dfe7de] bg-[#edf4ea] p-4">
          <MapPin className="h-5 w-5 shrink-0 text-[#39764d]" />
          <p className="text-[10px] leading-5 text-[#748078]">
            Delivery updates are based on the latest order status available in
            your account.
          </p>
        </div>
      </main>

      <BottomNav />
    </div>
  );
}
