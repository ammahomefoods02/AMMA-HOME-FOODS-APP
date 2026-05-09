import {
  Home,
  Search,
  ShoppingCart,
  User,
  LayoutGrid,
} from 'lucide-react';

import {
  useLocation,
  useNavigate,
} from 'react-router-dom';

import { useCart } from '@/context/CartContext';
import { useEffect, useState } from 'react';

const navItems = [
  { icon: Home, label: 'Home', path: '/home' },
  { icon: LayoutGrid, label: 'Menu', path: '/menu' },
  { icon: Search, label: 'Search', path: '/search' },
  { icon: ShoppingCart, label: 'Cart', path: '/cart' },
  { icon: User, label: 'Profile', path: '/profile' },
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

      if (
        currentScrollY > lastScrollY &&
        currentScrollY > 80
      ) {
        setShowNav(false);
      } else {
        setShowNav(true);
      }

      lastScrollY = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll);

    return () =>
      window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <nav
      className={`fixed bottom-0 left-0 right-0 z-50 bg-card border-t border-border safe-bottom transition-transform duration-300 ${
        showNav
          ? 'translate-y-0'
          : 'translate-y-full'
      }`}
    >
      <div className="max-w-md mx-auto flex items-center justify-around py-2">
        {navItems.map(({ icon: Icon, label, path }) => {
          const active =
            location.pathname === path ||
            (path === '/menu' &&
              (location.pathname === '/pickles' ||
                location.pathname === '/pindi-vantalu'));

          return (
            <button
              key={path}
              onClick={() => navigate(path)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 transition-colors relative ${
                active
                  ? 'text-accent'
                  : 'text-muted-foreground'
              }`}
            >
              <div className="relative">
                <Icon
                  size={22}
                  strokeWidth={active ? 2.5 : 1.8}
                />

                {label === 'Cart' &&
                  totalItems > 0 && (
                    <span className="absolute -top-2 -right-2 w-4 h-4 rounded-full gradient-golden text-[10px] font-bold flex items-center justify-center text-accent-foreground">
                      {totalItems}
                    </span>
                  )}
              </div>

              <span
                className={`text-[10px] ${
                  active
                    ? 'font-semibold'
                    : 'font-medium'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}