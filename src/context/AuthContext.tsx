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

interface GoogleLoginData {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  is_admin: boolean;
  access_token: string;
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
    userData: GoogleLoginData
  ) => void;

  logout: () => Promise<void>;

  fetchOrders: () => Promise<void>;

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
      data.is_admin ??
        data.isAdmin ??
        false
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

  /*
   * Current logged-in user
   */
  const [user, setUser] =
    useState<User | null>(() => {
      try {
        const saved =
          localStorage.getItem(
            "amma-user"
          ) ??
          localStorage.getItem(
            "user"
          );

        if (
          !saved ||
          saved === "null"
        ) {
          return null;
        }

        return normalizeUser(
          JSON.parse(saved)
        );
      } catch {
        return null;
      }
    });

  /*
   * Orders belonging to CURRENT user
   */
  const [orders, setOrders] =
    useState<Order[]>([]);

  const [loading, setLoading] =
    useState(true);

  /*
   * ------------------------------------------------
   * FETCH ORDERS FROM FASTAPI
   * ------------------------------------------------
   *
   * Website API:
   *
   * GET /orders/mine
   *
   * Backend uses:
   *
   * {"user_id": user["sub"]}
   *
   * Therefore only the logged-in user's orders
   * are returned.
   */

  const fetchOrders =
    useCallback(async () => {
      const token =
        localStorage.getItem(
          "token"
        );

      if (!token) {
        setOrders([]);
        return;
      }

      try {
        const apiUrl =
          import.meta.env
            .VITE_API_URL || "";

        const response =
          await fetch(
            `${apiUrl}/orders/mine`,
            {
              method: "GET",

              headers: {
                Authorization:
                  `Bearer ${token}`,

                "Content-Type":
                  "application/json",
              },
            }
          );

        if (
          response.status === 401
        ) {
          console.error(
            "Orders request unauthorized."
          );

          setOrders([]);
          return;
        }

        if (!response.ok) {
          const errorText =
            await response.text();

          console.error(
            "Orders API failed:",
            response.status,
            errorText
          );

          return;
        }

        const data: unknown =
          await response.json();

        if (
          !Array.isArray(data)
        ) {
          console.error(
            "Orders API did not return an array:",
            data
          );

          setOrders([]);
          return;
        }

        const normalizedOrders =
          data.map(
            (item) =>
              normalizeOrder(
                item as ApiOrder
              )
          );

        setOrders(
          normalizedOrders
        );

        /*
         * Cache only the currently logged-in
         * user's orders.
         */
        localStorage.setItem(
          "amma-orders",
          JSON.stringify(
            normalizedOrders
          )
        );

      } catch (error) {
        console.error(
          "Fetch orders error:",
          error
        );
      }
    }, []);

  /*
   * ------------------------------------------------
   * INITIALIZE AUTH
   * ------------------------------------------------
   */

  useEffect(() => {
    const initialize =
      async () => {
        try {
          /*
           * If a token already exists,
           * load this user's orders.
           */
          await fetchOrders();
        } finally {
          setLoading(false);
        }
      };

    initialize();
  }, [fetchOrders]);

  /*
   * ------------------------------------------------
   * SAVE ORDERS TO LOCAL CACHE
   * ------------------------------------------------
   */

  useEffect(() => {
    if (user) {
      localStorage.setItem(
        "amma-orders",
        JSON.stringify(orders)
      );
    }
  }, [orders, user]);

  /*
   * ------------------------------------------------
   * SIGNUP
   * ------------------------------------------------
   */

  const signup =
    useCallback(
      async (
        name: string,
        email: string,
        phone: string,
        password: string
      ): Promise<boolean> => {
        try {
          const apiUrl =
            import.meta.env
              .VITE_API_URL || "";

          const response =
            await fetch(
              `${apiUrl}/auth/signup`,
              {
                method: "POST",

                headers: {
                  "Content-Type":
                    "application/json",
                },

                body: JSON.stringify({
                  full_name: name,
                  email,
                  phone,
                  password,
                }),
              }
            );

          if (!response.ok) {
            console.error(
              "Signup failed:",
              response.status
            );

            return false;
          }

          const data =
            await response.json();

          const normalizedUser =
            normalizeUser(
              data.user ?? data
            );

          setUser(
            normalizedUser
          );

          localStorage.setItem(
            "amma-user",
            JSON.stringify(
              normalizedUser
            )
          );

          localStorage.setItem(
            "user",
            JSON.stringify(
              normalizedUser
            )
          );

          if (
            data.access_token
          ) {
            localStorage.setItem(
              "token",
              data.access_token
            );
          }

          /*
           * Get existing orders after login.
           */
          await fetchOrders();

          return true;

        } catch (error) {
          console.error(
            "Signup error:",
            error
          );

          return false;
        }
      },
      [fetchOrders]
    );

  /*
   * ------------------------------------------------
   * NORMAL EMAIL/PASSWORD LOGIN
   * ------------------------------------------------
   */

  const login =
    useCallback(
      async (
        email: string,
        password: string
      ): Promise<boolean> => {
        try {
          const apiUrl =
            import.meta.env
              .VITE_API_URL || "";

          const response =
            await fetch(
              `${apiUrl}/auth/login`,
              {
                method: "POST",

                headers: {
                  "Content-Type":
                    "application/json",
                },

                body: JSON.stringify({
                  email,
                  password,
                }),
              }
            );

          if (!response.ok) {
            console.error(
              "Login failed:",
              response.status
            );

            return false;
          }

          const data =
            await response.json();

          const normalizedUser =
            normalizeUser(
              data.user ?? data
            );

          /*
           * IMPORTANT:
           * Store backend user ID.
           */
          setUser(
            normalizedUser
          );

          localStorage.setItem(
            "amma-user",
            JSON.stringify(
              normalizedUser
            )
          );

          localStorage.setItem(
            "user",
            JSON.stringify(
              normalizedUser
            )
          );

          /*
           * Store JWT.
           */
          if (
            data.access_token
          ) {
            localStorage.setItem(
              "token",
              data.access_token
            );
          }

          /*
           * Fetch this user's MongoDB orders.
           */
          await fetchOrders();

          return true;

        } catch (error) {
          console.error(
            "Login error:",
            error
          );

          return false;
        }
      },
      [fetchOrders]
    );

  /*
   * ------------------------------------------------
   * GOOGLE LOGIN
   * ------------------------------------------------
   */

  const googleLogin =
    useCallback(
      async (
        userData: GoogleLoginData
      ) => {

        const normalizedUser: User =
          {
            id:
              userData.id,

            name:
              userData.full_name,

            email:
              userData.email,

            phone:
              userData.phone ?? "",

            isAdmin:
              userData.is_admin,
          };

        /*
         * Save Google user.
         */
        setUser(
          normalizedUser
        );

        localStorage.setItem(
          "amma-user",
          JSON.stringify(
            normalizedUser
          )
        );

        localStorage.setItem(
          "user",
          JSON.stringify(
            normalizedUser
          )
        );

        /*
         * VERY IMPORTANT:
         * This is the FastAPI JWT.
         */
        localStorage.setItem(
          "token",
          userData.access_token
        );

        /*
         * Now fetch orders belonging
         * to this Google account.
         */
        await fetchOrders();
      },
      [fetchOrders]
    );

  /*
   * ------------------------------------------------
   * LOGOUT
   * ------------------------------------------------
   */

  const logout =
    useCallback(
      async () => {
        try {
          if (user?.email) {
            const apiUrl =
              import.meta.env
                .VITE_API_URL || "";

            await fetch(
              `${apiUrl}/auth/logout`,
              {
                method: "POST",

                headers: {
                  "Content-Type":
                    "application/json",
                },

                body: JSON.stringify({
                  email:
                    user.email,

                  name:
                    user.name,
                }),
              }
            );
          }
        } catch (error) {
          console.error(
            "Logout error:",
            error
          );
        } finally {

          localStorage.removeItem(
            "amma-user"
          );

          localStorage.removeItem(
            "user"
          );

          localStorage.removeItem(
            "token"
          );

          localStorage.removeItem(
            "amma-orders"
          );

          setUser(null);
          setOrders([]);
        }
      },
      [user]
    );

  /*
   * ------------------------------------------------
   * LEGACY addOrder
   * ------------------------------------------------
   *
   * Checkout.tsx currently expects addOrder().
   *
   * The REAL order is already created by:
   *
   * POST /orders
   *
   * Therefore this function should NOT be used
   * as the source of truth.
   *
   * It only keeps Checkout.tsx compatible until
   * we remove addOrder from Checkout.
   */

  const addOrder =
    useCallback(
      (
        orderData: Omit<
          Order,
          "id" |
            "created_at" |
            "status"
        >
      ): Order => {

        const newOrder: Order =
          {
            ...orderData,

            id:
              "LOCAL-" +
              Date.now()
                .toString(36)
                .toUpperCase(),

            created_at:
              new Date()
                .toISOString(),

            status:
              "pending",
          };

        /*
         * Do NOT put this local order
         * into the main orders state.
         *
         * FastAPI/MongoDB is the source
         * of truth.
         */
        return newOrder;
      },
      []
    );

  const isAdmin =
    Boolean(
      user?.isAdmin
    );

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
  const context =
    useContext(
      AuthContext
    );

  if (!context) {
    throw new Error(
      "useAuth must be used within AuthProvider"
    );
  }

  return context;
}


