import { apiJson, clearCsrfToken, setCsrfToken } from "@/lib/api";
import { disableAndroidOrderPushNotifications } from "@/lib/androidPush";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  isAdmin: boolean;
}

export interface OrderItem {
  name: string;
  price: number;
  quantity: number;
  image?: string;
  weight?: string;
  product_id?: string;
}

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "shipped"
  | "delivered"
  | "cancelled";

export interface Order {
  id: string;
  order_number: string;
  total_amount: number;
  items: OrderItem[];
  payment_method: string;
  payment_status: string;
  status: OrderStatus;
  created_at: string;

  shipping?: {
    name?: string;
    phone?: string;
    address?: string;
    city?: string;
    pincode?: string;
  };

  notes?: string;
}

interface ApiOrderItem {
  product_id?: string;
  name?: string;
  price?: number;
  qty?: number;
  quantity?: number;
  image?: string;
  weight?: string;
  total?: number;
}

interface ApiOrder {
  _id?: string;
  id?: string;

  order_id?: string;
  order_number?: string;

  total?: number;
  total_amount?: number;

  items?: ApiOrderItem[];

  payment?: string;
  payment_method?: string;

  payment_status?: string;

  status?: string;

  date?: string;
  created_at?: string;
  createdAt?: string;

  shipping?: {
    name?: string;
    phone?: string;
    address?: string;
    city?: string;
    pincode?: string;
  };

  name?: string;
  phone?: string;
  address?: string;
  city?: string;
  pincode?: string;

  notes?: string;
}

interface AuthApiResponse {
  user?: Record<string, unknown>;
  csrf_token?: string;
  setup_required?: boolean;
  requires_2fa?: boolean;
  phone?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  orders: Order[];

  login: (
    email: string,
    password: string
  ) => Promise<boolean>;

  signup: (
    name: string,
    email: string,
    phone: string,
    password: string
  ) => Promise<boolean>;

  googleLogin: (
    credential: string
  ) => Promise<void>;

  logout: () => Promise<void>;

  fetchOrders: () => Promise<void>;
  refreshSession: () => Promise<User | null>;
  updatePhone: (phone: string) => Promise<void>;

  /*
   * Kept for compatibility with Checkout.tsx.
   * Real orders are created by FastAPI /orders.
   */
  addOrder: (
    order: Omit<
      Order,
      "id" | "created_at" | "status"
    >
  ) => Order;

  isAdmin: boolean;
}

const AuthContext =
  createContext<AuthContextType | undefined>(
    undefined
  );

/*
 * ----------------------------------------------------
 * USER NORMALIZATION
 * ----------------------------------------------------
 */

function normalizeUser(
  data: Record<string, unknown>
): User {
  return {
    id: String(
      data.id ??
        data._id ??
        ""
    ),

    name: String(
      data.full_name ??
        data.name ??
        ""
    ),

    email: String(
      data.email ??
        ""
    ),

    phone: String(
      data.phone ??
        ""
    ),

    isAdmin: Boolean(
      data.role === "admin" ||
        data.is_admin === true ||
        data.isAdmin === true
    ),
  };
}

/*
 * ----------------------------------------------------
 * ORDER STATUS
 * ----------------------------------------------------
 */

function normalizeStatus(
  status?: string
): OrderStatus {
  const value = String(
    status ?? "pending"
  )
    .trim()
    .toLowerCase();

  switch (value) {
    case "placed":
    case "pending":
    case "order placed":
      return "pending";

    case "confirmed":
    case "confirm":
      return "confirmed";

    case "preparing":
    case "preparing order":
      return "preparing";

    case "shipped":
    case "shipping":
      return "shipped";

    case "out_for_delivery":
    case "out for delivery":
      return "shipped";

    case "delivered":
      return "delivered";

    case "cancelled":
    case "canceled":
      return "cancelled";

    default:
      return "pending";
  }
}

/*
 * ----------------------------------------------------
 * PAYMENT METHOD
 * ----------------------------------------------------
 */

function normalizePaymentMethod(
  payment?: string,
  paymentMethod?: string
): string {
  const value = String(
    paymentMethod ??
      payment ??
      "cod"
  )
    .trim()
    .toLowerCase();

  if (
    value === "cod" ||
    value === "cash on delivery"
  ) {
    return "cod";
  }

  if (
    value === "razorpay" ||
    value === "online" ||
    value === "paid online"
  ) {
    return "razorpay";
  }

  return value || "cod";
}

/*
 * ----------------------------------------------------
 * ORDER NORMALIZATION
 * ----------------------------------------------------
 */

