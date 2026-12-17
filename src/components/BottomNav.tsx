import { createPortal } from "react-dom";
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

  // Render outside animated page wrappers. A transformed ancestor changes
  // the containing block for position: fixed, making the nav scroll with
  // the page instead of remaining pinned to the Android/Web viewport.
  return createPortal(
    <nav
      aria-label="Main navigation"
      className="safe-bottom fixed inset-x-0 bottom-0 z-[70] px-3 pt-2"
    >
      <div className="premium-nav mx-auto max-w-md rounded-[1.7rem] px-2 py-2">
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
                aria-label={label}
                aria-current={active ? "page" : undefined}
                onClick={() => navigate(path)}
                className={`premium-press relative flex min-w-[54px] flex-col items-center justify-center transition-transform duration-150 ${
                  isSearch ? "-mt-4" : "py-1"
                }`}
              >
                <div
                  className={`relative flex items-center justify-center transition-colors duration-150 ${
                    isSearch
                      ? "h-12 w-12 rounded-2xl bg-[#1f5b3a] text-white shadow-[0_8px_20px_rgba(31,91,58,0.24)]"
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
                    active || isSearch ? "text-[#2f6945]" : "text-[#8b948e]"
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>,
    document.body
  );
}
