import { useEffect, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";

import {
  ShoppingCart,
  User,
  Home,
  UtensilsCrossed,
  Package,
  Info,
  BookOpen,
  Image,
  Phone,
  Truck,
} from "lucide-react";

import {
  motion,
  AnimatePresence,
} from "framer-motion";

import { getCartCount } from "@/lib/cart";
import logo from "@/assets/logo.jpg";

const navLinks = [
  {
    label: "Home",
    href: "/",
    icon: Home,
  },
  {
    label: "Pindi Vantalu",
    href: "/pindi-vantalu",
    icon: UtensilsCrossed,
  },
  {
    label: "Pickles",
    href: "/pickles",
    icon: Package,
  },
  {
    label: "About",
    href: "/#about",
    icon: Info,
  },
  {
    label: "Menu",
    href: "/#menu",
    icon: BookOpen,
  },
  {
    label: "Gallery",
    href: "/#gallery",
    icon: Image,
  },
  {
    label: "Contact",
    href: "/#contact",
    icon: Phone,
  },
  {
    label: "Track Order",
    href: "/track",
    icon: Truck,
  },
];

const Navbar = () => {
  const [scrolled, setScrolled] =
    useState(false);

  const [cartCount, setCartCount] =
    useState(0);

  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 30);
    };

    handleScroll();

    window.addEventListener(
      "scroll",
      handleScroll,
      {
        passive: true,
      }
    );

    return () => {
      window.removeEventListener(
        "scroll",
        handleScroll
      );
    };
  }, []);

  useEffect(() => {
    const updateCart = () => {
      setCartCount(getCartCount());
    };

    updateCart();

    const interval =
      window.setInterval(
        updateCart,
        1000
      );

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (
      location.pathname !== "/"
    ) {
      return;
    }

    const target =
      sessionStorage.getItem(
        "navbarScrollTarget"
      );

    if (!target) {
      return;
    }

    sessionStorage.removeItem(
      "navbarScrollTarget"
    );

    let attempts = 0;
    let timer:
      | number
      | undefined;

    const findAndScroll = () => {
      const element =
        document.getElementById(
          target
        );

      if (element) {
        const navbarHeight = 120;

        const top =
          element
            .getBoundingClientRect()
            .top +
          window.scrollY -
          navbarHeight;

        window.scrollTo({
          top: Math.max(0, top),
          behavior: "smooth",
        });

        return;
      }

      attempts++;

      if (attempts < 30) {
        timer =
          window.setTimeout(
            findAndScroll,
            80
          );
      }
    };

    timer = window.setTimeout(
      findAndScroll,
      80
    );

    return () => {
      if (
        timer !== undefined
      ) {
        window.clearTimeout(timer);
      }
    };
  }, [location.pathname]);

  const goToSection = (
    id: string
  ) => {
    if (
      location.pathname === "/"
    ) {
      const element =
        document.getElementById(id);

      if (!element) {
        return;
      }

      const navbarHeight = 120;

      const top =
        element
          .getBoundingClientRect()
          .top +
        window.scrollY -
        navbarHeight;

      window.scrollTo({
        top: Math.max(0, top),
        behavior: "smooth",
      });

      window.history.replaceState(
        null,
        "",
        `/#${id}`
      );

      return;
    }

    sessionStorage.setItem(
      "navbarScrollTarget",
      id
    );

    navigate("/");
  };

  const handleSectionClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    event.preventDefault();

    const id =
      href.substring(2);

    goToSection(id);
  };

  const isActivePage = (
    href: string
  ) => {
    if (href === "/") {
      return (
        location.pathname === "/" &&
        !location.hash
      );
    }

    return (
      location.pathname === href
    );
  };

  return (
    <>
      {/* MOBILE BRAND HEADER */}
      <header
        className="
          fixed
          left-0
          right-0
          top-0
          z-[70]
          px-3
          pt-[calc(env(safe-area-inset-top)+8px)]
          lg:hidden
        "
      >
        <motion.div
          initial={{
            opacity: 0,
            y: -12,
          }}
          animate={{
            opacity: 1,
            y: 0,
          }}
          transition={{
            duration: 0.45,
          }}
          className="
            mx-auto
            flex
            max-w-md
            items-center
            justify-between
            rounded-[24px]
            border
            border-[#ddc98f]/45
            bg-[#fffdf7]/92
            px-3
            py-2.5
            shadow-[0_12px_38px_rgba(39,76,52,0.10)]
            backdrop-blur-2xl
          "
        >
          <Link
            to="/"
            aria-label="Amma Home Foods Home"
            className="
              flex
              min-w-0
              items-center
              gap-2.5
            "
          >
            <div
              className="
                h-11
                w-11
                shrink-0
                overflow-hidden
                rounded-full
                border
                border-[#ddc98f]/45
                bg-white
                shadow-sm
              "
            >
              <img
                src={logo}
                alt="Amma Home Foods"
                className="
                  h-full
                  w-full
                  object-cover
                "
              />
            </div>

            <div className="min-w-0 leading-tight">
              <p
                className="
                  truncate
                  font-display
                  text-[15px]
                  font-semibold
                  tracking-[0.04em]
                  text-[#26372b]
                "
              >
                AMMA HOME FOODS
              </p>

              <p
                className="
                  mt-0.5
                  truncate
                  text-[7px]
                  font-semibold
                  uppercase
                  tracking-[0.16em]
                  text-[#b48a36]
                "
              >
                Authentic Taste, Pure Love
              </p>
            </div>
          </Link>

          <div
            className="
              flex
              shrink-0
              items-center
              gap-1.5
            "
          >
            <Link
              to="/account"
              aria-label="Account"
              className="
                flex
                h-9
                w-9
                items-center
                justify-center
                rounded-full
                border
                border-[#dce6df]
                bg-white/90
                text-[#314d3a]
              "
            >
              <User className="h-4 w-4" />
            </Link>

            <Link
              to="/cart"
              aria-label="Shopping cart"
              className="
                relative
                flex
                h-9
                w-9
                items-center
                justify-center
                rounded-full
                border
                border-[#dce6df]
                bg-[#edf4ed]
                text-[#2f6742]
              "
            >
              <ShoppingCart className="h-4 w-4" />

              {cartCount > 0 && (
                <span
                  className="
                    absolute
                    -right-1
                    -top-1
                    flex
                    h-4
                    min-w-4
                    items-center
                    justify-center
                    rounded-full
                    bg-[#315f40]
                    px-1
                    text-[8px]
                    font-bold
                    text-white
                  "
                >
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </Link>
          </div>
        </motion.div>
      </header>

      <header
      className="
        fixed
        left-0
        right-0
        top-0
        z-[70]
        hidden
        lg:block
      "
    >
      <div
        className={`
          mx-auto
          max-w-[1500px]
          transition-all
          duration-500

          ${
            scrolled
              ? "px-5 pt-3"
              : "px-6 pt-5"
          }
        `}
      >
        <motion.nav
          initial={{
            opacity: 0,
            y: -18,
          }}
          animate={{
            opacity: 1,
            y: 0,
          }}
          transition={{
            duration: 0.55,
            ease: "easeOut",
          }}
          className={`
            flex
            items-center
            justify-between
            gap-4
            rounded-[2rem]
            border
            border-[#ddc98f]/45
            bg-white/82
            px-5
            py-3
            backdrop-blur-2xl
            transition-all
            duration-500

            ${
              scrolled
                ? "shadow-[0_16px_45px_rgba(39,76,52,0.12)]"
                : "shadow-[0_20px_65px_rgba(48,78,57,0.10)]"
            }
          `}
        >
          {/* BRAND */}
          <Link
            to="/"
            aria-label="Amma Home Foods Home"
            className="
              group
              flex
              shrink-0
              items-center
              gap-3
            "
          >
            <motion.div
              whileHover={{
                scale: 1.06,
                rotate: 2,
              }}
              whileTap={{
                scale: 0.96,
              }}
              className="
                h-12
                w-12
                overflow-hidden
                rounded-full
                border
                border-[#ddc98f]/45
                bg-white
                shadow-sm
              "
            >
              <img
                src={logo}
                alt="Amma Home Foods"
                className="
                  h-full
                  w-full
                  object-cover
                  transition-transform
                  duration-500
                  group-hover:scale-110
                "
              />
            </motion.div>

            <div className="leading-tight">
              <p
                className="
                  font-display
                  text-[17px]
                  font-semibold
                  tracking-[0.04em]
                  text-[#26372b]
                  xl:text-[20px]
                "
              >
                AMMA HOME FOODS
              </p>

              <p
                className="
                  mt-0.5
                  text-[8px]
                  font-semibold
                  uppercase
                  tracking-[0.18em]
                  text-[#b48a36]
                  xl:text-[9px]
                "
              >
                Authentic Taste, Pure Love
              </p>
            </div>
          </Link>

          {/* DESKTOP LINKS */}
          <div
            className="
              flex
              min-w-0
              flex-1
              items-center
              justify-center
              gap-0.5
            "
          >
            {navLinks.map(
              (link) => {
                const Icon =
                  link.icon;

                if (
                  link.href.startsWith(
                    "/#"
                  )
                ) {
                  const id =
                    link.href.substring(
                      2
                    );

                  const active =
                    location.pathname ===
                      "/" &&
                    location.hash ===
                      `#${id}`;

                  return (
                    <motion.a
                      key={
                        link.label
                      }
                      href={
                        link.href
                      }
                      onClick={(
                        event
                      ) =>
                        handleSectionClick(
                          event,
                          link.href
                        )
                      }
                      whileTap={{
                        scale: 0.97,
                      }}
                      className={`
                        group
                        relative
                        flex
                        items-center
                        gap-1.5
                        rounded-2xl
                        px-2.5
                        py-2.5
                        text-[12px]
                        font-medium
                        transition-all
                        duration-300
                        xl:px-3
                        xl:text-[13px]

                        ${
                          active
                            ? "bg-[#edf4ed] text-[#2f6742]"
                            : "text-[#4f5b51] hover:bg-[#f4f7f3] hover:text-[#2f6742]"
                        }
                      `}
                    >
                      <Icon
                        className="
                          h-4
                          w-4
                          shrink-0
                        "
                      />

                      <span>
                        {
                          link.label
                        }
                      </span>

                      {active && (
                        <motion.span
                          layoutId="navbar-active"
                          className="
                            absolute
                            bottom-0
                            left-3
                            right-3
                            h-[2px]
                            rounded-full
                            bg-[#3b7850]
                          "
                        />
                      )}
                    </motion.a>
                  );
                }

                const active =
                  isActivePage(
                    link.href
                  );

                return (
                  <motion.div
                    key={
                      link.label
                    }
                    whileTap={{
                      scale: 0.97,
                    }}
                  >
                    <Link
                      to={
                        link.href
                      }
                      className={`
                        group
                        relative
                        flex
                        items-center
                        gap-1.5
                        rounded-2xl
                        px-2.5
                        py-2.5
                        text-[12px]
                        font-medium
                        transition-all
                        duration-300
                        xl:px-3
                        xl:text-[13px]

                        ${
                          active
                            ? "bg-[#edf4ed] text-[#2f6742]"
                            : "text-[#4f5b51] hover:bg-[#f4f7f3] hover:text-[#2f6742]"
                        }
                      `}
                    >
                      <Icon
                        className="
                          h-4
                          w-4
                          shrink-0
                        "
                      />

                      <span>
                        {
                          link.label
                        }
                      </span>

                      {active && (
                        <motion.span
                          layoutId="navbar-active"
                          className="
                            absolute
                            bottom-0
                            left-3
                            right-3
                            h-[2px]
                            rounded-full
                            bg-[#3b7850]
                          "
                        />
                      )}
                    </Link>
                  </motion.div>
                );
              }
            )}
          </div>

          {/* ACCOUNT + CART */}
          <div
            className="
              flex
              shrink-0
              items-center
              gap-2
            "
          >
            <motion.div
              whileHover={{
                y: -1,
                scale: 1.03,
              }}
              whileTap={{
                scale: 0.94,
              }}
            >
              <Link
                to="/account"
                aria-label="Account"
                className="
                  flex
                  h-11
                  w-11
                  items-center
                  justify-center
                  rounded-full
                  border
                  border-[#dce6df]
                  bg-white/85
                  text-[#314d3a]
                  shadow-sm
                  transition-all
                  hover:border-[#a9c5b1]
                  hover:bg-[#f3f7f3]
                "
              >
                <User className="h-5 w-5" />
              </Link>
            </motion.div>

            <motion.div
              whileHover={{
                y: -1,
                scale: 1.03,
              }}
              whileTap={{
                scale: 0.94,
              }}
            >
              <Link
                to="/cart"
                aria-label="Shopping cart"
                className="
                  relative
                  flex
                  h-11
                  w-11
                  items-center
                  justify-center
                  rounded-full
                  border
                  border-[#dce6df]
                  bg-[#edf4ed]
                  text-[#2f6742]
                  shadow-sm
                  transition-all
                  hover:bg-[#e5efe6]
                "
              >
                <ShoppingCart className="h-5 w-5" />

                <AnimatePresence>
                  {cartCount >
                    0 && (
                    <motion.span
                      key={
                        cartCount
                      }
                      initial={{
                        scale: 0.5,
                        opacity: 0,
                      }}
                      animate={{
                        scale: 1,
                        opacity: 1,
                      }}
                      exit={{
                        scale: 0.5,
                        opacity: 0,
                      }}
                      transition={{
                        type: "spring",
                        stiffness: 500,
                        damping: 20,
                      }}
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
                        bg-[#315f40]
                        px-1
                        text-[10px]
                        font-bold
                        text-white
                        shadow-md
                      "
                    >
                      {cartCount >
                      99
                        ? "99+"
                        : cartCount}
                    </motion.span>
                  )}
                </AnimatePresence>
              </Link>
            </motion.div>
          </div>
        </motion.nav>
      </div>
    </header>
    </>
  );
};

export default Navbar;
