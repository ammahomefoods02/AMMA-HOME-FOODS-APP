import { ApiError, apiJson, clearAccessToken, clearCsrfToken, setAccessToken } from "@/lib/api";
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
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
  | "payment_pending"
  | "payment_failed"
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
  access_token?: string;
  csrf_token?: string;
  setup_required?: boolean;
  setup_token?: string;
  requires_2fa?: boolean;
  challenge_token?: string;
  recovery_codes?: string[];
  phone?: string;
}

export type AuthLoginResult =
  | { status: "authenticated" }
  | { status: "admin_2fa_required"; challengeToken: string }
  | { status: "admin_setup_required"; setupToken: string };

interface AuthContextType {
  user: User | null;
  loading: boolean;
  orders: Order[];
  ordersLoading: boolean;
  ordersError: string | null;

  login: (
    email: string,
    password: string
  ) => Promise<AuthLoginResult>;

  completeAdminSetup: (setupToken: string, code: string) => Promise<string[]>;
  verifyAdminTwoFactor: (challengeToken: string, code: string) => Promise<void>;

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

    case "payment_pending":
      return "payment_pending";

    case "payment_failed":
      return "payment_failed";

    case "confirmed":
    case "confirm":
      return "confirmed";

    case "processing":
    case "preparing":
    case "preparing order":
    case "packed":
    case "ready_to_ship":
      return "preparing";

    case "shipped":
    case "shipping":
    case "in_transit":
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
  const [orders, setOrders] = useState<Order[]>(() => {
    try {
      const cached = localStorage.getItem("amma-orders");
      const parsed = cached ? JSON.parse(cached) : [];
      return Array.isArray(parsed) ? parsed as Order[] : [];
    } catch {
      return [];
    }
  });
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // Prevent a slow startup /auth/me response from clearing a newer login token.
  const authRequestVersion = useRef(0);

  const saveUser = useCallback((rawUser: Record<string, unknown>) => {
    const normalized = normalizeUser(rawUser);
    if (!normalized.id || !normalized.email) {
      throw new Error("The API returned an incomplete account profile.");
    }
    try {
      const previousRaw = localStorage.getItem("amma-user") || localStorage.getItem("user");
      if (previousRaw) {
        const previousUser = normalizeUser(JSON.parse(previousRaw) as Record<string, unknown>);
        if (previousUser.id && previousUser.id !== normalized.id) {
          setOrders([]);
          localStorage.removeItem("amma-orders");
        }
      }
    } catch {
      localStorage.removeItem("amma-orders");
    }
    setUser(normalized);
    localStorage.setItem("amma-user", JSON.stringify(normalized));
    localStorage.setItem("user", JSON.stringify(normalized));
    return normalized;
  }, []);

