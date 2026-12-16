import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChefHat,
  ChevronRight,
  Clock,
  Package,
  ReceiptText,
  Sparkles,
  Truck,
  WalletCards,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import BottomNav from "@/components/BottomNav";

const statusConfig = {
  pending: {
    icon: Clock,
    label: "Order Placed",
    step: 1,
  },
  payment_pending: {
    icon: WalletCards,
    label: "Payment Pending",
    step: 1,
  },
  payment_failed: {
    icon: WalletCards,
    label: "Payment Failed",
    step: 1,
  },
  cancelled: {
    icon: Package,
    label: "Cancelled",
    step: 1,
  },
  confirmed: {
    icon: CheckCircle2,
    label: "Confirmed",
    step: 2,
  },
  preparing: {
    icon: ChefHat,
    label: "Preparing",
    step: 3,
  },
  shipped: {
    icon: Truck,
    label: "Shipped",
    step: 4,
  },
  delivered: {
    icon: Package,
    label: "Delivered",
    step: 5,
  },
} as const;

type OrderStatus = keyof typeof statusConfig;

function normalizeStatus(status?: string): OrderStatus {
  const value = String(status ?? "pending").trim().toLowerCase();

  switch (value) {
    case "placed":
    case "pending":
    case "order placed":
      return "pending";
    case "payment_pending":
      return "payment_pending";
    case "payment_failed":
      return "payment_failed";
    case "cancelled":
    case "canceled":
      return "cancelled";
    case "confirmed":
    case "confirm":
      return "confirmed";
    case "processing":
    case "preparing":
    case "preparing order":
    case "packed":
    case "ready_to_ship":
      return "preparing";
    case "shipped":
    case "shipping":
    case "in_transit":
    case "out_for_delivery":
    case "out for delivery":
      return "shipped";
    case "delivered":
      return "delivered";
    default:
      return "pending";
  }
}

function getImageUrl(image?: string): string | null {
  if (!image) return null;

  const value = image.trim();
  if (!value) return null;

  if (
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("data:") ||
    value.startsWith("/")
  ) {
    return value;
  }

  return `/${value}`;
}