function normalizeOrder(
  order: ApiOrder
): Order {
  const items: OrderItem[] = (
    order.items ?? []
  ).map((item) => ({
    name: String(
      item.name ??
        item.product_id ??
        "Product"
    ),

    product_id: item.product_id
      ? String(item.product_id)
      : undefined,

    price: Number(
      item.price ?? 0
    ),

    quantity: Number(
      item.quantity ??
        item.qty ??
        1
    ),

    image: item.image
      ? String(item.image)
      : undefined,

    weight: item.weight
      ? String(item.weight)
      : undefined,
  }));

  const shipping =
    order.shipping ??
    {
      name: order.name,
      phone: order.phone,
      address: order.address,
      city: order.city,
      pincode: order.pincode,
    };

  return {
    id: String(
      order._id ??
        order.id ??
        order.order_id ??
        ""
    ),

    order_number: String(
      order.order_number ??
        order.order_id ??
        order._id ??
        "ORDER"
    ),

    total_amount: Number(
      order.total_amount ??
        order.total ??
        0
    ),

    items,

    payment_method:
      normalizePaymentMethod(
        order.payment,
        order.payment_method
      ),

    payment_status: String(
      order.payment_status ??
        "pending"
    ),

    status:
      normalizeStatus(
        order.status
      ),

    created_at: String(
      order.created_at ??
        order.createdAt ??
        order.date ??
        new Date().toISOString()
    ),

    shipping,

    notes: order.notes
      ? String(order.notes)
      : "",
  };
}

/*
 * ----------------------------------------------------
 * AUTH PROVIDER
 * ----------------------------------------------------
 */