  const fetchOrders = useCallback(async () => {
    const requestVersion = authRequestVersion.current;
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const data = await apiJson<unknown>("/orders/mine");
      if (requestVersion !== authRequestVersion.current) return;
      if (!Array.isArray(data)) {
        throw new Error("The order-history API returned an unexpected response.");
      }
      const normalized = data.map((item) => normalizeOrder(item as ApiOrder));
      setOrders(normalized);
      localStorage.setItem("amma-orders", JSON.stringify(normalized));
    } catch (error) {
      if (requestVersion !== authRequestVersion.current) return;
      // A temporary network/API failure is not proof that the account has
      // no orders. Keep the last successful result instead of showing a
      // misleading empty history.
      const message = error instanceof Error ? error.message : "Unable to load your order history.";
      if (error instanceof ApiError && error.status === 401) {
        // A cached profile is not an authenticated session. Clear only this
        // device's invalid session and its account-scoped order cache.
        await clearAccessToken();
        clearCsrfToken();
        setUser(null);
        setOrders([]);
        localStorage.removeItem("amma-user");
        localStorage.removeItem("user");
        localStorage.removeItem("amma-orders");
      }
      setOrdersError(message);
      console.error("Fetch orders error:", error);
    } finally {
      if (requestVersion === authRequestVersion.current) {
        setOrdersLoading(false);
      }
    }
  }, []);

  const refreshSession = useCallback(async (): Promise<User | null> => {
    // Verify the saved bearer token against MongoDB. Do not infer identity from
    // cached profile data or from the presence of an order.
    const requestVersion = authRequestVersion.current;
    try {
      const profileResponse = await apiJson<
        Record<string, unknown> | { user?: Record<string, unknown> }
      >("/auth/me");
      if (requestVersion !== authRequestVersion.current) return null;
      // Production website API wraps the sanitized MongoDB profile in { user }.
      // Accept both response shapes for compatibility with earlier deployments.
      const profile =
        profileResponse &&
        typeof profileResponse === "object" &&
        "user" in profileResponse &&
        profileResponse.user &&
        typeof profileResponse.user === "object"
          ? profileResponse.user
          : profileResponse as Record<string, unknown>;
      const currentUser = saveUser(profile);
      if (currentUser.isAdmin) {
        // Admin identity is trusted only because /auth/me validated the
        // existing cookie session or the revocable 2FA-issued mobile token.
        // Admins do not use the customer order-history bootstrap.
        setOrders([]);
        setOrdersError(null);
        return currentUser;
      }
      await fetchOrders();
      return currentUser;
    } catch (error) {
      // A login/logout started while this request was pending; its state wins.
      if (requestVersion !== authRequestVersion.current) return null;

      // Only a server-confirmed invalid/expired session should sign the
      // customer out. Network failures, offline launches and API 5xx errors
      // must never destroy a valid locally-held session token.
      const status = error instanceof ApiError ? error.status : null;
      if (status === 401 || status === 403) {
        await clearAccessToken();
        clearCsrfToken();
        setUser(null);
        setOrders([]);
        setOrdersError(null);
        localStorage.removeItem("amma-user");
        localStorage.removeItem("user");
        localStorage.removeItem("amma-orders");
        return null;
      }

      // Keep the cached profile visible during temporary connectivity/API
      // failures. The bearer token remains available for the next retry.
      try {
        const cached = localStorage.getItem("amma-user") || localStorage.getItem("user");
        if (cached) {
          const cachedUser = normalizeUser(JSON.parse(cached) as Record<string, unknown>);
          if (cachedUser.id && cachedUser.email && !cachedUser.isAdmin) {
            setUser(cachedUser);
            return cachedUser;
          }
        }
      } catch {
        // Ignore malformed cached profile; never treat it as authenticated.
      }
      return null;
    }
  }, [fetchOrders, saveUser]);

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
  ): Promise<AuthLoginResult> => {
    authRequestVersion.current += 1;
    const data = await apiJson<AuthApiResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    // These short-lived tokens are kept only in the Login screen's memory.
    // No administrator session is created until the existing 2FA endpoint
    // verifies the authenticator or one-time recovery code.
    if (data?.setup_required) {
      if (!data.setup_token) throw new Error("The server did not return the administrator 2FA setup challenge.");
      return { status: "admin_setup_required", setupToken: data.setup_token };
    }
    if (data?.requires_2fa) {
      if (!data.challenge_token) throw new Error("The server did not return the administrator 2FA challenge.");
      return { status: "admin_2fa_required", challengeToken: data.challenge_token };
    }

    const hasSession = Capacitor.isNativePlatform()
      ? Boolean(data?.access_token)
      : Boolean(data?.csrf_token);
    if (!data?.user || !hasSession) {
      throw new Error("The server did not return a valid login session and account profile.");
    }

    const incomingUser = normalizeUser(data.user);
    if (incomingUser.isAdmin) {
      throw new Error("Administrator sign-in must complete the server's mandatory 2FA challenge.");
    }
    if (data.access_token) await setAccessToken(data.access_token);
    saveUser(data.user);
    await fetchOrders();
    return { status: "authenticated" };
  }, [fetchOrders, saveUser]);

  const persistAdminSession = useCallback(async (data: AuthApiResponse) => {
    const hasSession = Capacitor.isNativePlatform()
      ? Boolean(data.access_token)
      : Boolean(data.csrf_token);
    if (!data.user || !hasSession || !normalizeUser(data.user).isAdmin) {
      throw new Error("The server did not return a verified administrator session.");
    }
    if (data.access_token) await setAccessToken(data.access_token);
    saveUser(data.user);
    setOrders([]);
    setOrdersError(null);
  }, [saveUser]);

  const completeAdminSetup = useCallback(async (setupToken: string, code: string): Promise<string[]> => {
    authRequestVersion.current += 1;
    const data = await apiJson<AuthApiResponse>("/auth/admin/2fa/enable", {
      method: "POST",
      body: JSON.stringify({ setup_token: setupToken, code }),
    });
    await persistAdminSession(data);
    return Array.isArray(data.recovery_codes) ? data.recovery_codes : [];
  }, [persistAdminSession]);

  const verifyAdminTwoFactor = useCallback(async (challengeToken: string, code: string): Promise<void> => {
    authRequestVersion.current += 1;
    const data = await apiJson<AuthApiResponse>("/auth/admin/2fa/verify", {
      method: "POST",
      body: JSON.stringify({ challenge_token: challengeToken, code }),
    });
    await persistAdminSession(data);
  }, [persistAdminSession]);

  const googleLogin = useCallback(async (credential: string) => {
    authRequestVersion.current += 1;
    const data = await apiJson<AuthApiResponse>("/auth/google", {
      method: "POST",
      body: JSON.stringify({ credential }),
    });

    if (data?.setup_required || data?.requires_2fa) {
      throw new Error(
        "This is an administrator account. Complete sign-in through the existing Website Admin 2FA flow, then return to the app."
      );
    }
    const hasSession = Capacitor.isNativePlatform()
      ? Boolean(data?.access_token)
      : Boolean(data?.csrf_token);
    if (!data?.user || !hasSession) {
      throw new Error("The server did not return a valid login session and account profile.");
    }

    if (data.access_token) await setAccessToken(data.access_token);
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
    authRequestVersion.current += 1;

    // Remove this device token before revoking the session so the previous
    // account cannot receive order alerts after logout.
    if (Capacitor.isNativePlatform()) {
      const pushToken = localStorage.getItem("android_fcm_token");
      try {
        if (pushToken) {
          await apiJson("/push/android/unregister", {
            method: "POST",
            body: JSON.stringify({ token: pushToken }),
          });
        }
        await PushNotifications.unregister();
      } catch (error) {
        console.warn("Push token unregister failed:", error);
      }
    }

    // Hide the account immediately, but keep the encrypted token until the
    // server has received the revocation request.
    localStorage.removeItem("amma-user");
    localStorage.removeItem("user");
    localStorage.removeItem("amma-orders");
    localStorage.removeItem("signup-password");
    localStorage.removeItem("android_fcm_token");
    localStorage.removeItem("android_fcm_marketing_opt_in");
    localStorage.removeItem("android_push_pending_preferences");
    localStorage.removeItem("amma-order-push-opt-in");
    setUser(null);
    setOrders([]);
    setOrdersError(null);

    try {
      await apiJson("/auth/logout", { method: "POST" });
    } catch (error) {
      console.warn("Server sign-out request failed; local session was cleared:", error);
    } finally {
      await clearAccessToken();
      clearCsrfToken();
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
        ordersLoading,
        ordersError,
        login,
        completeAdminSetup,
        verifyAdminTwoFactor,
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
