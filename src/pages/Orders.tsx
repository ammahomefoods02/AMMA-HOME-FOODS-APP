import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Package,
  CheckCircle2,
  Truck,
  Clock,
  ChefHat,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import BottomNav from "@/components/BottomNav";

const statusConfig = {
  pending: {
    icon: Clock,
    label: "Order Placed",
    color: "text-accent",
    step: 1,
  },

  confirmed: {
    icon: CheckCircle2,
    label: "Confirmed",
    color: "text-brand-golden",
    step: 2,
  },

  preparing: {
    icon: ChefHat,
    label: "Preparing",
    color: "text-brand-orange",
    step: 3,
  },

  shipped: {
    icon: Truck,
    label: "Shipped",
    color: "text-primary",
    step: 4,
  },

  delivered: {
    icon: Package,
    label: "Delivered",
    color: "text-success",
    step: 5,
  },
} as const;

type OrderStatus = keyof typeof statusConfig;

function normalizeStatus(status?: string): OrderStatus {
  const value = String(status ?? "pending")
    .trim()
    .toLowerCase();

  switch (value) {
    case "placed":
    case "pending":
    case "order placed":
      return "pending";

    case "confirmed":
    case "confirm":
      return "confirmed";

    case "preparing":
    case "preparing order":
      return "preparing";

    case "shipped":
    case "shipping":
      return "shipped";

    case "delivered":
      return "delivered";

    default:
      return "pending";
  }
}

function getImageUrl(image?: string): string | null {
  if (!image) {
    return null;
  }

  const value = image.trim();

  if (!value) {
    return null;
  }

  if (
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("data:")
  ) {
    return value;
  }

  if (value.startsWith("/")) {
    return value;
  }

  return `/${value}`;
}

export default function Orders() {
  const navigate = useNavigate();

  const {
    orders,
    user,
    fetchOrders,
  } = useAuth();

  useEffect(() => {
    if (!user) {
      navigate("/login", {
        replace: true,
      });

      return;
    }

    fetchOrders();
  }, [user, navigate, fetchOrders]);

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <div className="gradient-brand px-4 pt-3 pb-4 safe-top flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="p-1 rounded-lg"
          aria-label="Go back"
        >
          <ArrowLeft
            size={22}
            style={{
              color: "hsl(40 100% 97%)",
            }}
          />
        </button>

        <h1
          className="text-lg font-bold"
          style={{
            color: "hsl(40 100% 97%)",
          }}
        >
          My Orders
        </h1>
      </div>

      {/* Empty state */}
      {orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 px-6">
          <Package
            size={64}
            className="text-muted-foreground/30"
          />

          <h2 className="text-lg font-bold text-foreground mt-4">
            No orders yet
          </h2>

          <p className="text-sm text-muted-foreground mt-1 text-center">
            Start ordering delicious pickles!
          </p>

          <button
            type="button"
            onClick={() => navigate("/")}
            className="mt-4 gradient-golden text-accent-foreground font-bold px-6 py-2 rounded-xl"
          >
            Shop Now
          </button>
        </div>
      ) : (
        <div className="px-4 py-4 space-y-3">
          {orders.map((order) => {
            const currentStatus = normalizeStatus(
              order.status
            );

            const config =
              statusConfig[currentStatus];

            const StatusIcon = config.icon;

            const paymentMethod = String(
              order.payment_method ?? "cod"
            )
              .trim()
              .toLowerCase();

            const paymentLabel =
              paymentMethod === "cod"
                ? "COD"
                : "Paid Online";

            const totalAmount = Number(
              order.total_amount ?? 0
            );

            const orderDate = order.created_at
              ? new Date(order.created_at)
              : null;

            const formattedDate =
              orderDate &&
              !Number.isNaN(
                orderDate.getTime()
              )
                ? orderDate.toLocaleDateString(
                    "en-IN",
                    {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    }
                  )
                : "";

            return (
              <div
                key={order.id}
                className="bg-card rounded-2xl p-4 border border-border animate-fade-in"
              >
                {/* Order ID + status */}
                <div className="flex justify-between items-start gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">
                      Order ID
                    </p>

                    <p className="font-bold text-sm text-foreground break-all">
                      {order.order_number || order.id}
                    </p>
                  </div>

                  <div
                    className={`flex items-center gap-1 shrink-0 ${config.color}`}
                  >
                    <StatusIcon size={14} />

                    <span className="text-xs font-semibold">
                      {config.label}
                    </span>
                  </div>
                </div>

                {/* Progress */}
                <div className="flex gap-1 mt-3">
                  {[1, 2, 3, 4, 5].map(
                    (step) => (
                      <div
                        key={step}
                        className={`flex-1 h-1 rounded-full ${
                          step <= config.step
                            ? "gradient-golden"
                            : "bg-muted"
                        }`}
                      />
                    )
                  )}
                </div>

                {/* Items */}
                <div className="mt-3 flex gap-2 overflow-x-auto hide-scrollbar">
                  {order.items.length > 0 ? (
                    order.items.map(
                      (item, index) => {
                        const imageUrl =
                          getImageUrl(
                            item.image
                          );

                        return imageUrl ? (
                          <img
                            key={`${order.id}-${index}`}
                            src={imageUrl}
                            alt={
                              item.name ||
                              "Order item"
                            }
                            className="w-12 h-12 rounded-lg object-cover shrink-0"
                            loading="lazy"
                          />
                        ) : (
                          <div
                            key={`${order.id}-${index}`}
                            className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center shrink-0"
                          >
                            <Package size={18} />
                          </div>
                        );
                      }
                    )
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center">
                      <Package size={18} />
                    </div>
                  )}
                </div>

                {/* Total / payment / date */}
                <div className="flex justify-between items-center gap-3 mt-3 pt-3 border-t border-border">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {order.items.length}{" "}
                      {order.items.length === 1
                        ? "item"
                        : "items"}{" "}
                      • {paymentLabel}
                    </p>

                    <p className="font-bold text-foreground">
                      ₹
                      {totalAmount.toLocaleString(
                        "en-IN"
                      )}
                    </p>
                  </div>

                  {formattedDate && (
                    <p className="text-xs text-muted-foreground shrink-0">
                      {formattedDate}
                    </p>
                  )}
                </div>

                {/* Track order */}
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `/track?order=${encodeURIComponent(
                        order.id
                      )}`
                    )
                  }
                  className="w-full mt-3 py-2 rounded-lg bg-muted text-sm font-semibold text-foreground hover:bg-muted/80 transition-colors"
                >
                  Track Order
                </button>
              </div>
            );
          })}
        </div>
      )}

      <BottomNav />
    </div>
  );
}