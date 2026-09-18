import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  Sparkles,
  ShoppingCart,
  User,
  X,
  ChevronUp,
  Utensils,
  Heart,
  LayoutGrid,
  Image,
  Phone,
  Info,
  Package,
  Truck,
  ShoppingBag,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { getCartCount } from "@/lib/cart";

/* =========================================================
   SERVICES
========================================================= */

const services = [
  {
    label: "Pindi Vantalu",
    icon: Utensils,
    type: "page",
    path: "/pindi-vantalu",
  },
  {
    label: "Pickles",
    icon: Heart,
    type: "page",
    path: "/pickles",
  },
  {
    label: "About Us",
    icon: Info,
    type: "section",
    id: "about",
  },
  {
    label: "Our Menu",
    icon: LayoutGrid,
    type: "section",
    id: "menu",
  },
  {
    label: "Gallery",
    icon: Image,
    type: "section",
    id: "gallery",
  },
  {
    label: "Contact",
    icon: Phone,
    type: "section",
    id: "contact",
  },
];

/* =========================================================
   MOBILE BOTTOM NAV
========================================================= */

const MobileBottomNav = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [servicesOpen, setServicesOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  /* =======================================================
     CART COUNT
  ======================================================= */

  useEffect(() => {
    const updateCart = () => {
      setCartCount(getCartCount());
    };

    updateCart();

    const timer = window.setInterval(updateCart, 700);

    return () => {
      window.clearInterval(timer);
    };
  }, []);

  /* =======================================================
     CLOSE MENUS WHEN ROUTE CHANGES
  ======================================================= */

  useEffect(() => {
    setServicesOpen(false);
    setOrdersOpen(false);
  }, [location.pathname]);

  /* =======================================================
     RETURN TO HOME + SECTION
  ======================================================= */

  useEffect(() => {
    if (location.pathname !== "/") {
      return;
    }

    const target = sessionStorage.getItem("mobileScrollTarget");

    if (!target) {
      return;
    }

    sessionStorage.removeItem("mobileScrollTarget");

    let attempts = 0;
    let timer: number | undefined;

    const findSection = () => {
      const element = document.getElementById(target);

      if (element) {
        const offset = 80;

        const top =
          element.getBoundingClientRect().top +
          window.scrollY -
          offset;

        window.scrollTo({
          top,
          behavior: "smooth",
        });

        return;
      }

      attempts++;

      if (attempts < 30) {
        timer = window.setTimeout(findSection, 100);
      }
    };

    timer = window.setTimeout(findSection, 100);

    return () => {
      if (timer !== undefined) {
        window.clearTimeout(timer);
      }
    };
  }, [location.pathname]);

  /* =======================================================
     CLOSE ALL
  ======================================================= */

  const closeAll = () => {
    setServicesOpen(false);
    setOrdersOpen(false);
  };

  /* =======================================================
     HOME
  ======================================================= */

  const goHome = () => {
    closeAll();

    if (location.pathname === "/") {
      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } else {
      navigate("/");
    }
  };

  /* =======================================================
     SECTION SCROLL
  ======================================================= */

  const goToSection = (id: string) => {
    closeAll();

    if (location.pathname === "/") {
      const element = document.getElementById(id);

      if (!element) {
        console.warn(`Section not found: ${id}`);
        return;
      }

      const offset = 80;

      const top =
        element.getBoundingClientRect().top +
        window.scrollY -
        offset;

      window.scrollTo({
        top,
        behavior: "smooth",
      });

      return;
    }

    sessionStorage.setItem("mobileScrollTarget", id);
    navigate("/");
  };

  /* =======================================================
     SERVICES
  ======================================================= */

  const handleService = (item: (typeof services)[number]) => {
    closeAll();

    if (item.type === "page" && item.path) {
      navigate(item.path);
      return;
    }

    if (item.type === "section" && item.id) {
      goToSection(item.id);
    }
  };

  /* =======================================================
     CART
  ======================================================= */

  const goCart = () => {
    closeAll();
    navigate("/cart");
  };

  /* =======================================================
     ACCOUNT
  ======================================================= */

  const goAccount = () => {
    closeAll();
    navigate("/account");
  };

  /* =======================================================
     TRACK ORDER
  ======================================================= */

  const goTrackOrder = () => {
    closeAll();
    navigate("/track");
  };

  /* =======================================================
     ACTIVE STATES
  ======================================================= */

  const homeActive =
    location.pathname === "/" ||
    location.pathname === "/home";

  const accountActive =
    location.pathname === "/account" ||
    location.pathname === "/profile";

  const cartActive =
    location.pathname === "/cart" ||
    location.pathname === "/checkout";

  return (
    <>
      {/* =====================================================
          SERVICES POPUP
      ===================================================== */}

      <AnimatePresence>
        {servicesOpen && (
          <>
            {/* BACKDROP */}

            <motion.button
              type="button"
              aria-label="Close services"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setServicesOpen(false)}
              className="
                fixed
                inset-0
                z-[80]
                bg-black/45
                backdrop-blur-[3px]
                lg:hidden
                cursor-default
              "
            />

            {/* SERVICES CARD */}

            <motion.div
              initial={{
                opacity: 0,
                y: 80,
                scale: 0.92,
              }}
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
              }}
              exit={{
                opacity: 0,
                y: 80,
                scale: 0.92,
              }}
              transition={{
                type: "spring",
                stiffness: 360,
                damping: 28,
              }}
              className="
                fixed
                bottom-[92px]
                left-3
                right-3
                z-[90]
                lg:hidden
              "
            >
              <div
                className="
                  mx-auto
                  max-w-md
                  overflow-hidden
                  rounded-[30px]
                  border
                  border-white/15
                  bg-primary/95
                  p-4
                  shadow-[0_20px_60px_rgba(0,0,0,0.35)]
                  backdrop-blur-2xl
                "
              >
                {/* HEADER */}

                <div className="mb-4 flex items-center justify-between px-1">
                  <div>
                    <p
                      className="
                        mb-1
                        text-[9px]
                        font-bold
                        uppercase
                        tracking-[0.28em]
                        text-secondary
                      "
                    >
                      Explore Amma
                    </p>

                    <h3
                      className="
                        text-xl
                        font-bold
                        text-primary-foreground
                      "
                    >
                      Discover More
                    </h3>
                  </div>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.85 }}
                    onClick={() => setServicesOpen(false)}
                    className="
                      flex
                      h-9
                      w-9
                      items-center
                      justify-center
                      rounded-full
                      bg-white/10
                      text-primary-foreground
                    "
                  >
                    <X className="h-5 w-5" />
                  </motion.button>
                </div>

                {/* SERVICES */}

                <div className="grid grid-cols-2 gap-2.5">
                  {services.map((item, index) => {
                    const Icon = item.icon;

                    return (
                      <motion.button
                        key={item.label}
                        type="button"
                        initial={{
                          opacity: 0,
                          y: 15,
                        }}
                        animate={{
                          opacity: 1,
                          y: 0,
                        }}
                        transition={{
                          delay: index * 0.035,
                        }}
                        whileTap={{
                          scale: 0.95,
                        }}
                        onClick={() => handleService(item)}
                        className="
                          group
                          flex
                          min-h-[70px]
                          items-center
                          gap-3
                          rounded-2xl
                          border
                          border-white/10
                          bg-white/5
                          px-3
                          py-3
                          text-left
                          transition-colors
                          hover:bg-white/10
                          active:bg-white/15
                        "
                      >
                        <span
                          className="
                            flex
                            h-10
                            w-10
                            shrink-0
                            items-center
                            justify-center
                            rounded-xl
                            bg-secondary/15
                            text-secondary
                            transition-transform
                            group-active:scale-90
                          "
                        >
                          <Icon className="h-5 w-5" />
                        </span>

                        <span
                          className="
                            text-[12px]
                            font-semibold
                            leading-tight
                            text-primary-foreground
                          "
                        >
                          {item.label}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>

                {/* TRACK ORDER */}

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={goTrackOrder}
                  className="
                    mt-3
                    flex
                    w-full
                    items-center
                    justify-between
                    rounded-2xl
                    border
                    border-secondary/20
                    bg-[#dcebdd]/55
                    px-4
                    py-3
                  "
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="
                        flex
                        h-10
                        w-10
                        items-center
                        justify-center
                        rounded-xl
                        bg-secondary/20
                        text-secondary
                      "
                    >
                      <Truck className="h-5 w-5" />
                    </span>

                    <div className="text-left">
                      <p className="text-sm font-bold text-primary-foreground">
                        Track Your Order
                      </p>

                      <p className="text-[10px] text-primary-foreground/60">
                        Check your delivery status
                      </p>
                    </div>
                  </div>

                  <ChevronUp className="h-4 w-4 rotate-90 text-secondary" />
                </motion.button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* =====================================================
          CART / ORDER POPUP
      ===================================================== */}

      <AnimatePresence>
        {ordersOpen && (
          <>
            <motion.button
              type="button"
              aria-label="Close orders"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOrdersOpen(false)}
              className="
                fixed
                inset-0
                z-[80]
                bg-black/45
                backdrop-blur-[3px]
                lg:hidden
              "
            />

            <motion.div
              initial={{
                opacity: 0,
                y: 80,
                scale: 0.92,
              }}
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
              }}
              exit={{
                opacity: 0,
                y: 80,
                scale: 0.92,
              }}
              transition={{
                type: "spring",
                stiffness: 360,
                damping: 28,
              }}
              className="
                fixed
                bottom-[92px]
                left-3
                right-3
                z-[90]
                lg:hidden
              "
            >
              <div
                className="
                  mx-auto
                  max-w-md
                  rounded-[30px]
                  border
                  border-white/15
                  bg-primary/95
                  p-4
                  shadow-2xl
                  backdrop-blur-2xl
                "
              >
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <p
                      className="
                        text-[9px]
                        font-bold
                        uppercase
                        tracking-[0.28em]
                        text-secondary
                      "
                    >
                      Shopping
                    </p>

                    <h3 className="text-xl font-bold text-primary-foreground">
                      Your Order
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => setOrdersOpen(false)}
                    className="
                      flex
                      h-9
                      w-9
                      items-center
                      justify-center
                      rounded-full
                      bg-white/10
                      text-primary-foreground
                    "
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {/* CART */}

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={goCart}
                    className="
                      relative
                      flex
                      min-h-[105px]
                      flex-col
                      items-center
                      justify-center
                      gap-2
                      rounded-2xl
                      border
                      border-white/10
                      bg-white/5
                      text-primary-foreground
                    "
                  >
                    <ShoppingCart className="h-7 w-7 text-secondary" />

                    <span className="text-sm font-bold">
                      My Cart
                    </span>

                    {cartCount > 0 && (
                      <motion.span
                        initial={{
                          scale: 0,
                        }}
                        animate={{
                          scale: 1,
                        }}
                        className="
                          absolute
                          right-4
                          top-3
                          flex
                          h-6
                          min-w-6
                          items-center
                          justify-center
                          rounded-full
                          bg-secondary
                          px-1
                          text-[10px]
                          font-bold
                          text-secondary-foreground
                        "
                      >
                        {cartCount > 99 ? "99+" : cartCount}
                      </motion.span>
                    )}
                  </motion.button>

                  {/* TRACK */}

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={goTrackOrder}
                    className="
                      flex
                      min-h-[105px]
                      flex-col
                      items-center
                      justify-center
                      gap-2
                      rounded-2xl
                      border
                      border-white/10
                      bg-white/5
                      text-primary-foreground
                    "
                  >
                    <Package className="h-7 w-7 text-secondary" />

                    <span className="text-sm font-bold">
                      Track Order
                    </span>
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* =====================================================
          FLOATING CART BUTTON
      ===================================================== */}

      <AnimatePresence>
        {cartCount > 0 && !ordersOpen && (
          <motion.button
            type="button"
            initial={{
              opacity: 0,
              scale: 0,
              y: 20,
            }}
            animate={{
              opacity: 1,
              scale: 1,
              y: 0,
            }}
            exit={{
              opacity: 0,
              scale: 0,
              y: 20,
            }}
            whileTap={{
              scale: 0.88,
            }}
            onClick={goCart}
            className="
              fixed
              bottom-[92px]
              right-5
              z-[95]
              flex
              h-12
              w-12
              items-center
              justify-center
              rounded-full
              border-2
              border-background
              bg-secondary
              text-secondary-foreground
              shadow-[0_8px_30px_rgba(0,0,0,0.3)]
              lg:hidden
            "
          >
            <motion.div
              animate={{
                y: [0, -2, 0],
              }}
              transition={{
                duration: 1.5,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <ShoppingBag className="h-5 w-5" />
            </motion.div>

            <span
              className="
                absolute
                -right-1
                -top-1
                flex
                h-5
                min-w-5
                items-center
                justify-center
                rounded-full
                bg-primary
                px-1
                text-[9px]
                font-bold
                text-primary-foreground
              "
            >
              {cartCount > 99 ? "99+" : cartCount}
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* =====================================================
          MAIN BOTTOM NAV
      ===================================================== */}

      <div
        className="
          fixed
          bottom-0
          left-0
          right-0
          z-[100]
          px-3
          pb-[calc(env(safe-area-inset-bottom)+8px)]
          lg:hidden
        "
      >
        <div className="mx-auto max-w-md">
          <div
            className="
              relative
              overflow-hidden
              rounded-[28px]
              border
              border-white/15
              bg-primary/90
              px-2
              py-2
              shadow-[0_-10px_35px_rgba(49,83,58,0.14)]
              backdrop-blur-2xl
            "
          >
            {/* Background glow */}

            <motion.div
              className="
                pointer-events-none
                absolute
                -inset-10
                rounded-full
                bg-[#dcebdd]/55
                blur-3xl
              "
              animate={{
                opacity: [0.35, 0.6, 0.35],
              }}
              transition={{
                duration: 4,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />

            {/* Navigation */}

            <div className="relative grid grid-cols-4 items-center">
              {/* HOME */}

              <NavButton
                label="Home"
                active={homeActive}
                onClick={goHome}
              >
                <Home className="h-5 w-5" />
              </NavButton>

              {/* SERVICES */}

              <NavButton
                label="Explore"
                active={servicesOpen}
                onClick={() => {
                  setOrdersOpen(false);
                  setServicesOpen((value) => !value);
                }}
              >
                {servicesOpen ? (
                  <ChevronUp className="h-5 w-5" />
                ) : (
                  <Sparkles className="h-5 w-5" />
                )}
              </NavButton>

              {/* CART / ORDERS */}

              <NavButton
                label="Cart"
                active={ordersOpen || cartActive}
                onClick={() => {
                  setServicesOpen(false);
                  setOrdersOpen((value) => !value);
                }}
                badge={cartCount}
              >
                {ordersOpen ? (
                  <ChevronUp className="h-5 w-5" />
                ) : (
                  <ShoppingCart className="h-5 w-5" />
                )}
              </NavButton>

              {/* ACCOUNT */}

              <NavButton
                label="Account"
                active={accountActive}
                onClick={goAccount}
              >
                <User className="h-5 w-5" />
              </NavButton>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

/* =========================================================
   NAV BUTTON
========================================================= */

interface NavButtonProps {
  children: React.ReactNode;
  label: string;
  active?: boolean;
  onClick: () => void;
  badge?: number;
}

const NavButton = ({
  children,
  label,
  active = false,
  onClick,
  badge = 0,
}: NavButtonProps) => {
  return (
    <motion.button
      type="button"
      whileTap={{
        scale: 0.9,
      }}
      onClick={onClick}
      className="
        relative
        flex
        min-h-[62px]
        flex-1
        flex-col
        items-center
        justify-center
        gap-1
        rounded-2xl
        outline-none
        touch-manipulation
      "
    >
      {/* Active pill */}

      <AnimatePresence>
        {active && (
          <motion.span
            layoutId="mobile-nav-active"
            initial={{
              opacity: 0,
              scale: 0.7,
            }}
            animate={{
              opacity: 1,
              scale: 1,
            }}
            exit={{
              opacity: 0,
              scale: 0.7,
            }}
            transition={{
              type: "spring",
              stiffness: 500,
              damping: 30,
            }}
            className="
              absolute
              inset-1
              rounded-2xl
              bg-[#dcebdd]/55
              ring-1
              ring-secondary/20
            "
          />
        )}
      </AnimatePresence>

      {/* Icon */}

      <motion.span
        animate={{
          y: active ? -2 : 0,
          scale: active ? 1.1 : 1,
        }}
        transition={{
          type: "spring",
          stiffness: 500,
          damping: 24,
        }}
        className={`
          relative
          z-10
          flex
          h-9
          w-9
          items-center
          justify-center
          rounded-xl
          transition-colors
          ${
            active
              ? "text-secondary"
              : "text-primary-foreground/75"
          }
        `}
      >
        {children}

        {/* Badge */}

        {badge > 0 && (
          <motion.span
            initial={{
              scale: 0,
              opacity: 0,
            }}
            animate={{
              scale: 1,
              opacity: 1,
            }}
            className="
              absolute
              -right-2
              -top-2
              flex
              h-[18px]
              min-w-[18px]
              items-center
              justify-center
              rounded-full
              bg-secondary
              px-1
              text-[9px]
              font-bold
              text-secondary-foreground
              shadow-sm
            "
          >
            {badge > 99 ? "99+" : badge}
          </motion.span>
        )}
      </motion.span>

      {/* Label */}

      <motion.span
        animate={{
          opacity: active ? 1 : 0.65,
          y: active ? 0 : 1,
        }}
        transition={{
          duration: 0.2,
        }}
        className={`
          relative
          z-10
          text-[9px]
          font-semibold
          ${
            active
              ? "text-secondary"
              : "text-primary-foreground/70"
          }
        `}
      >
        {label}
      </motion.span>
    </motion.button>
  );
};

export default MobileBottomNav;
