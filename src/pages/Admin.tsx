import { useCallback, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Clock,
  Edit3,
  IndianRupee,
  Leaf,
  LogOut,
  Mail,
  MessageSquare,
  PackageCheck,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Truck,
  Users,
  X,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";

type AdminStats = {
  total_orders: number;
  total_users: number;
  total_products: number;
  total_revenue: number;
};

type AdminOrder = {
  _id: string;
  id?: string;
  order_number?: string;
  user_id?: string;
  customer_name?: string;
  name?: string;
  email?: string;
  phone?: string;
  status?: string;
  payment_method?: string;
  payment_status?: string;
  total_amount?: number;
  created_at?: string;
  shipping?: {
    name?: string;
    phone?: string;
    address?: string;
    city?: string;
    pincode?: string;
  };
  items?: Array<{
    product_id?: string;
    name?: string;
    weight?: string;
    price?: number;
    quantity?: number;
    qty?: number;
    image?: string;
  }>;
};

type AdminContact = {
  _id: string;
  name?: string;
  email?: string;
  phone?: string;
  message?: string;
  created_at?: string;
};

type ProductVariant = {
  weight: string;
  price: number;
};

type AdminProduct = {
  _id?: string;
  id: string;
  name: string;
  subtitle: string;
  description: string;
  image: string;
  category: "pickles" | "pindi-vantalu";
  tags: string[];
  variants: ProductVariant[];
  isVeg: boolean;
  rating: number;
  reviews: number;
  is_active: boolean;
};

type ProductForm = {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  image: string;
  category: "pickles" | "pindi-vantalu";
  tagsText: string;
  variants: ProductVariant[];
  isVeg: boolean;
  rating: number;
  reviews: number;
  is_active: boolean;
};

type TabKey = "dashboard" | "orders" | "products" | "messages" | "operations";

const statusOptions = [
  "pending",
  "confirmed",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
] as const;

const emptyProductForm: ProductForm = {
  id: "",
  name: "",
  subtitle: "",
  description: "",
  image: "",
  category: "pickles",
  tagsText: "",
  variants: [
    { weight: "1kg", price: 0 },
    { weight: "500g", price: 0 },
    { weight: "250g", price: 0 },
  ],
  isVeg: true,
  rating: 4.5,
  reviews: 0,
  is_active: true,
};

function formatDate(value?: string) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getStatusStyle(status?: string) {
  switch (String(status || "").toLowerCase()) {
    case "delivered":
      return "bg-emerald-50 text-emerald-700 border-emerald-100";
    case "shipped":
      return "bg-blue-50 text-blue-700 border-blue-100";
    case "packed":
      return "bg-violet-50 text-violet-700 border-violet-100";
    case "confirmed":
      return "bg-amber-50 text-amber-700 border-amber-100";
    case "cancelled":
      return "bg-red-50 text-red-600 border-red-100";
    default:
      return "bg-slate-50 text-slate-600 border-slate-100";
  }
}

function normalizeProduct(product: Partial<AdminProduct>): AdminProduct {
  return {
    _id: product._id,
    id: String(product.id || ""),
    name: String(product.name || ""),
    subtitle: String(product.subtitle || ""),
    description: String(product.description || ""),
    image: String(product.image || ""),
    category:
      product.category === "pindi-vantalu" ? "pindi-vantalu" : "pickles",
    tags: Array.isArray(product.tags) ? product.tags.map(String) : [],
    variants: Array.isArray(product.variants)
      ? product.variants.map((variant) => ({
          weight: String(variant.weight || ""),
          price: Number(variant.price || 0),
        }))
      : [],
    isVeg: product.isVeg !== false,
    rating: Number(product.rating ?? 4.5),
    reviews: Number(product.reviews ?? 0),
    is_active: product.is_active !== false,
  };
}

function productToForm(product: AdminProduct): ProductForm {
  return {
    id: product.id,
    name: product.name,
    subtitle: product.subtitle,
    description: product.description,
    image: product.image,
    category: product.category,
    tagsText: product.tags.join(", "),
    variants:
      product.variants.length > 0
        ? product.variants.map((variant) => ({ ...variant }))
        : [
            { weight: "1kg", price: 0 },
            { weight: "500g", price: 0 },
            { weight: "250g", price: 0 },
          ],
    isVeg: product.isVeg,
    rating: product.rating,
    reviews: product.reviews,
    is_active: product.is_active,
  };
}

export default function Admin() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const API = String(import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

  const [tab, setTab] = useState<TabKey>("dashboard");

  const [stats, setStats] = useState<AdminStats>({
    total_orders: 0,
    total_users: 0,
    total_products: 0,
    total_revenue: 0,
  });

  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [contacts, setContacts] = useState<AdminContact[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [deliveryBoys, setDeliveryBoys] = useState<Array<{_id?: string; name: string; phone: string; vehicle?: string; is_active?: boolean}>>([]);
  const [selectedOrderForOps, setSelectedOrderForOps] = useState<string>("");
  const [deliveryForm, setDeliveryForm] = useState({ delivery_boy_id: "", delivery_boy_name: "", delivery_boy_phone: "", delivery_vehicle: "", pickup_time: "", delivery_eta: "", delivery_notes: "" });
  const [notifyChannel, setNotifyChannel] = useState<"email" | "whatsapp" | "sms">("email");
  const [notifyMessage, setNotifyMessage] = useState("");
  const [newDeliveryBoy, setNewDeliveryBoy] = useState({ name: "", phone: "", vehicle: "" });

  const [orderQuery, setOrderQuery] = useState("");
  const [productQuery, setProductQuery] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const [productEditorOpen, setProductEditorOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [productForm, setProductForm] =
    useState<ProductForm>(emptyProductForm);
  const [savingProduct, setSavingProduct] = useState(false);
  const [productBusyId, setProductBusyId] = useState<string | null>(null);

  const adminRequest = useCallback(
    async <T,>(path: string, options: RequestInit = {}): Promise<T> => {
      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Admin session expired. Please login again.");
      }

      const response = await fetch(`${API}${path}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(options.headers || {}),
        },
      });

      let data: unknown = null;

      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (response.status === 401 || response.status === 403) {
        throw new Error("Admin access denied.");
      }

      if (!response.ok) {
        const message =
          typeof data === "object" &&
          data !== null &&
          "detail" in data &&
          typeof (data as { detail?: unknown }).detail === "string"
            ? (data as { detail: string }).detail
            : `Request failed (${response.status})`;

        throw new Error(message);
      }

      return data as T;
    },
    [API]
  );

  const loadAdminData = useCallback(
    async (quiet = false) => {
      if (quiet) setRefreshing(true);
      else setLoading(true);

      setError("");

      try {
        const [statsData, ordersData, contactsData, productsData, deliveryData] =
          await Promise.all([
            adminRequest<AdminStats>("/admin/stats"),
            adminRequest<AdminOrder[]>("/admin/orders"),
            adminRequest<AdminContact[]>("/admin/contacts"),
            adminRequest<AdminProduct[]>("/admin/products"),
            adminRequest<Array<{_id?: string; name: string; phone: string; vehicle?: string; is_active?: boolean}>>("/admin/delivery-boys"),
          ]);

        setStats(statsData);
        setOrders(Array.isArray(ordersData) ? ordersData : []);
        setContacts(Array.isArray(contactsData) ? contactsData : []);
        setDeliveryBoys(Array.isArray(deliveryData) ? deliveryData : []);
        setProducts(
          Array.isArray(productsData)
            ? productsData.map((item) => normalizeProduct(item))
            : []
        );
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load admin data"
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [adminRequest]
  );

  useEffect(() => {
    if (!user) {
      navigate("/login", { replace: true });
      return;
    }

    void loadAdminData();
  }, [user, navigate, loadAdminData]);

  useEffect(() => {
    if (!successMessage) return;

    const timeout = window.setTimeout(() => setSuccessMessage(""), 2800);
    return () => window.clearTimeout(timeout);
  }, [successMessage]);

  const updateStatus = async (orderId: string, status: string) => {
    setUpdatingOrderId(orderId);
    setError("");

    try {
      await adminRequest<{ ok: boolean }>(
        `/admin/orders/${encodeURIComponent(orderId)}/status`,
        {
          method: "PUT",
          body: JSON.stringify({ status }),
        }
      );

      setOrders((current) =>
        current.map((order) =>
          order._id === orderId ? { ...order, status } : order
        )
      );

      setSuccessMessage("Order status updated");
      void adminRequest<AdminStats>("/admin/stats").then(setStats);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed");
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const filteredOrders = useMemo(() => {
    const value = orderQuery.trim().toLowerCase();

    if (!value) return orders;

    return orders.filter((order) =>
      [
        order._id,
        order.order_number,
        order.name,
        order.customer_name,
        order.email,
        order.phone,
        order.status,
        order.payment_method,
        order.payment_status,
      ]
        .filter(Boolean)
        .some((item) => String(item).toLowerCase().includes(value))
    );
  }, [orders, orderQuery]);

  const filteredProducts = useMemo(() => {
    const value = productQuery.trim().toLowerCase();

    if (!value) return products;

    return products.filter((product) =>
      [
        product.id,
        product.name,
        product.subtitle,
        product.category,
        product.tags.join(" "),
        product.is_active ? "active" : "inactive",
      ].some((item) => item.toLowerCase().includes(value))
    );
  }, [products, productQuery]);

  const activeOrders = orders.filter(
    (order) =>
      !["delivered", "cancelled"].includes(
        String(order.status || "").toLowerCase()
      )
  ).length;

  const deliveredOrders = orders.filter(
    (order) => String(order.status || "").toLowerCase() === "delivered"
  ).length;

  const activeProducts = products.filter((product) => product.is_active).length;
  const inactiveProducts = products.length - activeProducts;

  const openCreateProduct = () => {
    setEditingProductId(null);
    setProductForm({
      ...emptyProductForm,
      variants: emptyProductForm.variants.map((variant) => ({ ...variant })),
    });
    setProductEditorOpen(true);
    setError("");
  };

  const openEditProduct = (product: AdminProduct) => {
    setEditingProductId(product.id);
    setProductForm(productToForm(product));
    setProductEditorOpen(true);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const closeProductEditor = () => {
    if (savingProduct) return;

    setProductEditorOpen(false);
    setEditingProductId(null);
  };

  const updateVariant = (
    index: number,
    field: keyof ProductVariant,
    value: string
  ) => {
    setProductForm((current) => {
      const variants = current.variants.map((variant, variantIndex) => {
        if (variantIndex !== index) return variant;

        return {
          ...variant,
          [field]: field === "price" ? Number(value) : value,
        };
      });

      return { ...current, variants };
    });
  };

  const addVariant = () => {
    setProductForm((current) => ({
      ...current,
      variants: [...current.variants, { weight: "", price: 0 }],
    }));
  };

  const removeVariant = (index: number) => {
    setProductForm((current) => ({
      ...current,
      variants: current.variants.filter((_, i) => i !== index),
    }));
  };

  const validateProduct = () => {
    if (!productForm.id.trim()) return "Product ID is required";
    if (!productForm.name.trim()) return "Product name is required";
    if (!productForm.image.trim()) return "Product image is required";
    if (productForm.variants.length === 0) {
      return "At least one price variant is required";
    }

    const invalidVariant = productForm.variants.some(
      (variant) => !variant.weight.trim() || Number(variant.price) <= 0
    );

    if (invalidVariant) {
      return "Every variant needs a weight and price above 0";
    }

    return "";
  };

  const saveProduct = async () => {
    const validationError = validateProduct();

    if (validationError) {
      setError(validationError);
      return;
    }

    setSavingProduct(true);
    setError("");

    const payload: AdminProduct = {
      id: productForm.id.trim(),
      name: productForm.name.trim(),
      subtitle: productForm.subtitle.trim(),
      description: productForm.description.trim(),
      image: productForm.image.trim(),
      category: productForm.category,
      tags: productForm.tagsText
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      variants: productForm.variants.map((variant) => ({
        weight: variant.weight.trim(),
        price: Number(variant.price),
      })),
      isVeg: productForm.isVeg,
      rating: Number(productForm.rating || 0),
      reviews: Number(productForm.reviews || 0),
      is_active: productForm.is_active,
    };

    try {
      if (editingProductId) {
        await adminRequest(`/products/${encodeURIComponent(editingProductId)}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });

        setSuccessMessage("Product updated successfully");
      } else {
        await adminRequest("/products", {
          method: "POST",
          body: JSON.stringify(payload),
        });

        setSuccessMessage("Product created successfully");
      }

      setProductEditorOpen(false);
      setEditingProductId(null);

      const [productsData, statsData] = await Promise.all([
        adminRequest<AdminProduct[]>("/admin/products"),
        adminRequest<AdminStats>("/admin/stats"),
      ]);

      setProducts(productsData.map((item) => normalizeProduct(item)));
      setStats(statsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save product");
    } finally {
      setSavingProduct(false);
    }
  };

  const toggleProduct = async (product: AdminProduct) => {
    const nextActive = !product.is_active;

    setProductBusyId(product.id);
    setError("");

    try {
      await adminRequest(
        `/products/${encodeURIComponent(
          product.id
        )}/status?is_active=${nextActive}`,
        {
          method: "PATCH",
        }
      );

      setProducts((current) =>
        current.map((item) =>
          item.id === product.id
            ? { ...item, is_active: nextActive }
            : item
        )
      );

      setSuccessMessage(
        nextActive ? "Product activated" : "Product deactivated"
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to change product status"
      );
    } finally {
      setProductBusyId(null);
    }
  };

  const deleteProduct = async (product: AdminProduct) => {
    const confirmed = window.confirm(
      `Delete "${product.name}" permanently?\n\nThis cannot be undone.`
    );

    if (!confirmed) return;

    setProductBusyId(product.id);
    setError("");

    try {
      await adminRequest(`/products/${encodeURIComponent(product.id)}`, {
        method: "DELETE",
      });

      setProducts((current) =>
        current.filter((item) => item.id !== product.id)
      );

      setStats((current) => ({
        ...current,
        total_products: Math.max(0, current.total_products - 1),
      }));

      setSuccessMessage("Product deleted permanently");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete product");
    } finally {
      setProductBusyId(null);
    }
  };

  const createDeliveryBoy = async () => {
    if (!newDeliveryBoy.name.trim() || !/^[6-9]\d{9}$/.test(newDeliveryBoy.phone)) { setError("Enter delivery boy name and valid 10-digit phone"); return; }
    try {
      await adminRequest("/admin/delivery-boys", { method: "POST", body: JSON.stringify({ ...newDeliveryBoy, is_active: true }) });
      setNewDeliveryBoy({ name: "", phone: "", vehicle: "" });
      setSuccessMessage("Delivery boy added");
      await loadAdminData(true);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to add delivery boy"); }
  };

  const assignDelivery = async () => {
    if (!selectedOrderForOps) { setError("Select an order first"); return; }
    try {
      await adminRequest(`/admin/orders/${encodeURIComponent(selectedOrderForOps)}/delivery`, { method: "PUT", body: JSON.stringify(deliveryForm) });
      setSuccessMessage("Delivery assignment saved");
      await loadAdminData(true);
    } catch (err) { setError(err instanceof Error ? err.message : "Delivery assignment failed"); }
  };

  const sendAdminNotification = async () => {
    if (!selectedOrderForOps) { setError("Select an order first"); return; }
    try {
      await adminRequest(`/admin/orders/${encodeURIComponent(selectedOrderForOps)}/notify`, { method: "POST", body: JSON.stringify({ channel: notifyChannel, message: notifyMessage || undefined }) });
      setSuccessMessage(`${notifyChannel.toUpperCase()} notification sent`);
      setNotifyMessage("");
    } catch (err) { setError(err instanceof Error ? err.message : "Notification failed"); }
  };

  const downloadInvoice = async (kind: "invoice" | "summary") => {
    if (!selectedOrderForOps) { setError("Select an order first"); return; }
    const token = localStorage.getItem("token") || "";
    try {
      const res = await fetch(`${API}/admin/orders/${encodeURIComponent(selectedOrderForOps)}/invoice/${kind}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error("Invoice download failed");
      const blob = await res.blob(); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `${kind}-${selectedOrderForOps}.pdf`; a.click(); URL.revokeObjectURL(url);
    } catch (err) { setError(err instanceof Error ? err.message : "Invoice download failed"); }
  };

  const logoutAdmin = () => {
    logout();
    navigate("/", { replace: true });
  };

  if (!user) return null;

  const inputClass =
    "min-h-[48px] w-full rounded-xl border border-[#dfe5de] bg-[#fbfcf9] px-3 text-xs text-[#293a30] outline-none transition focus:border-[#78a183] focus:ring-4 focus:ring-[#78a183]/10";

  return (
    <div className="min-h-screen bg-[#f5f7f3] pb-10">
      {/* HEADER */}
      <header className="gradient-brand safe-top relative overflow-hidden rounded-b-[2rem] px-4 pb-7 pt-3">
        <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-[#e5c66f]/15 blur-2xl" />

        <div className="relative z-10 flex items-center gap-3">
          <motion.button
            whileTap={{ scale: 0.88 }}
            type="button"
            onClick={() => navigate("/profile")}
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white backdrop-blur-xl"
          >
            <ArrowLeft className="h-5 w-5" />
          </motion.button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#e5c877]" />
              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#e5c877]">
                Secure Admin
              </p>
            </div>

            <h1 className="truncate font-display text-2xl font-bold text-white">
              Operations Dashboard
            </h1>
          </div>

          <button
            type="button"
            onClick={logoutAdmin}
            className="ml-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white/80"
            aria-label="Logout"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>

        <div className="relative z-10 mt-5 flex items-center justify-between rounded-2xl border border-white/12 bg-white/10 p-3 backdrop-blur-xl">
          <div>
            <p className="text-[8px] uppercase tracking-wider text-white/45">
              Signed in as
            </p>
            <p className="mt-1 max-w-[230px] truncate text-xs font-semibold text-white">
              {user.email}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadAdminData(true)}
            disabled={refreshing}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-[#e5c877] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
          </button>
        </div>
      </header>

      {/* TABS */}
      <div className="sticky top-0 z-30 bg-[#f5f7f3]/90 px-4 py-3 backdrop-blur-xl">
        <div className="grid grid-cols-5 rounded-2xl border border-white bg-white p-1 shadow-sm">
          {[
            { key: "dashboard", label: "Overview" },
            { key: "orders", label: "Orders" },
            { key: "products", label: "Products" },
            { key: "messages", label: "Messages" },
            { key: "operations", label: "Ops" },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as TabKey)}
              className={`rounded-xl px-1 py-2.5 text-[9px] font-bold transition ${
                tab === item.key
                  ? "bg-[#1f5b3a] text-white shadow-sm"
                  : "text-[#768178]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <main className="px-4">
        {successMessage && (
          <div className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-100 bg-emerald-50 p-3 text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <p className="text-[10px] font-semibold">{successMessage}</p>
          </div>
        )}

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-2xl border border-red-100 bg-red-50 p-4 text-red-600">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold">Admin request failed</p>
              <p className="mt-1 text-[10px] leading-5">{error}</p>
            </div>
          </div>
        )}

        {loading ? (
          <div className="flex min-h-[55vh] flex-col items-center justify-center">
            <RefreshCw className="h-8 w-8 animate-spin text-[#39764d]" />
            <p className="mt-3 text-xs font-semibold text-[#6f7a72]">
              Loading secure dashboard...
            </p>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {/* OVERVIEW */}
            {tab === "dashboard" && (
              <motion.section
                key="dashboard"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className="grid grid-cols-2 gap-3">
                  {[
                    {
                      label: "Total Orders",
                      value: stats.total_orders,
                      icon: ShoppingBag,
                    },
                    {
                      label: "Customers",
                      value: stats.total_users,
                      icon: Users,
                    },
                    {
                      label: "Products",
                      value: stats.total_products,
                      icon: PackageCheck,
                    },
                    {
                      label: "Revenue",
                      value: `₹${Number(
                        stats.total_revenue || 0
                      ).toLocaleString("en-IN")}`,
                      icon: IndianRupee,
                    },
                  ].map((card, index) => {
                    const Icon = card.icon;

                    return (
                      <motion.div
                        key={card.label}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className="rounded-[1.5rem] border border-white bg-white p-4 shadow-[0_12px_35px_rgba(38,72,50,0.06)]"
                      >
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#edf4ec] text-[#39764d]">
                          <Icon className="h-5 w-5" />
                        </div>

                        <p className="mt-3 text-[9px] uppercase tracking-wider text-[#8a938d]">
                          {card.label}
                        </p>

                        <p className="mt-1 break-words font-display text-2xl font-bold text-[#293a30]">
                          {card.value}
                        </p>
                      </motion.div>
                    );
                  })}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-[1.5rem] border border-[#dfe7de] bg-[#edf4ea] p-4">
                    <Clock className="h-5 w-5 text-[#39764d]" />
                    <p className="mt-3 text-[9px] uppercase tracking-wider text-[#7d8980]">
                      Active Orders
                    </p>
                    <p className="mt-1 font-display text-2xl font-bold text-[#235c3a]">
                      {activeOrders}
                    </p>
                  </div>

                  <div className="rounded-[1.5rem] border border-[#e9dfc5] bg-[#fff8e8] p-4">
                    <CheckCircle2 className="h-5 w-5 text-[#b57d26]" />
                    <p className="mt-3 text-[9px] uppercase tracking-wider text-[#8b8067]">
                      Delivered
                    </p>
                    <p className="mt-1 font-display text-2xl font-bold text-[#7d5b24]">
                      {deliveredOrders}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setTab("products")}
                    className="rounded-[1.5rem] border border-white bg-white p-4 text-left shadow-[0_12px_35px_rgba(38,72,50,0.05)]"
                  >
                    <PackageCheck className="h-5 w-5 text-[#39764d]" />
                    <p className="mt-3 text-[9px] uppercase tracking-wider text-[#8a938d]">
                      Active Products
                    </p>
                    <p className="mt-1 font-display text-2xl font-bold text-[#293a30]">
                      {activeProducts}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab("products")}
                    className="rounded-[1.5rem] border border-white bg-white p-4 text-left shadow-[0_12px_35px_rgba(38,72,50,0.05)]"
                  >
                    <ToggleLeft className="h-5 w-5 text-[#b57d26]" />
                    <p className="mt-3 text-[9px] uppercase tracking-wider text-[#8a938d]">
                      Inactive
                    </p>
                    <p className="mt-1 font-display text-2xl font-bold text-[#293a30]">
                      {inactiveProducts}
                    </p>
                  </button>
                </div>

                <div className="mt-5 rounded-[1.7rem] border border-white bg-white p-4 shadow-[0_12px_35px_rgba(38,72,50,0.05)]">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b57d26]">
                        Latest Orders
                      </p>
                      <h2 className="mt-1 font-display text-xl font-bold text-[#293a30]">
                        Store activity
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => setTab("orders")}
                      className="rounded-full bg-[#edf4ec] px-3 py-1.5 text-[9px] font-bold text-[#39764d]"
                    >
                      View all
                    </button>
                  </div>

                  <div className="mt-3 space-y-2">
                    {orders.slice(0, 4).map((order) => (
                      <div
                        key={order._id}
                        className="flex items-center gap-3 rounded-xl bg-[#f7f8f4] p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-[#31453a]">
                            {order.order_number || order._id}
                          </p>
                          <p className="mt-1 text-[9px] text-[#8a938d]">
                            {formatDate(order.created_at)}
                          </p>
                        </div>

                        <span
                          className={`rounded-full border px-2.5 py-1 text-[8px] font-bold capitalize ${getStatusStyle(
                            order.status
                          )}`}
                        >
                          {order.status || "pending"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.section>
            )}

            {/* ORDERS */}
            {tab === "orders" && (
              <motion.section
                key="orders"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className="flex items-center gap-3 rounded-2xl border border-[#dfe5de] bg-white px-4">
                  <Search className="h-4 w-4 text-[#39764d]" />
                  <input
                    value={orderQuery}
                    onChange={(event) => setOrderQuery(event.target.value)}
                    placeholder="Search order, customer or status"
                    className="min-h-[52px] w-full bg-transparent text-sm outline-none"
                  />
                </div>

                <div className="mt-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b57d26]">
                    Order Management
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-[#293a30]">
                    {filteredOrders.length} orders
                  </h2>
                </div>

                <div className="mt-3 space-y-3">
                  {filteredOrders.map((order, index) => {
                    const customerName =
                      order.shipping?.name ||
                      order.name ||
                      order.customer_name ||
                      "Customer";

                    const customerPhone =
                      order.shipping?.phone || order.phone || "";

                    return (
                      <motion.article
                        key={order._id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(index * 0.025, 0.18) }}
                        className="rounded-[1.6rem] border border-white bg-white p-4 shadow-[0_12px_35px_rgba(38,72,50,0.05)]"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[9px] uppercase tracking-wider text-[#8a938d]">
                              Order
                            </p>
                            <p className="mt-1 break-all text-xs font-bold text-[#31453a]">
                              {order.order_number || order._id}
                            </p>
                          </div>

                          <p className="text-lg font-bold text-[#235c3a]">
                            ₹{Number(order.total_amount || 0).toLocaleString(
                              "en-IN"
                            )}
                          </p>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <div className="rounded-xl bg-[#f7f8f4] p-3">
                            <p className="text-[8px] uppercase tracking-wider text-[#8a938d]">
                              Customer
                            </p>
                            <p className="mt-1 truncate text-xs font-semibold text-[#31453a]">
                              {customerName}
                            </p>
                            {customerPhone && (
                              <p className="mt-1 text-[9px] text-[#7d877f]">
                                {customerPhone}
                              </p>
                            )}
                          </div>

                          <div className="rounded-xl bg-[#f7f8f4] p-3">
                            <p className="text-[8px] uppercase tracking-wider text-[#8a938d]">
                              Payment
                            </p>
                            <p className="mt-1 text-xs font-semibold capitalize text-[#31453a]">
                              {order.payment_method || "—"}
                            </p>
                            <p className="mt-1 text-[9px] capitalize text-[#7d877f]">
                              {order.payment_status || "—"}
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          <span
                            className={`rounded-full border px-2.5 py-1 text-[8px] font-bold capitalize ${getStatusStyle(
                              order.status
                            )}`}
                          >
                            {order.status || "pending"}
                          </span>

                          <p className="text-[9px] text-[#8a938d]">
                            {formatDate(order.created_at)}
                          </p>
                        </div>

                        <div className="relative mt-3">
                          <select
                            value={order.status || "pending"}
                            disabled={updatingOrderId === order._id}
                            onChange={(event) =>
                              void updateStatus(order._id, event.target.value)
                            }
                            className="min-h-[46px] w-full appearance-none rounded-xl border border-[#dce5db] bg-[#edf4ea] px-3 pr-10 text-xs font-semibold capitalize text-[#39764d] outline-none disabled:opacity-60"
                          >
                            {statusOptions.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>

                          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#39764d]" />
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            navigate(
                              `/track?order=${encodeURIComponent(order._id)}`
                            )
                          }
                          className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1f5b3a] text-xs font-semibold text-white"
                        >
                          <Truck className="h-4 w-4" />
                          Open Tracking
                        </button>
                      </motion.article>
                    );
                  })}
                </div>
              </motion.section>
            )}

            {/* PRODUCTS */}
            {tab === "products" && (
              <motion.section
                key="products"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <AnimatePresence>
                  {productEditorOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="mb-5 rounded-[1.8rem] border border-white bg-white p-4 shadow-[0_18px_45px_rgba(38,72,50,0.08)]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#b57d26]">
                            Product Editor
                          </p>
                          <h2 className="mt-1 font-display text-xl font-bold text-[#293a30]">
                            {editingProductId
                              ? "Edit Product"
                              : "Add New Product"}
                          </h2>
                        </div>

                        <button
                          type="button"
                          onClick={closeProductEditor}
                          className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f1f3ef] text-[#748078]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      {productForm.image && (
                        <div className="mt-4 overflow-hidden rounded-2xl border border-[#e2e7e1] bg-[#f6f7f4]">
                          <img
                            src={productForm.image}
                            alt="Product preview"
                            className="h-36 w-full object-cover"
                            onError={(event) => {
                              event.currentTarget.style.display = "none";
                            }}
                          />
                        </div>
                      )}

                      <div className="mt-4 space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="mb-1 block text-[9px] font-semibold text-[#6f7a72]">
                              Product ID
                            </label>
                            <input
                              className={inputClass}
                              value={productForm.id}
                              disabled={Boolean(editingProductId)}
                              placeholder="mango-pickle"
                              onChange={(event) =>
                                setProductForm((current) => ({
                                  ...current,
                                  id: event.target.value
                                    .toLowerCase()
                                    .replace(/\s+/g, "-"),
                                }))
                              }
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-[9px] font-semibold text-[#6f7a72]">
                              Category
                            </label>
                            <select
                              className={inputClass}
                              value={productForm.category}
                              onChange={(event) =>
                                setProductForm((current) => ({
                                  ...current,
                                  category: event.target.value as
                                    | "pickles"
                                    | "pindi-vantalu",
                                }))
                              }
                            >
                              <option value="pickles">Pickles</option>
                              <option value="pindi-vantalu">
                                Pindi Vantalu
                              </option>
                            </select>
                          </div>
                        </div>

                        <input
                          className={inputClass}
                          value={productForm.name}
                          placeholder="Product name"
                          onChange={(event) =>
                            setProductForm((current) => ({
                              ...current,
                              name: event.target.value,
                            }))
                          }
                        />

                        <input
                          className={inputClass}
                          value={productForm.subtitle}
                          placeholder="Subtitle"
                          onChange={(event) =>
                            setProductForm((current) => ({
                              ...current,
                              subtitle: event.target.value,
                            }))
                          }
                        />

                        <textarea
                          className={`${inputClass} min-h-[90px] py-3`}
                          value={productForm.description}
                          placeholder="Product description"
                          onChange={(event) =>
                            setProductForm((current) => ({
                              ...current,
                              description: event.target.value,
                            }))
                          }
                        />

                        <input
                          className={inputClass}
                          value={productForm.image}
                          placeholder="Product image URL"
                          onChange={(event) =>
                            setProductForm((current) => ({
                              ...current,
                              image: event.target.value,
                            }))
                          }
                        />

                        <input
                          className={inputClass}
                          value={productForm.tagsText}
                          placeholder="Tags separated by commas"
                          onChange={(event) =>
                            setProductForm((current) => ({
                              ...current,
                              tagsText: event.target.value,
                            }))
                          }
                        />

                        <div className="rounded-2xl bg-[#f7f8f4] p-3">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-bold text-[#31453a]">
                              Weight & Price Variants
                            </p>

                            <button
                              type="button"
                              onClick={addVariant}
                              className="flex items-center gap-1 rounded-lg bg-[#edf4ec] px-2.5 py-1.5 text-[9px] font-bold text-[#39764d]"
                            >
                              <Plus className="h-3 w-3" />
                              Add
                            </button>
                          </div>

                          <div className="mt-3 space-y-2">
                            {productForm.variants.map((variant, index) => (
                              <div
                                key={index}
                                className="grid grid-cols-[1fr_1fr_36px] gap-2"
                              >
                                <input
                                  className={inputClass}
                                  value={variant.weight}
                                  placeholder="500g"
                                  onChange={(event) =>
                                    updateVariant(
                                      index,
                                      "weight",
                                      event.target.value
                                    )
                                  }
                                />

                                <input
                                  type="number"
                                  min={1}
                                  className={inputClass}
                                  value={variant.price}
                                  onFocus={(event) => event.currentTarget.select()}
                                  placeholder="Price"
                                  onChange={(event) =>
                                    updateVariant(
                                      index,
                                      "price",
                                      event.target.value
                                    )
                                  }
                                />

                                <button
                                  type="button"
                                  onClick={() => removeVariant(index)}
                                  disabled={productForm.variants.length === 1}
                                  className="flex h-12 items-center justify-center rounded-xl bg-red-50 text-red-500 disabled:opacity-30"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <label className="flex min-h-[48px] items-center justify-between rounded-xl border border-[#dfe5de] bg-[#fbfcf9] px-3">
                            <div className="flex items-center gap-2">
                              <Leaf className="h-4 w-4 text-[#39764d]" />
                              <span className="text-[10px] font-semibold text-[#526158]">
                                Vegetarian
                              </span>
                            </div>

                            <input
                              type="checkbox"
                              checked={productForm.isVeg}
                              onChange={(event) =>
                                setProductForm((current) => ({
                                  ...current,
                                  isVeg: event.target.checked,
                                }))
                              }
                            />
                          </label>

                          <label className="flex min-h-[48px] items-center justify-between rounded-xl border border-[#dfe5de] bg-[#fbfcf9] px-3">
                            <span className="text-[10px] font-semibold text-[#526158]">
                              Active
                            </span>

                            <input
                              type="checkbox"
                              checked={productForm.is_active}
                              onChange={(event) =>
                                setProductForm((current) => ({
                                  ...current,
                                  is_active: event.target.checked,
                                }))
                              }
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="mb-1 block text-[9px] font-semibold text-[#6f7a72]">
                              Rating
                            </label>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              max="5"
                              className={inputClass}
                              value={productForm.rating}
                              onChange={(event) =>
                                setProductForm((current) => ({
                                  ...current,
                                  rating: Number(event.target.value),
                                }))
                              }
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-[9px] font-semibold text-[#6f7a72]">
                              Reviews
                            </label>
                            <input
                              type="number"
                              min="0"
                              className={inputClass}
                              value={productForm.reviews}
                              onChange={(event) =>
                                setProductForm((current) => ({
                                  ...current,
                                  reviews: Number(event.target.value),
                                }))
                              }
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void saveProduct()}
                          disabled={savingProduct}
                          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1f5b3a] text-xs font-bold text-white shadow-[0_12px_26px_rgba(31,91,58,0.18)] disabled:opacity-60"
                        >
                          <Save className="h-4 w-4" />
                          {savingProduct
                            ? "Saving Product..."
                            : editingProductId
                            ? "Update Product"
                            : "Create Product"}
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="flex gap-2">
                  <div className="flex flex-1 items-center gap-3 rounded-2xl border border-[#dfe5de] bg-white px-4">
                    <Search className="h-4 w-4 shrink-0 text-[#39764d]" />
                    <input
                      value={productQuery}
                      onChange={(event) => setProductQuery(event.target.value)}
                      placeholder="Search products"
                      className="min-h-[52px] w-full bg-transparent text-sm outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={openCreateProduct}
                    className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl bg-[#1f5b3a] text-white shadow-md"
                  >
                    <Plus className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-4 flex items-end justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b57d26]">
                      Product Management
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-bold text-[#293a30]">
                      {filteredProducts.length} products
                    </h2>
                  </div>

                  <div className="text-right text-[9px] text-[#7d877f]">
                    <p>{activeProducts} active</p>
                    <p>{inactiveProducts} inactive</p>
                  </div>
                </div>

                {filteredProducts.length === 0 ? (
                  <div className="mt-4 rounded-[1.7rem] border border-dashed border-[#dce4dc] bg-white/60 p-8 text-center">
                    <PackageCheck className="mx-auto h-8 w-8 text-[#8da196]" />
                    <p className="mt-3 text-sm font-semibold text-[#31453a]">
                      No products found
                    </p>
                  </div>
                ) : (
                  <div className="mt-3 space-y-3">
                    {filteredProducts.map((product, index) => {
                      const lowestPrice =
                        product.variants.length > 0
                          ? Math.min(
                              ...product.variants.map((variant) =>
                                Number(variant.price || 0)
                              )
                            )
                          : 0;

                      return (
                        <motion.article
                          key={product.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            delay: Math.min(index * 0.025, 0.18),
                          }}
                          className={`overflow-hidden rounded-[1.6rem] border bg-white shadow-[0_12px_35px_rgba(38,72,50,0.05)] ${
                            product.is_active
                              ? "border-white"
                              : "border-slate-200 opacity-80"
                          }`}
                        >
                          <div className="flex gap-3 p-3">
                            <div className="h-24 w-24 shrink-0 overflow-hidden rounded-[1.2rem] bg-[#f1f3ef]">
                              {product.image ? (
                                <img
                                  src={product.image}
                                  alt={product.name}
                                  className="h-full w-full object-cover"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center">
                                  <PackageCheck className="h-6 w-6 text-[#8da196]" />
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="truncate font-display text-lg font-bold text-[#293a30]">
                                    {product.name}
                                  </p>
                                  <p className="mt-0.5 truncate text-[9px] text-[#7d877f]">
                                    {product.subtitle || product.id}
                                  </p>
                                </div>

                                <span
                                  className={`shrink-0 rounded-full px-2 py-1 text-[8px] font-bold ${
                                    product.is_active
                                      ? "bg-emerald-50 text-emerald-700"
                                      : "bg-slate-100 text-slate-500"
                                  }`}
                                >
                                  {product.is_active ? "Active" : "Inactive"}
                                </span>
                              </div>

                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                <span className="rounded-full bg-[#edf4ec] px-2 py-1 text-[8px] font-semibold capitalize text-[#39764d]">
                                  {product.category === "pindi-vantalu"
                                    ? "Pindi Vantalu"
                                    : "Pickles"}
                                </span>

                                <span className="flex items-center gap-1 text-[9px] text-[#7d877f]">
                                  <Star className="h-3 w-3 text-[#b57d26]" />
                                  {product.rating.toFixed(1)}
                                </span>

                                <span className="text-[9px] text-[#7d877f]">
                                  {product.isVeg ? "Veg" : "Non-Veg"}
                                </span>
                              </div>

                              <p className="mt-2 text-sm font-bold text-[#235c3a]">
                                From ₹{lowestPrice.toLocaleString("en-IN")}
                              </p>

                              <p className="mt-1 text-[9px] text-[#8a938d]">
                                {product.variants
                                  .map(
                                    (variant) =>
                                      `${variant.weight}: ₹${variant.price}`
                                  )
                                  .join(" • ")}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2 border-t border-[#edf0ec] p-3">
                            <button
                              type="button"
                              onClick={() => openEditProduct(product)}
                              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#edf4ec] text-[9px] font-bold text-[#39764d]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </button>

                            <button
                              type="button"
                              disabled={productBusyId === product.id}
                              onClick={() => void toggleProduct(product)}
                              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-[9px] font-bold ${
                                product.is_active
                                  ? "bg-[#fff8e8] text-[#9b6b1e]"
                                  : "bg-emerald-50 text-emerald-700"
                              } disabled:opacity-50`}
                            >
                              {product.is_active ? (
                                <ToggleLeft className="h-4 w-4" />
                              ) : (
                                <ToggleRight className="h-4 w-4" />
                              )}
                              {product.is_active ? "Disable" : "Activate"}
                            </button>

                            <button
                              type="button"
                              disabled={productBusyId === product.id}
                              onClick={() => void deleteProduct(product)}
                              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-red-50 text-[9px] font-bold text-red-600 disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        </motion.article>
                      );
                    })}
                  </div>
                )}
              </motion.section>
            )}

            {/* OPERATIONS */}
            {tab === "operations" && (
              <motion.section key="operations" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                <div className="rounded-[1.7rem] border border-white bg-white p-4 shadow-sm">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b57d26]">Delivery & Notifications</p>
                  <h2 className="mt-1 font-display text-xl font-bold text-[#293a30]">Complete App Operations</h2>
                  <select value={selectedOrderForOps} onChange={(e) => setSelectedOrderForOps(e.target.value)} className={`${inputClass} mt-4`}>
                    <option value="">Select an order</option>
                    {orders.map((o) => <option key={o._id} value={o._id}>{o.order_number || o._id} — {o.shipping?.name || o.name || "Customer"}</option>)}
                  </select>
                </div>
                <div className="rounded-[1.7rem] border border-white bg-white p-4 shadow-sm space-y-3">
                  <h3 className="font-semibold text-[#293a30]">Delivery team</h3>
                  <input className={inputClass} placeholder="Delivery boy name" value={newDeliveryBoy.name} onChange={(e) => setNewDeliveryBoy((v) => ({ ...v, name: e.target.value }))} />
                  <input className={inputClass} placeholder="10-digit phone" inputMode="numeric" value={newDeliveryBoy.phone} onChange={(e) => setNewDeliveryBoy((v) => ({ ...v, phone: e.target.value.replace(/\D/g, "").slice(0, 10) }))} />
                  <input className={inputClass} placeholder="Vehicle" value={newDeliveryBoy.vehicle} onChange={(e) => setNewDeliveryBoy((v) => ({ ...v, vehicle: e.target.value }))} />
                  <button type="button" onClick={() => void createDeliveryBoy()} className="w-full rounded-xl border border-[#d8e3d7] bg-[#edf4ec] py-3 text-sm font-bold text-[#39764d]">Add Delivery Boy</button>
                </div>
                <div className="rounded-[1.7rem] border border-white bg-white p-4 shadow-sm space-y-3">
                  <h3 className="font-semibold text-[#293a30]">Assign delivery</h3>
                  <select value={deliveryForm.delivery_boy_id} onChange={(e) => { const boy = deliveryBoys.find((b) => b._id === e.target.value); setDeliveryForm((f) => ({ ...f, delivery_boy_id: e.target.value, delivery_boy_name: boy?.name || "", delivery_boy_phone: boy?.phone || "", delivery_vehicle: boy?.vehicle || "" })); }} className={inputClass}>
                    <option value="">Choose delivery boy</option>{deliveryBoys.filter((b) => b.is_active !== false).map((b) => <option key={b._id} value={b._id}>{b.name} — {b.phone}</option>)}
                  </select>
                  <input className={inputClass} placeholder="Pickup time" value={deliveryForm.pickup_time} onChange={(e) => setDeliveryForm((f) => ({ ...f, pickup_time: e.target.value }))} />
                  <input className={inputClass} placeholder="Delivery ETA" value={deliveryForm.delivery_eta} onChange={(e) => setDeliveryForm((f) => ({ ...f, delivery_eta: e.target.value }))} />
                  <textarea className={`${inputClass} py-3`} placeholder="Delivery notes" value={deliveryForm.delivery_notes} onChange={(e) => setDeliveryForm((f) => ({ ...f, delivery_notes: e.target.value }))} />
                  <button type="button" onClick={() => void assignDelivery()} className="w-full rounded-xl bg-[#1f5b3a] py-3 text-sm font-bold text-white">Save Delivery Assignment</button>
                </div>
                <div className="rounded-[1.7rem] border border-white bg-white p-4 shadow-sm space-y-3">
                  <h3 className="font-semibold text-[#293a30]">Customer communication</h3>
                  <div className="grid grid-cols-3 gap-2">{(["email", "whatsapp", "sms"] as const).map((channel) => <button key={channel} type="button" onClick={() => setNotifyChannel(channel)} className={`rounded-xl py-2 text-xs font-bold ${notifyChannel === channel ? "bg-[#1f5b3a] text-white" : "bg-[#eef3ed] text-[#526158]"}`}>{channel.toUpperCase()}</button>)}</div>
                  <textarea className={`${inputClass} py-3`} placeholder="Optional custom message" value={notifyMessage} onChange={(e) => setNotifyMessage(e.target.value)} />
                  <button type="button" onClick={() => void sendAdminNotification()} className="w-full rounded-xl border border-[#d8e3d7] bg-white py-3 text-sm font-bold text-[#1f5b3a]">Send Notification</button>
                </div>
                <div className="rounded-[1.7rem] border border-white bg-white p-4 shadow-sm space-y-3">
                  <h3 className="font-semibold text-[#293a30]">PDF invoices</h3>
                  <div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => void downloadInvoice("invoice")} className="rounded-xl bg-[#fff6df] py-3 text-xs font-bold text-[#7d5b24]">Download Invoice</button><button type="button" onClick={() => void downloadInvoice("summary")} className="rounded-xl bg-[#edf4ec] py-3 text-xs font-bold text-[#39764d]">Download Summary</button></div>
                </div>
              </motion.section>
            )}

            {/* MESSAGES */}
            {tab === "messages" && (
              <motion.section
                key="messages"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b57d26]">
                    Customer Support
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-[#293a30]">
                    Contact Messages
                  </h2>
                  <p className="mt-1 text-[10px] text-[#818b84]">
                    Messages submitted through your backend contact endpoint.
                  </p>
                </div>

                {contacts.length === 0 ? (
                  <div className="mt-5 rounded-[1.7rem] border border-dashed border-[#dce4dc] bg-white/60 p-8 text-center">
                    <MessageSquare className="mx-auto h-8 w-8 text-[#8da196]" />
                    <p className="mt-3 text-sm font-semibold text-[#31453a]">
                      No messages yet
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    {contacts.map((contact, index) => (
                      <motion.article
                        key={contact._id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(index * 0.03, 0.18) }}
                        className="rounded-[1.6rem] border border-white bg-white p-4 shadow-[0_12px_35px_rgba(38,72,50,0.05)]"
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#edf4ec] text-[#39764d]">
                            <Mail className="h-4 w-4" />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-sm font-bold text-[#31453a]">
                                  {contact.name || "Customer"}
                                </p>
                                <p className="mt-1 truncate text-[9px] text-[#7d877f]">
                                  {contact.email || ""}
                                </p>
                              </div>

                              <p className="shrink-0 text-[8px] text-[#9aa19c]">
                                {formatDate(contact.created_at)}
                              </p>
                            </div>

                            {contact.phone && (
                              <p className="mt-2 text-[9px] font-medium text-[#39764d]">
                                {contact.phone}
                              </p>
                            )}

                            <p className="mt-3 whitespace-pre-wrap text-[11px] leading-5 text-[#66736a]">
                              {contact.message || "No message content"}
                            </p>
                          </div>
                        </div>
                      </motion.article>
                    ))}
                  </div>
                )}
              </motion.section>
            )}
          </AnimatePresence>
        )}
      </main>
    </div>
  );
}






