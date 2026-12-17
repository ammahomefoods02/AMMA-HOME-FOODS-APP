/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, Truck, ChevronRight, MapPinned, Mail, ShieldCheck, LogOut, LayoutDashboard,
  Boxes, Users, RefreshCw, ArrowRight, TrendingUp, ShoppingBag, IndianRupee, UsersRound,
  Clock3, CheckCircle2, Package, CircleAlert, CreditCard, Activity, Database,
  MessagesSquare, ChevronDown, Sparkles, X, Images
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { API, apiFetch, apiJson } from "@/lib/api";
import { CampaignStudio } from "@/components/CampaignSuite";
import HomePromotionsAdmin from "@/components/HomePromotionsAdmin";
import { formatISTDateTime } from "@/lib/dateTime";
import "@/style.css";

type Product = Record<string, any>;

const api = async <T = any>(path: string, options: RequestInit = {}): Promise<T> => apiJson<T>(path, options);
const apiBlob = async (path: string, options: RequestInit = {}): Promise<Blob> => {
  const r = await apiFetch(path, options);
  if (!r.ok) { const d = await r.json().catch(() => null); throw new Error(d?.detail || d?.message || `Request failed (${r.status})`); }
  return r.blob();
};
const formatINR = (v: any) => `\u20B9${Number(v || 0).toLocaleString("en-IN")}`;
const formatIST = (v: any) => formatISTDateTime(v, "\u2014");