export default function Orders() {
  const navigate = useNavigate();
  const { orders, user, fetchOrders, ordersLoading, ordersError } = useAuth();

  useEffect(() => {
    if (!user) {
      navigate("/login", { replace: true });
      return;
    }

    fetchOrders();
  }, [user, navigate, fetchOrders]);

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#f8f7f1] pb-28">
      {/* PREMIUM HEADER */}
      <header className="gradient-brand safe-top relative overflow-hidden rounded-b-[2rem] px-4 pb-6 pt-3">
        <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-[#e3c36f]/15 blur-2xl" />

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
              Your purchases
            </p>
            <h1 className="font-display text-2xl font-bold text-white">
              My Orders
            </h1>
          </div>

          <div className="ml-auto rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-semibold text-white/80 backdrop-blur-xl">
            {orders.length} order{orders.length === 1 ? "" : "s"}
          </div>
        </div>
      </header>

      {ordersLoading && orders.length === 0 ? (
        <main className="flex min-h-[55vh] items-center justify-center px-6 text-center">
          <div>
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#dce7dc] border-t-[#39764d]" />
            <p className="mt-4 text-sm font-medium text-[#657268]">Loading your order history…</p>
          </div>
        </main>
      ) : ordersError && orders.length === 0 ? (
        <main className="flex min-h-[55vh] items-center justify-center px-6 text-center">
          <div className="max-w-sm">
            <h2 className="font-display text-2xl font-bold text-[#293a30]">Unable to load orders</h2>
            <p className="mt-2 text-sm leading-6 text-[#7b857d]">{ordersError}</p>
            <button
              type="button"
              onClick={() => void fetchOrders()}
              className="mt-5 min-h-[48px] rounded-2xl bg-[#1f5b3a] px-6 font-semibold text-white"
            >
              Try Again
            </button>
          </div>
        </main>
      ) : orders.length === 0 ? (
        <div className="relative flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.86, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
          >
            <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-[2rem] border border-white bg-white/80 text-[#39764d] shadow-[0_18px_50px_rgba(42,73,52,0.10)]">
              <Package className="h-10 w-10" />
            </div>

            <div className="mx-auto mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#edf4ec] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#39764d]">
              <Sparkles className="h-3.5 w-3.5" />
              Order history
            </div>

            <h2 className="mt-4 font-display text-3xl font-bold text-[#293a30]">
              No orders yet
            </h2>

            <p className="mx-auto mt-3 max-w-xs text-sm leading-6 text-[#7b857d]">
              Your future orders will appear here with delivery updates.
            </p>

            <button
              type="button"
              onClick={() => navigate("/menu")}
              className="mt-6 inline-flex min-h-[52px] items-center gap-2 rounded-2xl bg-[#1f5b3a] px-7 font-semibold text-white shadow-[0_14px_30px_rgba(31,91,58,0.22)]"
            >
              Start Shopping
              <ChevronRight className="h-4 w-4" />
            </button>
          </motion.div>
        </div>
      ) : (
        <main className="px-4 pt-5">
          <div className="mb-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b57d26]">
              Recent activity
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#293a30]">
              Track every order
            </h2>
            <p className="mt-1 text-[11px] text-[#818b84]">
              Follow preparation, shipping and delivery progress.
            </p>
          </div>

          <div className="space-y-4">
            {orders.map((order, index) => {
              const currentStatus = normalizeStatus(order.status);
              const config = statusConfig[currentStatus];
              const StatusIcon = config.icon;

              const paymentMethod = String(order.payment_method ?? "cod")
                .trim()
                .toLowerCase();

              const paymentStatus = String(order.payment_status ?? "").trim().toLowerCase();
              const paymentLabel =
                paymentMethod === "cod"
                  ? "Cash on Delivery"
                  : paymentStatus === "paid"
                    ? "Paid Online"
                    : paymentStatus === "payment_pending"
                      ? "Payment Pending"
                      : paymentStatus === "failed"
                        ? "Payment Failed"
                        : "Online Payment";

              const totalAmount = Number(order.total_amount ?? 0);

              const orderDate = order.created_at
                ? new Date(order.created_at)
                : null;

              const formattedDate =
                orderDate && !Number.isNaN(orderDate.getTime())
                  ? orderDate.toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })
                  : "";

              return (
                <motion.article
                  key={order.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index * 0.05, 0.25) }}
                  className="overflow-hidden rounded-[1.8rem] border border-white bg-white/88 shadow-[0_14px_40px_rgba(38,72,50,0.07)] backdrop-blur-xl"
                >
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[#909891]">
                          Order ID
                        </p>
                        <p className="mt-1 break-all text-xs font-bold text-[#31453a]">
                          {order.order_number || order.id}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 rounded-full bg-[#edf4ec] px-3 py-1.5 text-[#39764d]">
                        <StatusIcon className="h-3.5 w-3.5" />
                        <span className="text-[10px] font-bold">
                          {config.label}
                        </span>
                      </div>
                    </div>

                    {/* PROGRESS */}
                    <div className="mt-4">
                      <div className="flex items-center justify-between">
                        {[1, 2, 3, 4, 5].map((step) => {
                          const active = step <= config.step;

                          return (
                            <div
                              key={step}
                              className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full border ${
                                active
                                  ? "border-[#39764d] bg-[#39764d] text-white"
                                  : "border-[#dce3dc] bg-[#f3f5f1] text-[#a4aca6]"
                              }`}
                            >
                              {active ? (
                                step === config.step ? (
                                  <StatusIcon className="h-3.5 w-3.5" />
                                ) : (
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                )
                              ) : (
                                <span className="text-[9px] font-bold">{step}</span>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="-mt-[15px] flex gap-1 px-3">
                        {[1, 2, 3, 4].map((step) => (
                          <div
                            key={step}
                            className={`h-1 flex-1 rounded-full ${
                              step < config.step
                                ? "bg-[#39764d]"
                                : "bg-[#e4e9e4]"
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* PRODUCTS */}
                    <div className="mt-5 flex gap-2 overflow-x-auto hide-scrollbar">
                      {order.items.length > 0 ? (
                        order.items.map((item, itemIndex) => {
                          const imageUrl = getImageUrl(item.image);

                          return imageUrl ? (
                            <img
                              key={`${order.id}-${itemIndex}`}
                              src={imageUrl}
                              alt={item.name || "Order item"}
                              className="h-14 w-14 shrink-0 rounded-xl border border-[#e4e8e3] object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div
                              key={`${order.id}-${itemIndex}`}
                              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#eef2ed] text-[#738078]"
                            >
                              <Package className="h-5 w-5" />
                            </div>
                          );
                        })
                      ) : (
                        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#eef2ed] text-[#738078]">
                          <Package className="h-5 w-5" />
                        </div>
                      )}
                    </div>

                    {/* META */}
                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-[#f7f8f4] p-3">
                        <p className="flex items-center gap-1.5 text-[9px] uppercase tracking-wider text-[#8b948e]">
                          <WalletCards className="h-3.5 w-3.5 text-[#39764d]" />
                          Payment
                        </p>
                        <p className="mt-1 text-xs font-semibold text-[#31453a]">
                          {paymentLabel}
                        </p>
                      </div>

                      <div className="rounded-xl bg-[#f7f8f4] p-3 text-right">
                        <p className="flex items-center justify-end gap-1.5 text-[9px] uppercase tracking-wider text-[#8b948e]">
                          <CalendarDays className="h-3.5 w-3.5 text-[#39764d]" />
                          Date
                        </p>
                        <p className="mt-1 text-xs font-semibold text-[#31453a]">
                          {formattedDate || "—"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between rounded-xl bg-[#edf4ea] p-3">
                      <div>
                        <p className="text-[9px] uppercase tracking-wider text-[#7f8a82]">
                          {order.items.length}{" "}
                          {order.items.length === 1 ? "item" : "items"}
                        </p>
                        <p className="mt-1 font-display text-lg font-bold text-[#293a30]">
                          Order Total
                        </p>
                      </div>

                      <p className="text-xl font-bold text-[#235c3a]">
                        ₹{totalAmount.toLocaleString("en-IN")}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/track?order=${encodeURIComponent(order.id)}`
                        )
                      }
                      className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1f5b3a] text-sm font-semibold text-white shadow-[0_12px_26px_rgba(31,91,58,0.18)]"
                    >
                      <Truck className="h-4 w-4" />
                      Track Order
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </main>
      )}

      <BottomNav />
    </div>
  );
}

