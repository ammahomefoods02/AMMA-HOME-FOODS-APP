import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { X } from "lucide-react";
import { useCart } from "@/context/CartContext";

export default function FloatingCartBar() {
  const navigate = useNavigate();
  const location = useLocation();

  const { totalItems, items, removeFromCart } = useCart();
  const [navVisible, setNavVisible] = useState(true);

  useEffect(() => {
    let lastY = window.scrollY;

    const handleScroll = () => {
      const currentY = window.scrollY;

      if (currentY > lastY && currentY > 80) {
        setNavVisible(false);
      } else {
        setNavVisible(true);
      }

      lastY = currentY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const hiddenPages = [
    "/",
    "/login",
    "/signup",
    "/forgot-password",
    "/profile",
    "/orders",
    "/cart",
    "/checkout",
    "/admin",
  ];

  if (totalItems === 0 || hiddenPages.includes(location.pathname)) {
    return null;
  }

  const firstItem = items[0];

  return (
    <div
      className={`fixed left-0 right-0 z-50 flex justify-center px-4 transition-all duration-300 ${
        navVisible ? "bottom-16" : "bottom-2"
      }`}
    >
      <div className="max-w-md w-full bg-white rounded-full shadow-xl border border-border px-3 py-2 flex items-center gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <img
            src={firstItem.product.image}
            alt={firstItem.product.name}
            className="w-10 h-10 rounded-full object-cover"
          />

          <div className="min-w-0">
            <p className="text-sm font-bold truncate">
              {firstItem.product.name}
            </p>
            <button
              type="button"
              onClick={() => navigate("/cart")}
              className="text-xs text-red-500 font-semibold"
            >
              View Menu ›
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate("/cart")}
          className="bg-red-500 text-white rounded-full px-5 py-2 font-bold text-sm leading-tight"
        >
          View Cart
          <br />
          <span className="text-xs font-medium">
            {totalItems} item{totalItems > 1 ? "s" : ""}
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            removeFromCart(firstItem.product.id, firstItem.variant.weight)
          }
          className="w-7 h-7 rounded-full bg-muted text-muted-foreground flex items-center justify-center"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}