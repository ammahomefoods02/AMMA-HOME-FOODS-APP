import { Link } from "react-router-dom";

import {
  ArrowUp,
  Clock,
  Heart,
  Leaf,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from "lucide-react";

import logo from "@/assets/logo.jpg";

const Footer = () => {
  const scrollTop = () =>
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });

  const quickLinks = [
    {
      label: "Home",
      to: "/home",
    },
    {
      label: "Pindi Vantalu",
      to: "/pindi-vantalu",
    },
    {
      label: "Pickles",
      to: "/pickles",
    },
    {
      label: "Menu",
      to: "/menu",
    },
    {
      label: "Track Order",
      to: "/track",
    },
    {
      label: "My Account",
      to: "/profile",
    },
    {
      label: "Contact Us",
      to: "/contact",
    },
  ];

  const promiseItems = [
    {
      icon: Leaf,
      text: "100% Natural Ingredients",
    },
    {
      icon: ShieldCheck,
      text: "Hygienic & Safe Preparation",
    },
    {
      icon: Heart,
      text: "Traditional Family Recipes",
    },
    {
      icon: ShieldCheck,
      text: "Premium Quality Assured",
    },
  ];

  return (
    <footer
      className="
        relative
        overflow-hidden
        bg-[#123c2b]
        pt-14
        text-white
      "
    >
      {/* ambience */}
      <div
        className="
          pointer-events-none
          absolute
          -left-28
          top-0
          h-72
          w-72
          rounded-full
          bg-[#2c654a]/25
          blur-3xl
        "
      />

      <div
        className="
          pointer-events-none
          absolute
          -right-24
          bottom-0
          h-80
          w-80
          rounded-full
          bg-[#d4aa4c]/10
          blur-3xl
        "
      />

      <div
        className="
          container
          relative
          z-10
          mx-auto
          max-w-7xl
          px-4
          sm:px-6
          lg:px-8
        "
      >
        <div
          className="
            grid
            gap-10
            pb-10
            md:grid-cols-2
            lg:grid-cols-4
          "
        >
          {/* brand */}
          <div>
            <div
              className="
                flex
                items-center
                gap-3
              "
            >
              <div
                className="
                  h-12
                  w-12
                  overflow-hidden
                  rounded-full
                  border
                  border-[#d7b45b]/30
                  bg-white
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

              <div>
                <h3
                  className="
                    font-display
                    text-xl
                    font-semibold
                    tracking-wide
                  "
                >
                  AMMA HOME FOODS
                </h3>

                <p
                  className="
                    mt-1
                    text-[9px]
                    font-semibold
                    uppercase
                    tracking-[0.18em]
                    text-[#d8b75f]
                  "
                >
                  Authentic Taste, Pure Love
                </p>
              </div>
            </div>

            <p
              className="
                mt-5
                max-w-sm
                text-sm
                leading-7
                text-white/60
              "
            >
              Authentic Telangana homemade
              pickles crafted with fresh,
              natural ingredients and
              generations of family recipes.
            </p>

            <div
              className="
                mt-5
                flex
                gap-3
              "
            >
              {[
                {
                  icon: "facebook",
                  url: "https://www.facebook.com/share/19JstNUHnN/",
                },
                {
                  icon: "instagram",
                  url: "https://www.instagram.com/amma_home_foods___?igsi=MXN5ZDNndTZwbWNnZQ==",
                },
                {
                  icon: "youtube",
                  url: "#",
                },
                {
                  icon: "whatsapp",
                  url: "https://wa.me/916300787801",
                },
              ].map((social) => (
                <a
                  key={social.icon}
                  href={social.url}
                  target="_blank"
                  rel="noreferrer"
                  className="
                    flex
                    h-10
                    w-10
                    items-center
                    justify-center
                    rounded-full
                    border
                    border-white/15
                    bg-white/5
                    text-white/70
                    transition-all
                    hover:-translate-y-0.5
                    hover:border-[#d8b75f]/40
                    hover:bg-white/10
                    hover:text-[#e5c469]
                  "
                >
                  <i
                    className={`fa-brands fa-${social.icon} text-sm`}
                  />
                </a>
              ))}
            </div>
          </div>

          {/* links */}
          <div>
            <h4
              className="
                flex
                items-center
                gap-2
                font-display
                text-lg
                font-semibold
              "
            >
              <Leaf className="h-4 w-4 text-[#d8b75f]" />
              Quick Links
            </h4>

            <div
              className="
                mt-5
                grid
                grid-cols-2
                gap-x-5
                gap-y-3
              "
            >
              {quickLinks.map(
                (link) => (
                  <Link
                    key={link.label}
                    to={link.to}
                    className="
                      text-sm
                      text-white/60
                      transition-colors
                      hover:text-[#e5c469]
                    "
                  >
                    {link.label}
                  </Link>
                )
              )}
            </div>
          </div>

          {/* promise */}
          <div>
            <h4
              className="
                flex
                items-center
                gap-2
                font-display
                text-lg
                font-semibold
              "
            >
              <Leaf className="h-4 w-4 text-[#d8b75f]" />
              Our Promise
            </h4>

            <div className="mt-5 space-y-4">
              {promiseItems.map(
                (item) => {
                  const Icon =
                    item.icon;

                  return (
                    <div
                      key={item.text}
                      className="
                        flex
                        items-center
                        gap-3
                      "
                    >
                      <div
                        className="
                          flex
                          h-8
                          w-8
                          items-center
                          justify-center
                          rounded-lg
                          bg-[#2c654a]
                          text-[#dcebdc]
                        "
                      >
                        <Icon className="h-4 w-4" />
                      </div>

                      <p
                        className="
                          text-sm
                          text-white/70
                        "
                      >
                        {item.text}
                      </p>
                    </div>
                  );
                }
              )}
            </div>
          </div>

          {/* contact */}
          <div>
            <h4
              className="
                flex
                items-center
                gap-2
                font-display
                text-lg
                font-semibold
              "
            >
              <Leaf className="h-4 w-4 text-[#d8b75f]" />
              Contact Us
            </h4>

            <div className="mt-5 space-y-4">
              <div
                className="
                  flex
                  items-start
                  gap-3
                "
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#d8b75f]" />
                <p className="text-sm text-white/65">
                  Bellampalli, Mancherial,
                  Telangana
                </p>
              </div>

              <div
                className="
                  flex
                  items-center
                  gap-3
                "
              >
                <Mail className="h-4 w-4 shrink-0 text-[#d8b75f]" />

                <a
                  href="mailto:ammahomefoods02@gmail.com"
                  className="
                    text-sm
                    text-white/65
                    transition-colors
                    hover:text-[#e5c469]
                  "
                >
                  ammahomefoods02@gmail.com
                </a>
              </div>

              <div
                className="
                  flex
                  items-center
                  gap-3
                "
              >
                <Phone className="h-4 w-4 shrink-0 text-[#d8b75f]" />

                <a
                  href="tel:+916300787801"
                  className="
                    text-sm
                    text-white/65
                    transition-colors
                    hover:text-[#e5c469]
                  "
                >
                  +91 6300787801 /
                  9652023437
                </a>
              </div>

              <div
                className="
                  flex
                  items-center
                  gap-3
                "
              >
                <Clock className="h-4 w-4 shrink-0 text-[#d8b75f]" />

                <p className="text-sm text-white/65">
                  Mon–Sat: 9 AM – 8 PM
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* bottom */}
        <div
          className="
            flex
            flex-col
            items-center
            justify-between
            gap-4
            border-t
            border-white/10
            py-5
            md:flex-row
          "
        >
          <p
            className="
              text-xs
              text-white/45
            "
          >
            © {new Date().getFullYear()} Amma Home Foods.
            All rights reserved.
          </p>

          <div
            className="
              flex
              items-center
              gap-3
              text-xs
              text-white/45
            "
          >
            <Link
              to="/privacy"
              className="hover:text-[#e5c469]"
            >
              Privacy Policy
            </Link>

            <span>•</span>

            <Link
              to="/terms"
              className="hover:text-[#e5c469]"
            >
              Terms & Conditions
            </Link>

            <span>•</span>

            <a
              href="https://www.ammahomepickles.in/legal/Cancellation-and-Refund-Policy.pdf"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#e5c469]"
            >
              Refund Policy
            </a>

            <span>•</span>

            <a
              href="https://www.ammahomepickles.in/legal/Shipping-and-Delivery-Policy.pdf"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#e5c469]"
            >
              Shipping Policy
            </a>
          </div>

          <button
            type="button"
            onClick={scrollTop}
            aria-label="Back to top"
            className="
              flex
              h-10
              w-10
              items-center
              justify-center
              rounded-full
              border
              border-[#d8b75f]/30
              bg-white/5
              text-[#e2c265]
              transition-all
              hover:-translate-y-0.5
              hover:bg-white/10
            "
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </div>
    </footer>
  );
};

export default Footer;