export const AuthProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const saveUser = useCallback((rawUser: Record<string, unknown>) => {
    const normalized = normalizeUser(rawUser);
    if (!normalized.id || !normalized.email) {
      throw new Error("The API returned an incomplete account profile.");
    }
    setUser(normalized);
    localStorage.setItem("amma-user", JSON.stringify(normalized));
    localStorage.setItem("user", JSON.stringify(normalized));
    // Old app JWTs are deliberately not used by the shared Website API.
    localStorage.removeItem("token");
    return normalized;
  }, []);

  const fetchOrders = useCallback(async () => {
    try {
      const data = await apiJson<unknown>("/orders/mine");
      if (!Array.isArray(data)) {
        setOrders([]);
        return;
      }
      const normalized = data.map((item) => normalizeOrder(item as ApiOrder));
      setOrders(normalized);
      localStorage.setItem("amma-orders", JSON.stringify(normalized));
    } catch (error) {
      setOrders([]);
      if (!(error instanceof Error && /401|login|required|session/i.test(error.message))) {
        console.error("Fetch orders error:", error);
      }
    }
  }, []);

  const refreshSession = useCallback(async (): Promise<User | null> => {
    // The Website API's admin endpoint is the authoritative server-side role check.
    // Do not trust a role flag from localStorage or expose the raw /auth/me document.
    try {
      await apiJson("/admin/stats");
      const cached = (() => {
        try {
          const raw = localStorage.getItem("amma-user") || localStorage.getItem("user");
          return raw ? normalizeUser(JSON.parse(raw)) : null;
        } catch {
          return null;
        }
      })();
      const adminUser: User = cached?.isAdmin
        ? cached
        : { id: "verified-admin-session", name: "Administrator", email: "", phone: "", isAdmin: true };
      setUser(adminUser);
      localStorage.setItem("amma-user", JSON.stringify(adminUser));
      localStorage.setItem("user", JSON.stringify(adminUser));
      localStorage.removeItem("token");
      setOrders([]);
      return adminUser;
    } catch {
      // A customer session is checked through the authenticated, owner-scoped orders endpoint.
    }

    try {
      const data = await apiJson<unknown>("/orders/mine");
      if (!Array.isArray(data)) throw new Error("Invalid orders response");
      const normalizedOrders = data.map((item) => normalizeOrder(item as ApiOrder));
      setOrders(normalizedOrders);
      localStorage.setItem("amma-orders", JSON.stringify(normalizedOrders));

      let cached: User | null = null;
      try {
        const raw = localStorage.getItem("amma-user") || localStorage.getItem("user");
        cached = raw ? normalizeUser(JSON.parse(raw)) : null;
      } catch {
        cached = null;
      }

      // Never let a cached admin flag survive a failed server-side admin check.
      const firstOrder = data[0] as Record<string, unknown> | undefined;
      const customerUser: User = cached && !cached.isAdmin
        ? cached
        : {
            id: String(firstOrder?.user_id || "verified-customer-session"),
            name: String(firstOrder?.customer_name || "Customer"),
            email: String(firstOrder?.email || ""),
            phone: String(firstOrder?.phone || ""),
            isAdmin: false,
          };
      setUser(customerUser);
      localStorage.setItem("amma-user", JSON.stringify(customerUser));
      localStorage.setItem("user", JSON.stringify(customerUser));
      localStorage.removeItem("token");
      return customerUser;
    } catch {
      setUser(null);
      setOrders([]);
      localStorage.removeItem("amma-user");
      localStorage.removeItem("user");
      localStorage.removeItem("token");
      localStorage.removeItem("amma-orders");
      clearCsrfToken();
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const initialize = async () => {
      try {
        await refreshSession();
      } finally {
        if (active) setLoading(false);
      }
    };
    void initialize();
    return () => {
      active = false;
    };
  }, [refreshSession]);

  useEffect(() => {
    if (user) {
      localStorage.setItem("amma-orders", JSON.stringify(orders));
    }
  }, [orders, user]);

  const signup = useCallback(async (
    name: string,
    email: string,
    phone: string,
    _password: string
  ): Promise<boolean> => {
    try {
      await apiJson("/auth/signup/request-otp", {
        method: "POST",
        body: JSON.stringify({ name, email, phone, password: _password }),
      });
      return true;
    } catch (error) {
      console.error("Signup OTP request failed:", error);
      return false;
    }
  }, []);

  const login = useCallback(async (
    email: string,
    password: string
  ): Promise<boolean> => {
    const data = await apiJson<AuthApiResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    if (data?.setup_required || data?.requires_2fa) {
      throw new Error(
        "This is an administrator account. Sign in through the existing Website Admin login and complete its 2FA verification, then return to the app."
      );
    }
    if (!data?.user || !data?.csrf_token) {
      throw new Error("The server did not create a valid secure session.");
    }

    setCsrfToken(data.csrf_token);
    const currentUser = saveUser(data.user);
    if (currentUser.isAdmin) {
      throw new Error("Administrator access requires Website Admin 2FA.");
    }
    await fetchOrders();
    return true;
  }, [fetchOrders, saveUser]);

  const googleLogin = useCallback(async (credential: string) => {
    const data = await apiJson<AuthApiResponse>("/auth/google", {
      method: "POST",
      body: JSON.stringify({ credential }),
    });

    if (data?.setup_required || data?.requires_2fa) {
      throw new Error(
        "This is an administrator account. Complete sign-in through the existing Website Admin 2FA flow, then return to the app."
      );
    }
    if (!data?.user || !data?.csrf_token) {
      throw new Error("The server did not create a valid secure session.");
    }

    setCsrfToken(data.csrf_token);
    const currentUser = saveUser(data.user);
    if (currentUser.isAdmin) {
      throw new Error("Administrator access requires Website Admin 2FA.");
    }
    await fetchOrders();
  }, [fetchOrders, saveUser]);

  const updatePhone = useCallback(async (phone: string) => {
    const data = await apiJson<AuthApiResponse>("/auth/phone", {
      method: "PUT",
      body: JSON.stringify({ phone }),
    });
    const updatedPhone = String(data?.phone || phone);
    setUser((current) => {
      if (!current) return current;
      const updated = { ...current, phone: updatedPhone };
      localStorage.setItem("amma-user", JSON.stringify(updated));
      localStorage.setItem("user", JSON.stringify(updated));
      return updated;
    });
  }, []);

  const logout = useCallback(async () => {
    try {
      await disableAndroidOrderPushNotifications();
    } catch (error) {
      console.warn("Android push unregister failed during sign-out:", error);
    }
    try {
      await apiJson("/auth/logout", { method: "POST" });
    } catch (error) {
      console.warn("Sign-out request failed:", error);
    } finally {
      localStorage.removeItem("amma-user");
      localStorage.removeItem("user");
      localStorage.removeItem("token");
      localStorage.removeItem("amma-orders");
      localStorage.removeItem("signup-password");
      clearCsrfToken();
      setUser(null);
      setOrders([]);
    }
  }, []);

  const addOrder = useCallback((
    orderData: Omit<Order, "id" | "created_at" | "status">
  ): Order => ({
    ...orderData,
    id: "LOCAL-" + Date.now().toString(36).toUpperCase(),
    created_at: new Date().toISOString(),
    status: "pending",
  }), []);

  const isAdmin = Boolean(user?.isAdmin);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        orders,
        login,
        signup,
        googleLogin,
        logout,
        fetchOrders,
        refreshSession,
        updatePhone,
        addOrder,
        isAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

/*
 * ----------------------------------------------------
 * useAuth
 * ----------------------------------------------------
 */

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
