import { useEffect, useState } from "react";
import {
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  ChevronRight,
  ShoppingBag,
  X,
} from "lucide-react";

import { useCart } from "@/context/CartContext";

export default function FloatingCartBar() {
  const navigate = useNavigate();
  const location = useLocation();

  const {
    totalItems,
    items,
    removeFromCart,
  } = useCart();

  const [navVisible, setNavVisible] =
    useState(true);

  useEffect(() => {
    let lastY = window.scrollY;

    const handleScroll = () => {
      const currentY = window.scrollY;

      if (
        currentY > lastY &&
        currentY > 90
      ) {
        setNavVisible(false);
      } else {
        setNavVisible(true);
      }

      lastY = currentY;
    };

    window.addEventListener(
      "scroll",
      handleScroll,
      { passive: true }
    );

    return () =>
      window.removeEventListener(
        "scroll",
        handleScroll
      );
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

  if (
    totalItems === 0 ||
    hiddenPages.includes(location.pathname)
  ) {
    return null;
  }

  const firstItem = items[0];

  return (
    <div
      className={`fixed left-3 right-3 z-[65] transition-all duration-300 ${
        navVisible
          ? "bottom-[86px] translate-y-0 opacity-100"
          : "bottom-3 translate-y-0 opacity-100"
      }`}
    >
      <div className="mx-auto flex max-w-md items-center gap-3 rounded-[1.5rem] border border-white/90 bg-[#173f2d]/95 p-2.5 shadow-[0_18px_50px_rgba(20,61,41,0.27)] backdrop-blur-2xl">
        <img
          src={firstItem.product.image}
          alt={firstItem.product.name}
          className="h-11 w-11 shrink-0 rounded-xl border border-white/15 object-cover"
        />

        <button
          type="button"
          onClick={() => navigate("/cart")}
          className="min-w-0 flex-1 text-left"
        >
          <p className="truncate text-xs font-bold text-white">
            {firstItem.product.name}
          </p>

          <p className="mt-1 text-[10px] font-medium text-white/55">
            {totalItems} item{totalItems === 1 ? "" : "s"} in your cart
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate("/cart")}
          className="flex h-10 items-center gap-1.5 rounded-xl bg-[#e1c26f] px-3 text-[10px] font-bold text-[#23402c] shadow-lg active:scale-95"
        >
          <ShoppingBag className="h-3.5 w-3.5" />
          View Cart
          <ChevronRight className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() =>
            removeFromCart(
              firstItem.product.id,
              firstItem.variant.weight
            )
          }
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white/60 active:bg-white/15"
          aria-label="Remove first item"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
