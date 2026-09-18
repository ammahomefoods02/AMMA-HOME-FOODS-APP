import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  LayoutGrid,
  Search,
  ShoppingBag,
  User,
} from "lucide-react";

import { useCart } from "@/context/CartContext";

const navItems = [
  { icon: Home, label: "Home", path: "/home" },
  { icon: LayoutGrid, label: "Menu", path: "/menu" },
  { icon: Search, label: "Search", path: "/search" },
  { icon: ShoppingBag, label: "Cart", path: "/cart" },
  { icon: User, label: "Profile", path: "/profile" },
];

export default function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { totalItems } = useCart();

  const [showNav, setShowNav] = useState(true);

  useEffect(() => {
    let lastScrollY = window.scrollY;

    const handleScroll = () => {
      const currentScrollY = window.scrollY;

      if (currentScrollY > lastScrollY && currentScrollY > 90) {
        setShowNav(false);
      } else {
        setShowNav(true);
      }

      lastScrollY = currentScrollY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <nav
      className={`safe-bottom fixed bottom-2 left-3 right-3 z-[70] transition-all duration-300 ${
        showNav ? "translate-y-0 opacity-100" : "translate-y-24 opacity-0"
      }`}
    >
      <div className="mx-auto max-w-md rounded-[1.7rem] border border-white/90 bg-white/88 px-2 py-2 shadow-[0_18px_55px_rgba(27,64,42,0.18)] backdrop-blur-2xl">
        <div className="flex items-center justify-around">
          {navItems.map(({ icon: Icon, label, path }) => {
            const active =
              location.pathname === path ||
              (path === "/menu" &&
                (location.pathname === "/pickles" ||
                  location.pathname === "/pindi-vantalu"));

            const isSearch = label === "Search";

            return (
              <button
                key={path}
                type="button"
                onClick={() => navigate(path)}
                className={`relative flex min-w-[58px] flex-col items-center justify-center transition active:scale-95 ${
                  isSearch ? "-mt-5" : "py-1"
                }`}
              >
                <div
                  className={`relative flex items-center justify-center transition-all ${
                    isSearch
                      ? "h-12 w-12 rounded-2xl bg-[#1f5b3a] text-white shadow-[0_10px_25px_rgba(31,91,58,0.28)]"
                      : active
                        ? "h-9 w-9 rounded-xl bg-[#e8f1e6] text-[#2f6945]"
                        : "h-9 w-9 text-[#7e8981]"
                  }`}
                >
                  <Icon
                    className={isSearch ? "h-5 w-5" : "h-[19px] w-[19px]"}
                    strokeWidth={active || isSearch ? 2.4 : 1.9}
                  />

                  {label === "Cart" && totalItems > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#d3a84e] px-1 text-[9px] font-bold text-[#1e3928] shadow-sm">
                      {totalItems > 99 ? "99+" : totalItems}
                    </span>
                  )}
                </div>

                <span
                  className={`mt-0.5 text-[9px] font-semibold ${
                    isSearch
                      ? "text-[#2f6945]"
                      : active
                        ? "text-[#2f6945]"
                        : "text-[#8b948e]"
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