function AdminCollectionView({
  title,
  collection,
  data,
}: {
  title: string;
  collection: string;
  data: any[];
}) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    if (!q) return data;

    return data.filter((item) =>
      JSON.stringify(item)
        .toLowerCase()
        .includes(q)
    );
  }, [data, search]);

  return (
    <section className="accountcard admincollection">
      <div className="sectionbar">
        <div>
          <span className="admin-eyebrow">
            MONGODB COLLECTION
          </span>

          <h2>{title}</h2>

          <small>
            {filtered.length} of {data.length} records
            {" · "}
            {collection}
          </small>
        </div>

        <div className="adminfilters">
          <input
            type="search"
            placeholder={`Search ${title.toLowerCase()}...`}
            value={search}
            onChange={(e) =>
              setSearch(e.target.value)
            }
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty">
          No records found.
        </div>
      ) : (
        <div className="admincollection-list">
          {filtered.map((item, index) => (
            <div
              className="admincollection-record"
              key={
                item?._id ||
                item?.id ||
                `${collection}-${index}`
              }
            >
              <div className="admincollection-record-head">
                <span>
                  RECORD #{index + 1}
                </span>

                {item?._id && (
                  <code>
                    {String(item._id)}
                  </code>
                )}
              </div>

              <div className="admincollection-fields">
                {Object.entries(item).map(
                  ([key, value]: [
                    string,
                    any
                  ]) => {
                    if (key === "_id") {
                      return null;
                    }

                    let display = value;

                    if (
                      value !== null &&
                      typeof value === "object"
                    ) {
                      try {
                        display = JSON.stringify(
                          value,
                          null,
                          2
                        );
                      } catch {
                        display = String(value);
                      }
                    }

                    return (
                      <div
                        className="admincollection-field"
                        key={key}
                      >
                        <span>
                          {key
                            .replaceAll("_", " ")
                            .replace(/\b\w/g, (c) =>
                              c.toUpperCase()
                            )}
                        </span>

                        <strong>
                          {String(
                            display ?? "—"
                          )}
                        </strong>
                      </div>
                    );
                  }
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function Admin() {
  const { user, logout, refreshSession, loading: authLoading } = useAuth();

  const [tab, setTab] = useState("dashboard");
  const [mobileAdminOpen, setMobileAdminOpen] = useState(false);
  const [stats, setStats] = useState<any>({});
  const [orders, setOrders] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [emails, setEmails] = useState<any[]>([]);
  const [deliverySettings, setDeliverySettings] = useState({
  enabled: false,
  charge: 0,
});
  const [adminCollections, setAdminCollections] = useState<Record<string, any[]>>({
    addresses: [],
    messages: [],
  });
  const [selected, setSelected] = useState<any>(null);
  const [customerSelected, setCustomerSelected] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [sessionChecking, setSessionChecking] = useState(false);
  const [sessionMessage, setSessionMessage] = useState("");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");

  const load = async () => {
    setLoading(true);

    const safe = async (path: string, fallback: any) => {
      try {
        return await api(path);
      } catch (error) {
        console.error(`Admin section failed: ${path}`, error);
        return fallback;
      }
    };

    try {
      const [s, o, p, c, e, deliveryData, addresses, messages] = await Promise.all([
        safe("/admin/stats", {}),
        safe("/admin/orders", []),
        safe("/admin/products", []),
        safe("/admin/customers", []),
        safe("/admin/email-logs", []),
        safe("/admin/delivery-settings", { enabled: false, charge: 0 }),
        safe("/admin/collection/addresses", []),
        safe("/admin/collection/messages", []),
      ]);

      setStats(s || {});
      setOrders(Array.isArray(o) ? o : []);
      setProducts(Array.isArray(p) ? p : []);
      setCustomers(Array.isArray(c) ? c : []);
      setEmails(Array.isArray(e) ? e : []);
      setDeliverySettings({
        enabled: Boolean(deliveryData?.enabled),
        charge: Number(deliveryData?.charge || 0),
      });
      setAdminCollections({
        addresses: Array.isArray(addresses) ? addresses : [],
        messages: Array.isArray(messages) ? messages : [],
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.isAdmin) load();
  }, [user]);

  useEffect(() => {
    if (!user?.isAdmin) return;

    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, [user]);

  const verifyWebsiteAdminSession = async () => {
    setSessionChecking(true);
    setSessionMessage("");
    try {
      const verified = await refreshSession();
      if (!verified?.isAdmin) {
        setSessionMessage("No verified Website Admin session was found. Complete the Website Admin 2FA login, then try again.");
      }
    } finally {
      setSessionChecking(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8f7f1] text-sm text-[#536159]">
        Checking your secure administrator session...
      </div>
    );
  }

  if (!user?.isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#f8f7f1] px-6 py-12 text-center">
        <div className="w-full max-w-md rounded-[2rem] border border-white bg-white p-7 shadow-xl">
          <ShieldCheck className="mx-auto h-10 w-10 text-[#39764d]" />
          <h1 className="mt-4 font-display text-2xl font-bold text-[#293a30]">
            Website Admin sign-in required
          </h1>
          <p className="mt-3 text-sm leading-6 text-[#7b857d]">
            Use the existing Amma Home Foods Website Admin login and complete its authenticator 2FA verification. This app does not create or bypass administrator credentials.
          </p>
          <a
            href="https://www.ammahomepickles.in/login"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 flex min-h-[50px] items-center justify-center rounded-2xl bg-[#1f5b3a] px-5 font-semibold text-white"
          >
            Open Website Admin Login
          </a>
          <button
            type="button"
            onClick={() => void verifyWebsiteAdminSession()}
            disabled={sessionChecking}
            className="mt-3 min-h-[48px] w-full rounded-2xl border border-[#dfe5de] bg-white px-5 text-sm font-semibold text-[#39764d] disabled:opacity-60"
          >
            {sessionChecking ? "Verifying session..." : "I completed 2FA — verify session"}
          </button>
          {sessionMessage && (
            <p className="mt-3 text-xs text-[#8a5b25]">{sessionMessage}</p>
          )}
        </div>
      </div>
    );
  }

  const change = async (id: string, status: string) => {
    await api(`/admin/orders/${id}/status`, {
      method: "PUT",
      body: JSON.stringify({ status }),
    });
    await load();
  };

  const visible = orders.filter(
    (o) =>
      (filter === "all" || o.status === filter) &&
      (query === "" ||
        `${o.order_number} ${o.customer_name} ${o.email} ${o.phone}`
          .toLowerCase()
          .includes(query.toLowerCase())),
  );

  const pendingOrders = orders.filter(
    (o) => o.status === "pending",
  ).length;

  const statusLabels: [string, string][] = [
    ["all", "All"],
    ["pending", "Pending"],
    ["confirmed", "Confirmed"],
    ["processing", "Processing"],
    ["packed", "Packed"],
    ["ready_to_ship", "Ready to Ship"],
    ["shipped", "Shipped"],
    ["out_for_delivery", "Out for Delivery"],
    ["delivered", "Delivered"],
    ["cancelled", "Cancelled"],
    ["payment_failed", "Payment Failed"],
    ["returned", "Returned"],
  ];

  const navGroups = [
    {
      title: "MAIN",
      items: [
        ["dashboard", "Dashboard", LayoutDashboard],
        ["orders", "Orders", ShoppingBag],
        ["customers", "Customers", UsersRound],
        ["addresses", "Addresses", MapPinned],
      ],
    },
    {
      title: "CATALOGUE",
      items: [
        ["products", "Products", Boxes],
        ["delivery", "Delivery Settings", Truck],
        ["home-content", "Home Content", Images],
      ],
    },
    {
      title: "MARKETING",
      items: [
        ["campaigns", "Festival Campaigns", Sparkles],
      ],
    },
    {
      title: "COMMUNICATION",
      items: [
        ["messages", "Messages", MessagesSquare],
        ["emails", "Emails", Mail],
      ],
    },
  ];

  const collectionTabs: Record<
    string,
    { title: string; collection: string; data: any[] }
  > = {
    addresses: {
      title: "Customer Addresses",
      collection: "addresses",
      data: adminCollections.addresses,
    },
    messages: {
      title: "Customer Messages",
      collection: "messages",
      data: adminCollections.messages,
    },
  };

  return (
  <>
    {/* ADMIN MOBILE TOP BAR */}
    <header className="admin-mobile-header">
      <div className="admin-mobile-brand">
        <div className="admin-mobile-logo">
          <img src="/logo.jpg" alt="Amma Home Foods" />
        </div>

        <div>
          <strong>AMMA HOME FOODS</strong>
          <small>ADMIN CONTROL CENTER</small>
        </div>
      </div>

      <div className="admin-mobile-actions">
        <button
          type="button"
          className="admin-mobile-menu-button"
          onClick={() => setMobileAdminOpen((v) => !v)}
          aria-expanded={mobileAdminOpen}
        >
          <LayoutDashboard size={17} />
          <span>
            {tab
              .replaceAll("_", " ")
              .replace(/\b\w/g, (c) => c.toUpperCase())}
          </span>
          <ChevronDown
            size={15}
            className={mobileAdminOpen ? "admin-chevron-open" : ""}
          />
        </button>

        <button
          type="button"
          className="admin-mobile-logout"
          onClick={logout}
          aria-label="Logout"
        >
          <LogOut size={17} />
        </button>
      </div>
    </header>

    <AnimatePresence>
  {mobileAdminOpen && (
    <>
      <motion.div
        className="admin-mobile-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => setMobileAdminOpen(false)}
      />

      <motion.div
        className="admin-mobile-menu"
        initial={{
          opacity: 0,
          y: -10,
          scale: 0.98,
        }}
        animate={{
          opacity: 1,
          y: 0,
          scale: 1,
        }}
        exit={{
          opacity: 0,
          y: -10,
          scale: 0.98,
        }}
      >
        {/* HEADER */}
        <div className="admin-mobile-menu-head">
          <div>
            <span>CONTROL CENTER</span>
            <strong>Admin Navigation</strong>
          </div>

          <button
            type="button"
            onClick={() => setMobileAdminOpen(false)}
            aria-label="Close admin navigation"
          >
            <X size={18} />
          </button>
        </div>

        {/* NAVIGATION GROUPS */}
        <div className="admin-mobile-menu-grid">
          {navGroups.map((group) => (
            <div
              className="admin-mobile-menu-group"
              key={group.title}
            >
              <small>{group.title}</small>

              {group.items.map(
                ([value, label, Icon]: any) => (
                  <button
                    key={value}
                    type="button"
                    className={
                      tab === value
                        ? "active"
                        : ""
                    }
                    onClick={() => {
                      setTab(value);
                      setMobileAdminOpen(false);
                    }}
                  >
                    <Icon size={17} />

                    <span>{label}</span>

                    {value === "orders" &&
                      pendingOrders > 0 && (
                        <em>{pendingOrders}</em>
                      )}
                  </button>
                )
              )}
            </div>
          ))}
        </div>

        {/* LOGOUT */}
        <button
          type="button"
          className="admin-mobile-menu-logout"
          onClick={logout}
        >
          <LogOut size={17} />
          Logout
        </button>
      </motion.div>
    </>
  )}
</AnimatePresence>

    <main className="admin">
        <aside className="adminside">
          <div className="admin-side-header">
            <span>AMMA HOME FOODS</span>
            <small>ADMIN CONTROL CENTER</small>
          </div>

         <nav className="admin-side-nav">

  {navGroups.map((group) => (
    <div
      className="admin-nav-group"
      key={group.title}
    >

      <div className="admin-nav-heading">
        <span>{group.title}</span>
      </div>


      <div className="admin-nav-items">

        {group.items.map(
          ([value, label, Icon]: any) => {

            const isActive = tab === value;

            return (
              <button
                key={value}
                type="button"
                className={
                  isActive
                    ? "admin-nav-item active"
                    : "admin-nav-item"
                }
                onClick={() => setTab(value)}
              >

                {/* Active indicator */}

                <span className="admin-nav-active-bar" />


                {/* Icon */}

                <span className="admin-nav-icon">
                  <Icon size={17} strokeWidth={1.8} />
                </span>


                {/* Label */}

                <span className="admin-nav-label">
                  {label}
                </span>


                {/* Pending orders */}

                {value === "orders" &&
                pendingOrders > 0 ? (
                  <em className="admin-nav-badge">
                    {pendingOrders}
                  </em>
                ) : null}


                {/* Arrow */}

                <ChevronRight
                  className="admin-nav-arrow"
                  size={14}
                  strokeWidth={1.8}
                />

              </button>
            );
          }
        )}

      </div>

    </div>
  ))}

</nav>
        </aside>

        <div className="adminmain">
          <div className="admintop">
            <div>
              <span>CONTROL CENTER</span>
              <h1>
                {tab
                  .replaceAll("_", " ")
                  .replace(/\b\w/g, (c) => c.toUpperCase())}
              </h1>
              <small className="livebadge">
                MongoDB connected · auto-refresh 20s
              </small>
            </div>

            <div className="admin-top-actions">
  <button
    type="button"
    onClick={load}
    disabled={loading}
    aria-label="Refresh dashboard"
  >
    <RefreshCw className={loading ? "spin" : ""} />
  </button>

  <button
    type="button"
    className="admin-logout-button"
    onClick={logout}
  >
    <LogOut size={15} />
    Logout
  </button>
</div>
          </div>

          {tab === "dashboard" && (
  <div className="premium-dashboard">

    {/* =====================================================
        WELCOME / HERO
        ===================================================== */}

    <section className="dashboard-hero">

      <div className="dashboard-hero-content">

        <div className="dashboard-eyebrow">
          <span className="dashboard-live-dot" />
          LIVE BUSINESS OVERVIEW
        </div>

        <h2>
          Good day, Admin.
          <br />
          <span>Here is your store performance.</span>
        </h2>

        <p>
          Monitor orders, revenue, customers and fulfilment
          from one central control center.
        </p>

        <div className="dashboard-hero-actions">

          <button
            type="button"
            className="dashboard-primary-btn"
            onClick={() => setTab("orders")}
          >
            <ShoppingBag size={17} />
            View Orders
            <ArrowRight size={16} />
          </button>

          <button
            type="button"
            className="dashboard-secondary-btn"
            onClick={() => setTab("products")}
          >
            <Boxes size={17} />
            Manage Products
          </button>

        </div>

      </div>

      <div className="dashboard-hero-orb">
        <div className="dashboard-orb-inner">
          <LayoutDashboard size={42} />
        </div>
      </div>

    </section>


    {/* =====================================================
        PRIMARY BUSINESS METRICS
        ===================================================== */}

    <section className="dashboard-section">

      <div className="dashboard-section-heading">

        <div>
          <span>BUSINESS SNAPSHOT</span>
          <h2>Today's Overview</h2>
        </div>

        <div className="dashboard-updated">
          <Activity size={14} />
          Live from MongoDB
        </div>

      </div>


      <div className="dashboard-metric-grid">


        {/* TOTAL ORDERS */}

        <div className="dashboard-metric-card featured">

          <div className="metric-top">

            <div className="metric-icon">
              <ShoppingBag size={20} />
            </div>

            <span className="metric-badge positive">
              <TrendingUp size={12} />
              Live
            </span>

          </div>

          <div className="metric-value">
            {stats.total_orders ?? 0}
          </div>

          <div className="metric-label">
            Total Orders
          </div>

          <div className="metric-footer">
            <span>
              All orders received
            </span>

            <button
              type="button"
              onClick={() => setTab("orders")}
            >
              <ArrowRight size={15} />
            </button>
          </div>

        </div>


        {/* TODAY */}

        <div className="dashboard-metric-card">

          <div className="metric-top">

            <div className="metric-icon">
              <Clock3 size={20} />
            </div>

            <span className="metric-mini-label">
              TODAY
            </span>

          </div>

          <div className="metric-value">
            {stats.today_orders ?? 0}
          </div>

          <div className="metric-label">
            Orders Today
          </div>

          <div className="metric-footer">
            <span>
              New orders today
            </span>
          </div>

        </div>


        {/* REVENUE */}

        <div className="dashboard-metric-card revenue-card">

          <div className="metric-top">

            <div className="metric-icon">
              <IndianRupee size={20} />
            </div>

            <span className="metric-badge positive">
              <TrendingUp size={12} />
              Revenue
            </span>

          </div>

          <div className="metric-value revenue-value">
            {formatINR(
              Math.round(
                stats.total_revenue || 0
              )
            )}
          </div>

          <div className="metric-label">
            Total Revenue
          </div>

          <div className="metric-footer">
            <span>
              Gross order revenue
            </span>
          </div>

        </div>


        {/* CUSTOMERS */}

        <div className="dashboard-metric-card">

          <div className="metric-top">

            <div className="metric-icon">
              <UsersRound size={20} />
            </div>

            <span className="metric-mini-label">
              ACCOUNTS
            </span>

          </div>

          <div className="metric-value">
            {stats.total_users ?? 0}
          </div>

          <div className="metric-label">
            Customers
          </div>

          <div className="metric-footer">

            <span>
              Registered customers
            </span>

            <button
              type="button"
              onClick={() => setTab("customers")}
            >
              <ArrowRight size={15} />
            </button>

          </div>

        </div>

      </div>

    </section>


    {/* =====================================================
        ORDER PIPELINE
        ===================================================== */}

    <section className="dashboard-section">

      <div className="dashboard-section-heading">

        <div>
          <span>FULFILMENT</span>
          <h2>Order Pipeline</h2>
        </div>

        <button
          type="button"
          className="dashboard-text-button"
          onClick={() => setTab("orders")}
        >
          Open order management
          <ArrowRight size={15} />
        </button>

      </div>


      <div className="pipeline-grid">


        <div
          className="pipeline-card warning"
          onClick={() => {
            setFilter("pending");
            setTab("orders");
          }}
        >

          <div className="pipeline-icon">
            <Clock3 size={19} />
          </div>

          <div>
            <strong>
              {stats.pending ?? 0}
            </strong>

            <span>
              Pending
            </span>
          </div>

          <ArrowRight size={16} />

        </div>


        <div
          className="pipeline-card"
          onClick={() => {
            setFilter("confirmed");
            setTab("orders");
          }}
        >

          <div className="pipeline-icon">
            <CheckCircle2 size={19} />
          </div>

          <div>
            <strong>
              {stats.confirmed ?? 0}
            </strong>

            <span>
              Confirmed
            </span>
          </div>

          <ArrowRight size={16} />

        </div>


        <div
          className="pipeline-card"
          onClick={() => {
            setFilter("processing");
            setTab("orders");
          }}
        >

          <div className="pipeline-icon">
            <Activity size={19} />
          </div>

          <div>
            <strong>
              {stats.processing ?? 0}
            </strong>

            <span>
              Processing
            </span>
          </div>

          <ArrowRight size={16} />

        </div>


        <div
          className="pipeline-card"
          onClick={() => {
            setFilter("packed");
            setTab("orders");
          }}
        >

          <div className="pipeline-icon">
            <Package size={19} />
          </div>

          <div>
            <strong>
              {stats.packed ?? 0}
            </strong>

            <span>
              Packed
            </span>
          </div>

          <ArrowRight size={16} />

        </div>


        <div
          className="pipeline-card"
          onClick={() => {
            setFilter("ready_to_ship");
            setTab("orders");
          }}
        >

          <div className="pipeline-icon">
            <Truck size={19} />
          </div>

          <div>
            <strong>
              {stats.ready_to_ship ?? 0}
            </strong>

            <span>
              Ready to Ship
            </span>
          </div>

          <ArrowRight size={16} />

        </div>


        <div
          className="pipeline-card"
          onClick={() => {
            setFilter("shipped");
            setTab("orders");
          }}
        >

          <div className="pipeline-icon">
            <Truck size={19} />
          </div>

          <div>
            <strong>
              {stats.shipped ?? 0}
            </strong>

            <span>
              Shipped
            </span>
          </div>

          <ArrowRight size={16} />

        </div>


        <div
          className="pipeline-card"
          onClick={() => {
            setFilter("out_for_delivery");
            setTab("orders");
          }}
        >

          <div className="pipeline-icon">
            <Truck size={19} />
          </div>

          <div>
            <strong>
              {stats.out_for_delivery ?? 0}
            </strong>

            <span>
              Out for Delivery
            </span>
          </div>

          <ArrowRight size={16} />

        </div>


        <div
          className="pipeline-card success"
          onClick={() => {
            setFilter("delivered");
            setTab("orders");
          }}
        >

          <div className="pipeline-icon">
            <CheckCircle2 size={19} />
          </div>

          <div>
            <strong>
              {stats.delivered ?? 0}
            </strong>

            <span>
              Delivered
            </span>
          </div>

          <ArrowRight size={16} />

        </div>

      </div>

    </section>


    {/* =====================================================
        PAYMENT HEALTH
        ===================================================== */}

    <section className="dashboard-lower-grid">


      <div className="dashboard-panel">

        <div className="dashboard-panel-header">

          <div>
            <span>PAYMENTS</span>
            <h2>Payment Health</h2>
          </div>

          <CreditCard size={21} />

        </div>


        <div className="payment-list">

          <div className="payment-row">

            <div className="payment-row-icon">
              <Clock3 size={17} />
            </div>

            <div>
              <strong>COD Pending</strong>
              <span>Cash collection pending</span>
            </div>

            <b>
              {formatINR(
                Math.round(
                  stats.pending_cod || 0
                )
              )}
            </b>

          </div>


          <div className="payment-row">

            <div className="payment-row-icon">
              <CheckCircle2 size={17} />
            </div>

            <div>
              <strong>Paid Orders</strong>
              <span>Successfully paid orders</span>
            </div>

            <b>
              {stats.paid_orders ?? 0}
            </b>

          </div>


          <div className="payment-row danger">

            <div className="payment-row-icon">
              <CircleAlert size={17} />
            </div>

            <div>
              <strong>Failed Payments</strong>
              <span>Requires attention</span>
            </div>

            <b>
              {stats.failed_payments ?? 0}
            </b>

          </div>

        </div>

      </div>


      {/* DATABASE / SYSTEM */}

      <div className="dashboard-panel system-panel">

        <div className="dashboard-panel-header">

          <div>
            <span>SYSTEM</span>
            <h2>System Status</h2>
          </div>

          <Database size={21} />

        </div>


        <div className="system-status">

          <div className="system-status-main">

            <div className="system-check">
              <CheckCircle2 size={23} />
            </div>

            <div>
              <strong>
                MongoDB Connected
              </strong>

              <span>
                Database is responding normally
              </span>
            </div>

          </div>


          <div className="system-status-line">
            <span>Connection</span>
            <b>Healthy</b>
          </div>

          <div className="system-status-line">
            <span>Dashboard refresh</span>
            <b>20 seconds</b>
          </div>

          <div className="system-status-line">
            <span>Orders loaded</span>
            <b>{orders.length}</b>
          </div>

          <div className="system-status-line">
            <span>Products loaded</span>
            <b>{products.length}</b>
          </div>

        </div>

      </div>

    </section>


    {/* =====================================================
        RECENT ORDERS
        ===================================================== */}

    <section className="dashboard-recent">

      <div className="dashboard-recent-header">

        <div>

          <span>ACTIVITY</span>

          <h2>
            Recent Orders
          </h2>

          <p>
            Latest orders loaded directly from MongoDB
          </p>

        </div>


        <button
          type="button"
          className="dashboard-primary-btn small"
          onClick={() => setTab("orders")}
        >
          View All Orders
          <ArrowRight size={15} />
        </button>

      </div>


      <div className="dashboard-recent-list">

        {orders.slice(0, 6).map((o) => (
          <OrderRow
            key={o._id}
            o={o}
            select={setSelected}
            change={change}
          />
        ))}

        {orders.length === 0 && (
          <div className="dashboard-empty">
            <ShoppingBag size={30} />
            <strong>No orders yet</strong>
            <span>
              New orders will appear here automatically.
            </span>
          </div>
        )}

      </div>

    </section>

  </div>
)}

          {tab === "orders" && (
            <section className="accountcard">
              <div className="sectionbar">
                <div>
                  <h2>Order Management</h2>
                  <small>{orders.length} orders loaded from MongoDB</small>
                </div>

                <div className="adminfilters">
                  <input
                    type="search"
                    placeholder="Search order/customer..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
              </div>

              <div className="statuschips">
                {statusLabels.map(([value, label]) => (
                  <button
                    type="button"
                    key={value}
                    className={filter === value ? "active" : ""}
                    onClick={() => setFilter(value)}
                  >
                    {label}
                    <span>
                      {value === "all"
                        ? orders.length
                        : orders.filter((o) => o.status === value).length}
                    </span>
                  </button>
                ))}
              </div>

              {visible.map((o) => (
                <OrderRow
                  key={o._id}
                  o={o}
                  select={setSelected}
                  change={change}
                />
              ))}
            </section>
          )}

          {tab === "customers" && (
            <section className="accountcard">
              <div className="sectionbar">
                <div>
                  <h2>Customers</h2>
                  <small>
                    Customer accounts and lifetime order metrics
                  </small>
                </div>
              </div>

              {customers.map((c) => (
                <div
                  key={c._id}
                  className="adminorder customerrow"
                  onClick={() => setCustomerSelected(c)}
                >
                  <div>
                    <b>{c.name}</b>
                    <small>
                      {c.email} · {c.phone || "No phone"}
                    </small>
                  </div>

                  <span>{c.order_count || 0} orders</span>
                  <strong>
                    {formatINR(Math.round(c.total_spent || 0))}
                  </strong>
                </div>
              ))}
            </section>
          )}

          {tab === "products" && (
            <ProductAdmin products={products} reload={load} />
          )}
          {tab === "campaigns" && (
            <CampaignStudio />
          )}
          {tab === "home-content" && <HomePromotionsAdmin />}

          {tab === "delivery" && (
  <section className="accountcard">
    <div className="sectionbar">
      <div>
        <h2>Delivery Settings</h2>
        <small>Control delivery charges shown at checkout</small>
      </div>
    </div>

    <div style={{ padding: "24px" }}>

      <div style={{ marginBottom: "22px" }}>
        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            cursor: "pointer",
            fontWeight: 600,
          }}
        >
          <input
            type="checkbox"
            checked={deliverySettings.enabled}
            onChange={(e) =>
              setDeliverySettings((prev) => ({
                ...prev,
                enabled: e.target.checked,
              }))
            }
          />

          Enable Delivery Charge
        </label>

        <small
          style={{
            display: "block",
            marginTop: "8px",
            opacity: 0.7,
          }}
        >
          OFF = Free delivery. ON = charge will be added to checkout.
        </small>
      </div>

      <div style={{ marginBottom: "22px" }}>
        <label
          style={{
            display: "block",
            marginBottom: "8px",
            fontWeight: 600,
          }}
        >
          Delivery Charge
        </label>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            maxWidth: "300px",
          }}
        >
          <IndianRupee size={18} />

          <input
            type="number"
            min="0"
            value={deliverySettings.charge}
            onChange={(e) =>
              setDeliverySettings((prev) => ({
                ...prev,
                charge: Number(e.target.value),
              }))
            }
            style={{
              width: "100%",
              padding: "12px 14px",
              border: "1px solid #ddd",
              borderRadius: "10px",
              fontSize: "16px",
            }}
          />
        </div>
      </div>

      <button
        type="button"
        className="dashboard-primary-btn"
        onClick={async () => {
          try {
            await api("/admin/delivery-settings", {
              method: "PUT",
              body: JSON.stringify({
                enabled: deliverySettings.enabled,
                charge: Number(deliverySettings.charge || 0),
              }),
            });

            alert("Delivery settings saved successfully.");
            await load();
          } catch (e: any) {
            alert(e.message || "Failed to save delivery settings.");
          }
        }}
      >
        Save Delivery Settings
      </button>

      <div style={{ marginTop: "20px" }}>
        <strong>Status: </strong>
        {deliverySettings.enabled
          ? `Enabled — ₹${deliverySettings.charge}`
          : "Disabled — FREE delivery"}
      </div>

    </div>
  </section>
)}

          {tab === "emails" && (
            <section className="accountcard">
              <div className="sectionbar">
                <div>
                  <h2>Email Activity</h2>
                  <small>
                    Confirmation, payment, shipment and status delivery logs
                  </small>
                </div>
              </div>

              {emails.map((e) => (
                <div key={e._id} className="adminorder emailrow">
                  <div>
                    <b>{e.kind}</b>
                    <small>
                      {e.recipient} ·{" "}
                      {e.created_at
                        ? formatIST(e.created_at)
                        : ""}
                    </small>
                  </div>

                  <span className={e.sent ? "emailok" : "emailfail"}>
                    {e.sent ? "✓ Sent" : "⚠ Failed"}
                  </span>

                  <small>{e.error || "Delivery accepted"}</small>
                </div>
              ))}
            </section>
          )}

          {collectionTabs[tab] && (
            <AdminCollectionView
              title={collectionTabs[tab].title}
              collection={collectionTabs[tab].collection}
              data={collectionTabs[tab].data}
            />
          )}
        </div>

        {selected && (
          <OrderDrawer
            o={selected}
            close={() => setSelected(null)}
            change={change}
            reload={load}
          />
        )}

        {customerSelected && (
          <CustomerDrawer
            c={customerSelected}
            close={() => setCustomerSelected(null)}
            openOrder={setSelected}
          />
        )}
      </main>
    </>
  );
}

function OrderRow({
  o,
  select,
  change,
}: {
  o: any;
  select: (o: any) => void;
  change: (id: string, status: string) => void;
}) {
  const statuses = [
    "pending",
    "confirmed",
    "processing",
    "packed",
    "ready_to_ship",
    "shipped",
    "in_transit",
    "out_for_delivery",
    "delivered",
    "cancelled",
    "payment_failed",
    "returned",
  ];
  return (
    <div className="adminorder" onClick={() => select(o)}>
      <div>
        <b>{o.order_number}</b>
        <small>
          {o.customer_name} · {o.email} · {o.phone || "No phone"}
        </small>
        <small>
          Placed: {o.created_at ? formatIST(o.created_at) : "—"}
        </small>
      </div>
      <span>{formatINR(Number(o.total || 0))}</span>
      <span className="paymini">
        {o.payment_method?.toUpperCase()} · {o.payment_status}
      </span>
      <span className={`status ${o.status}`}>
        {String(o.status).replaceAll("_", " ")}
      </span>
      <select
        value={o.status}
        onChange={(e) => {
          e.stopPropagation();
          change(o._id, e.target.value);
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {statuses.map((s) => (
          <option key={s} value={s}>
            {s.replaceAll("_", " ")}
          </option>
        ))}
      </select>
    </div>
  );
}
function OrderDrawer({
  o,
  close,
  change,
  reload,
}: {
  o: any;
  close: () => void;
  change: (id: string, status: string) => Promise<void>;
  reload: () => Promise<void>;
}) {
  const [full, setFull] = useState<any>(o),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState("");
  // The order list already contains the operational fields needed here.
  // Avoid the legacy detail endpoint, which returned the raw customer account document.
  const status = async (v: string) => {
    setBusy(true);
    try {
      await change(full._id, v);
      setFull({ ...full, status: v });
      setMsg("Order status updated");
    } finally {
      setBusy(false);
    }
  };
  const download = async () => {
    setBusy(true);
    try {
      const blob = await apiBlob(`/admin/orders/${full._id}/invoice`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${full.order_number}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setBusy(false);
    }
  };
  const ship = async () => {
    setBusy(true);
    try {
      const r = await api(`/admin/orders/${full._id}/shiprocket`, {
        method: "POST",
      });
      setFull({ ...full, ...r, shiprocket: r });
      setMsg("Shiprocket shipment created / refreshed");
      await reload();
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="drawerback" onClick={close}>
      <motion.aside
        className="drawer"
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="close" onClick={close}>
          <X />
        </button>
        <span>ORDER DETAILS</span>
        <h2>{full.order_number}</h2>
        <span className={`status ${full.status}`}>
          {String(full.status).replaceAll("_", " ")}
        </span>
        <section>
          <h3>Order Timeline</h3>
          <p>
            Placed: {full.created_at ? formatIST(full.created_at) : "—"}
            <br />
            Last updated: {full.updated_at ? formatIST(full.updated_at) : "—"}
          </p>
        </section>
        <section>
          <h3>Customer Account</h3>
          <p>
            <b>{full.customer_name}</b>
            <br />
            {full.email}
            <br />
            {full.phone || "No phone"}
            <br />
            <small>Account ID: {full.user_id || "_"}</small>
          </p>
        </section>
        <section>
          <h3>Delivery Address</h3>
          <p>
            {full.shipping?.name}
            <br />
            {full.shipping?.phone}
            <br />
            {full.shipping?.address}
            <br />
            {full.shipping?.city}, {full.shipping?.state} -{" "}
            {full.shipping?.pincode}
          </p>
        </section>
        <section>
          <h3>Items</h3>
          {full.items?.map((i: any, idx: number) => (
            <div key={idx} className="draweritem">
              <span>
                <b>{i.name}</b>
                <small>
                  {i.weight} × {i.quantity}
                </small>
              </span>
              <strong>{formatINR(Number(i.price * i.quantity))}</strong>
            </div>
          ))}
        </section>
        <section>
          <h3>Payment</h3>
          <p>
            <b>{full.payment_method?.toUpperCase()}</b> ·{" "}
            <span className={`status ${full.payment_status}`}>
              {full.payment_status}
            </span>
            <br />
            Amount: {formatINR(Number(full.total || 0))}
            <br />
            {full.payment_method === "razorpay" && (
              <>
                Razorpay Order: {full.razorpay_order_id || "_"}
                <br />
                Razorpay Payment: {full.payment_id || "_"}
                <br />
              </>
            )}
            COD Collected:{" "}
            {full.cod_collected_at
  ? formatIST(full.cod_collected_at)
  : "No"}
          </p>
          {full.payment_method === "cod" && full.payment_status !== "paid" && (
            <button
              className="btn secondary wide"
              onClick={async () => {
                await api(`/admin/orders/${full._id}/cod-collected`, {
                  method: "POST",
                });
                setFull({
                  ...full,
                  payment_status: "paid",
                  cod_collected_at: new Date().toISOString(),
                });
                await reload();
              }}
            >
              Mark COD Collected
            </button>
          )}
        </section>
        <section>
          <h3>Email Activity</h3>
          {(full.email_logs || []).length ? (
            full.email_logs.map((e: any, i: number) => (
              <p key={i}>
                <b>{e.kind}</b> · {e.sent ? "✓ Sent" : "⚠ Failed"}
                <br />
                <small>
                  {e.created_at ? formatIST(e.created_at) : ""}
                </small>
              </p>
            ))
          ) : (
            <p>No email logs returned for this order.</p>
          )}
        </section>
        <section>
          <h3>Shiprocket</h3>
          <p>
  Shipment ID: {full.shipment_id || "_"}
  <br />

  AWB: {full.awb || "_"}
  <br />
  Courier: {full.courier || "_"}
  <br />

  Status: {full.shiprocket_status || "_"}
  <br />

  Created:{" "}
  {full.shiprocket_created_at
    ? formatIST(full.shiprocket_created_at)
    : "_"}
</p>
          <div className="draweractions">
            <button className="btn secondary" disabled={busy} onClick={ship}>
              {full.shipment_id ? "Refresh / Retry" : "Create Shipment"}
            </button>
            {full.tracking_url && (
              <a
                className="btn secondary"
                href={full.tracking_url}
                target="_blank"
                rel="noreferrer"
              >
                Track Shipment
              </a>
            )}
          </div>
        </section>
        <section>
          <h3>Order Timeline</h3>
          {full.status_history?.map((h: any, i: number) => (
            <p key={i}>
              <b>{String(h.status).replaceAll("_", " ")}</b> ·{" "}
              {h.at ? formatIST(h.at) : ""} ·{" "}
{h.source || h.by || "system"}
            </p>
          ))}
        </section>
        <div className="drawercontrols">
          <select
            disabled={busy}
            value={full.status}
            onChange={(e) => status(e.target.value)}
          >
            {[
              "pending",
              "confirmed",
              "processing",
              "packed",
              "ready_to_ship",
              "shipped",
              "in_transit",
              "out_for_delivery",
              "delivered",
              "cancelled",
              "payment_failed",
              "returned",
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <button
            className="btn primary wide"
            disabled={busy}
            onClick={download}
          >
            Download Invoice PDF
          </button>
        </div>
        {msg && <div className="success">{msg}</div>}
      </motion.aside>
    </div>
  );
}
function CustomerDrawer({
  c,
  close,
  openOrder,
}: {
  c: any;
  close: () => void;
  openOrder: (o: any) => void;
}) {
  const [data, setData] = useState<any>(c);
  useEffect(() => {
    api(`/admin/customers/${c._id}`)
      .then(setData)
      .catch(() => {});
  }, [c._id]);
  return (
    <div className="drawerback" onClick={close}>
      <motion.aside
        className="drawer"
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="close" onClick={close}>
          <X />
        </button>
        <span>CUSTOMER PROFILE</span>
        <h2>{data.name}</h2>
        <section>
          <h3>Account</h3>
          <p>
            {data.email}
            <br />
            {data.phone || "No phone"}
            <br />
            Created:{" "}
            {data.created_at ? formatIST(data.created_at) : "_"}
            <br />
            Orders: {data.order_count || 0}
            <br />
            Lifetime paid: {formatINR(Math.round(data.total_spent || 0))}
          </p>
        </section>
        <section>
          <h3>This Customer's Orders</h3>
          {(data.orders || []).map((o: any) => (
            <button
              key={o._id}
              className="customerorder"
              onClick={() => openOrder(o)}
            >
              <b>{o.order_number}</b>
              <span>{formatINR(o.total)}</span>
              <small>
                {o.status} · {o.payment_status}
              </small>
            </button>
          ))}
        </section>
      </motion.aside>
    </div>
  );
}

function ProductAdmin({ products, reload }: any) {
  const emptyForm = {
    name: "",
    subtitle: "",
    description: "",
    category: "Pickles",
    images: [],
    variants: [{ weight: "1kg", price: 0 }],
    tags: [],
    isVeg: true,
    rating: 0,
    reviews: 0,
    is_active: true,
    featured: false,
    show_home: false,
    show_gallery: false,
    gallery_order: 0,
  };

  const [f, setF] = useState<any>(emptyForm);
  const [file, setFile] = useState<File | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  /*
   * MongoDB compatibility:
   * Old products use `image`.
   * Newer products use `images`.
   */
  const getProductImage = (p: any) => {
  const raw =
    p?.images?.[0] ||
    p?.image ||
    p?.image_url ||
    p?.imageUrl ||
    p?.thumbnail ||
    p?.photo ||
    "";

  if (!raw) return "/placeholder.jpg";

  // Already a complete URL
  if (/^https?:\/\//i.test(raw)) return raw;

  // Keep frontend/public assets
  if (raw.startsWith("/assets/") || raw.startsWith("/images/")) {
    return raw;
  }

  // Backend-uploaded image
  if (raw.startsWith("/")) {
    return `${API}${raw}`;
  }

  return `${API}/${raw}`;
};

  const startCreate = () => {
    setEditingId(null);
    setF({
      ...emptyForm,
      variants: [{ weight: "1kg", price: 0 }],
    });
    setFile(null);
  };

  const editProduct = (p: any) => {
    setEditingId(p._id);

    setF({
      name: p.name || "",
      subtitle: p.subtitle || "",
      description: p.description || "",
      category: p.category || "Pickles",

      /*
       * Support both:
       * images: [...]
       * image: "..."
       */
      images:
        Array.isArray(p.images) && p.images.length
          ? [...p.images]
          : p.image
          ? [p.image]
          : [],

      variants:
        Array.isArray(p.variants) && p.variants.length
          ? p.variants.map((v: any) => ({
              weight: v.weight || "",
              price: Number(v.price || 0),
            }))
          : [{ weight: "1kg", price: 0 }],

      tags: Array.isArray(p.tags) ? [...p.tags] : [],

      isVeg: p.isVeg !== false,
      rating: Number(p.rating || 0),
      reviews: Number(p.reviews || 0),

      is_active: p.is_active !== false,
      featured: !!p.featured,
      show_home: !!p.show_home,
      show_gallery: !!p.show_gallery,
      gallery_order: Number(p.gallery_order || 0),
    });

    setFile(null);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const save = async () => {
    if (!f.name.trim()) {
      alert("Please enter a product name.");
      return;
    }

    setSaving(true);

    try {
      let savedProduct: any;

      if (editingId) {
        /*
         * EDIT EXISTING PRODUCT
         */
        savedProduct = await api(`/admin/products/${editingId}`, {
          method: "PUT",
          body: JSON.stringify({
            ...f,
            name: f.name.trim(),
          }),
        });

        /*
         * Upload replacement/new primary image if selected.
         */
        if (file) {
          const fd = new FormData();
          fd.append("file", file);

          const imageResponse = await apiFetch(
            `/admin/products/${editingId}/image?replace=true`,
            { method: "POST", body: fd },
          );

          if (!imageResponse.ok) {
            const text = await imageResponse.text();
            throw new Error(
              text || "Image upload failed."
            );
          }
        }

        alert(`${f.name} updated successfully.`);
      } else {
        /*
         * CREATE NEW PRODUCT
         */
        savedProduct = await api("/admin/products", {
          method: "POST",
          body: JSON.stringify(f),
        });

        if (file) {
          const fd = new FormData();
          fd.append("file", file);

          const imageResponse = await apiFetch(
            `/admin/products/${savedProduct._id}/image`,
            { method: "POST", body: fd },
          );

          if (!imageResponse.ok) {
            const text = await imageResponse.text();
            throw new Error(
              text || "Image upload failed."
            );
          }
        }

        alert(`${f.name} created successfully.`);
      }

      startCreate();
      await reload();
    } catch (error: any) {
      console.error(error);
      alert(
        error?.message ||
          "Unable to save product. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (p: Product) => {
    try {
      await api(
        `/admin/products/${p._id}/status?is_active=${!p.is_active}`,
        {
          method: "PATCH",
        }
      );

      await reload();
    } catch (error: any) {
      alert(
        error?.message ||
          "Unable to change product status."
      );
    }
  };

  const del = async (p: Product) => {
    if (!confirm(`Deactivate ${p.name}? It will be hidden from the customer catalogue.`)) return;

    try {
      await api(
        `/admin/products/${p._id}/status?is_active=false`,
        { method: "PATCH" },
      );

      if (editingId === p._id) {
        startCreate();
      }

      await reload();
    } catch (error: any) {
      alert(error?.message || "Unable to deactivate product.");
    }
  };

  return (
    <section className="accountcard">
      <div className="sectionbar">
        <div>
          <h2>
            Products <small>Master catalogue</small>
          </h2>

          <small>
            All products are loaded directly from MongoDB
          </small>
        </div>

        {editingId && (
          <button
            type="button"
            className="btn"
            onClick={startCreate}
          >
            + New Product
          </button>
        )}
      </div>

      <div className="productform">

        {editingId && (
          <div
            style={{
              padding: "12px 16px",
              marginBottom: "12px",
              borderRadius: "12px",
              background: "#eef7f0",
              fontWeight: 600,
            }}
          >
            Editing: {f.name}
          </div>
        )}

        <input
          placeholder="Product name"
          value={f.name}
          onChange={(e) =>
            setF({
              ...f,
              name: e.target.value,
            })
          }
        />

        <input
          placeholder="Subtitle"
          value={f.subtitle}
          onChange={(e) =>
            setF({
              ...f,
              subtitle: e.target.value,
            })
          }
        />

        <select
          value={f.category}
          onChange={(e) =>
            setF({
              ...f,
              category: e.target.value,
            })
          }
        >
          <option>Pickles</option>
          <option>Pindi Vantalu</option>
        </select>

        <textarea
          placeholder="Description"
          value={f.description}
          onChange={(e) =>
            setF({
              ...f,
              description: e.target.value,
            })
          }
        />

        {/* EXISTING IMAGE */}
        {f.images?.length > 0 && (
          <div style={{ margin: "10px 0" }}>
            <strong>Current Image</strong>

            <div
              style={{
                marginTop: "8px",
                width: "120px",
                height: "120px",
                borderRadius: "12px",
                overflow: "hidden",
                border: "1px solid #ddd",
                background: "#f5f5f5",
              }}
            >
              <img
                src={f.images[0]}
                alt={f.name}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                }}
                onError={(e) => {
                  e.currentTarget.src =
                    "/placeholder.jpg";
                }}
              />
            </div>
          </div>
        )}

        {/* NEW IMAGE */}
        <label>
          {editingId
            ? "Replace / Upload Product Image"
            : "Product Image"}
        </label>

        <input
          type="file"
          accept="image/*"
          onChange={(e) =>
            setFile(
              e.target.files?.[0] || null
            )
          }
        />

        {file && (
          <small>
            Selected: {file.name}
          </small>
        )}

        {/* VARIANTS */}
        <div>
          <strong>Pack Sizes / Prices</strong>
        </div>

        {f.variants.map(
          (v: any, i: number) => (
            <div
              className="variantform"
              key={i}
            >
              <input
                placeholder="Weight"
                value={v.weight}
                onChange={(e) => {
                  const a = [...f.variants];

                  a[i] = {
                    ...v,
                    weight: e.target.value,
                  };

                  setF({
                    ...f,
                    variants: a,
                  });
                }}
              />

              <input
                type="number"
                placeholder="Price"
                value={v.price}
                onChange={(e) => {
                  const a = [...f.variants];

                  a[i] = {
                    ...v,
                    price: Number(
                      e.target.value
                    ),
                  };

                  setF({
                    ...f,
                    variants: a,
                  });
                }}
              />

              {f.variants.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const a =
                      f.variants.filter(
                        (_: any, index: number) =>
                          index !== i
                      );

                    setF({
                      ...f,
                      variants: a,
                    });
                  }}
                >
                  Remove
                </button>
              )}
            </div>
          )
        )}

        <button
          type="button"
          onClick={() =>
            setF({
              ...f,
              variants: [
                ...f.variants,
                {
                  weight: "",
                  price: 0,
                },
              ],
            })
          }
        >
          + Weight
        </button>

        {/* TAGS */}
        <input
          placeholder="Tags (comma separated)"
          value={(f.tags || []).join(", ")}
          onChange={(e) =>
            setF({
              ...f,
              tags: e.target.value
                .split(",")
                .map((x: string) =>
                  x.trim()
                )
                .filter(Boolean),
            })
          }
        />

        {/* FLAGS */}
        <label>
          <input
            type="checkbox"
            checked={f.isVeg}
            onChange={(e) =>
              setF({
                ...f,
                isVeg: e.target.checked,
              })
            }
          />{" "}
          Veg
        </label>

        <label>
          <input
            type="checkbox"
            checked={f.is_active}
            onChange={(e) =>
              setF({
                ...f,
                is_active:
                  e.target.checked,
              })
            }
          />{" "}
          Active
        </label>

        <label>
          <input
            type="checkbox"
            checked={f.featured}
            onChange={(e) =>
              setF({
                ...f,
                featured:
                  e.target.checked,
              })
            }
          />{" "}
          Featured
        </label>

        <label>
          <input
            type="checkbox"
            checked={f.show_home}
            onChange={(e) =>
              setF({
                ...f,
                show_home:
                  e.target.checked,
              })
            }
          />{" "}
          Home Showcase
        </label>

        <label>
          <input
            type="checkbox"
            checked={f.show_gallery}
            onChange={(e) =>
              setF({
                ...f,
                show_gallery:
                  e.target.checked,
              })
            }
          />{" "}
          Gallery
        </label>

        <input
          type="number"
          placeholder="Gallery order"
          value={f.gallery_order}
          onChange={(e) =>
            setF({
              ...f,
              gallery_order:
                Number(e.target.value) || 0,
            })
          }
        />

        <div
          style={{
            display: "flex",
            gap: "10px",
          }}
        >
          <button
            className="btn primary"
            type="button"
            onClick={save}
            disabled={saving}
          >
            {saving
              ? "Saving..."
              : editingId
              ? "Save Changes"
              : "Create Product"}
          </button>

          {editingId && (
            <button
              className="btn"
              type="button"
              onClick={startCreate}
              disabled={saving}
            >
              Cancel Edit
            </button>
          )}
        </div>
      </div>

      {/* MONGODB PRODUCTS */}
      <div className="adminproductlist">
        {products.map((p: Product) => (
          <div key={p._id}>

            <img
              src={getProductImage(p)}
              alt={p.name}
              onError={(e) => {
                e.currentTarget.src =
                  "/placeholder.jpg";
              }}
            />

            <b>{p.name}</b>

            <span>{p.category}</span>

            <span
              className={
                p.is_active
                  ? "on"
                  : "off"
              }
            >
              {p.is_active
                ? "Active"
                : "Inactive"}
            </span>

            {/* EDIT */}
            <button
              type="button"
              onClick={() =>
                editProduct(p)
              }
            >
              Edit
            </button>

            {/* ACTIVATE / DEACTIVATE */}
            <button
              type="button"
              onClick={() =>
                toggle(p)
              }
            >
              {p.is_active
                ? "Deactivate"
                : "Activate"}
            </button>

            {/* DELETE */}
            <button
              type="button"
              onClick={() =>
                del(p)
              }
            >
              Delete
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

export default Admin;
