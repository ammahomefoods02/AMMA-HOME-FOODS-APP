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
import { useEffect } from "react";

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

export default function Orders() {
  const navigate = useNavigate();
  const { orders, user } = useAuth();
  
  useEffect(() => {
    if (!user) {
      navigate("/login");
      return;
    }

    // Refresh orders whenever My Orders page opens
    // fetchOrders();
  }, [user, navigate]);

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background pb-20">

      {/* Header */}
      <div className="gradient-brand px-4 pt-3 pb-4 safe-top flex items-center gap-3">
        <button
          onClick={() => navigate(-1)}
          className="p-1"
          type="button"
        >
          <ArrowLeft
            size={22}
            style={{ color: "hsl(40 100% 97%)" }}
          />
        </button>

        <h1
          className="text-lg font-bold"
          style={{ color: "hsl(40 100% 97%)" }}
        >
          My Orders
        </h1>
      </div>

      {/* No Orders */}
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

        /* Orders */
        <div className="px-4 py-4 space-y-3">

          {orders.map((order) => {

            const config =
              statusConfig[
                order.status as keyof typeof statusConfig
              ] || statusConfig.pending;

            const StatusIcon = config.icon;

            return (
              <div
                key={order.id}
                className="bg-card rounded-2xl p-4 border border-border animate-fade-in"
              >

                {/* Order number + status */}
                <div className="flex justify-between items-start gap-3">

                  <div>
                    <p className="text-xs text-muted-foreground">
                      Order ID
                    </p>

                    <p className="font-bold text-sm text-foreground">
                      {order.order_number}
                    </p>
                  </div>

                  <div
                    className={`flex items-center gap-1 ${config.color}`}
                  >
                    <StatusIcon size={14} />

                    <span className="text-xs font-semibold">
                      {config.label}
                    </span>
                  </div>

                </div>

                {/* Progress */}
                <div className="flex gap-1 mt-3">
                  {[1, 2, 3, 4, 5].map((step) => (
                    <div
                      key={step}
                      className={`flex-1 h-1 rounded-full ${
                        step <= config.step
                          ? "gradient-golden"
                          : "bg-muted"
                      }`}
                    />
                  ))}
                </div>

                {/* Items */}
                <div className="mt-3 flex gap-2 overflow-x-auto hide-scrollbar">

                  {order.items.map((item, index) => (

                    item.image ? (
                      <img
                        key={index}
                        src={item.image}
                        alt={item.name}
                        className="w-12 h-12 rounded-lg object-cover shrink-0"
                        loading="lazy"
                      />
                    ) : (
                      <div
                        key={index}
                        className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center shrink-0"
                      >
                        <Package size={18} />
                      </div>
                    )

                  ))}

                </div>

                {/* Total / Payment / Date */}
                <div className="flex justify-between items-center mt-3 pt-3 border-t border-border">

                  <div>

                    <p className="text-xs text-muted-foreground">
                      {order.items.length}{" "}
                      {order.items.length === 1 ? "item" : "items"}
                      {" • "}
                      {order.payment_method === "cod"
                        ? "COD"
                        : "Paid Online"}
                    </p>

                    <p className="font-bold text-foreground">
                      ₹{order.total_amount}
                    </p>

                  </div>

                  <p className="text-xs text-muted-foreground">
                    {new Date(order.created_at).toLocaleDateString(
                      "en-IN"
                    )}
                  </p>

                </div>

                {/* Track */}
                <button
                  type="button"
                  onClick={() =>
                    navigate(`/track?order=${order.id}`)
                  }
                  className="w-full mt-3 py-2 rounded-lg bg-muted text-sm font-semibold text-foreground"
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