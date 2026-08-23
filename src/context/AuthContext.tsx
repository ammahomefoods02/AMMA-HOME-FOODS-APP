import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

/* =========================
   USER TYPES
========================= */

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  isAdmin: boolean;
}

/* =========================
   ORDER TYPES
========================= */

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "shipped"
  | "delivered";

export type PaymentMethod = "cod" | "razorpay";

export interface OrderItem {
  name: string;
  weight?: string;
  price: number;
  quantity: number;
  image?: string;
}

export interface ShippingDetails {
  name?: string;
  phone?: string;
  address?: string;
  city?: string;
  pincode?: string;
}

export interface Order {
  id: string;
  order_number: string;
  items: OrderItem[];
  total_amount: number;
  status: OrderStatus;
  created_at: string;
  shipping: ShippingDetails;
  payment_method: PaymentMethod;
  payment_status: string;
}

/* =========================
   BACKEND ORDER TYPE
========================= */

interface BackendOrder {
  _id: string;
  order_number: string;
  items?: OrderItem[];
  total_amount?: number;
  status?: OrderStatus;
  created_at: string;
  shipping?: ShippingDetails;
  payment_method?: PaymentMethod;
  payment_status?: string;
}

/* =========================
   GOOGLE LOGIN TYPE
========================= */

interface GoogleLoginData {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  is_admin: boolean;
  access_token: string;
}

/* =========================
   AUTH CONTEXT TYPE
========================= */

interface AuthContextType {
  user: User | null;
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

  isAdmin: boolean;
}

/* =========================
   CONTEXT
========================= */

const AuthContext = createContext<AuthContextType | undefined>(
  undefined
);

/* =========================
   NORMALIZE USER
========================= */

function normalizeUser(
  data: Record<string, unknown>
): User {
  return {
    id: String(data.id ?? ""),
    name: String(
      data.full_name ??
        data.name ??
        ""
    ),
    email: String(data.email ?? ""),
    phone: String(data.phone ?? ""),
    isAdmin: Boolean(
      data.is_admin ??
        data.isAdmin ??
        false
    ),
  };
}

/* =========================
   AUTH PROVIDER
========================= */

export const AuthProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  /* =========================
     USER STATE
  ========================= */

  const [user, setUser] =
    useState<User | null>(() => {
      try {
        const saved =
          localStorage.getItem("amma-user");

        if (
          saved &&
          saved !== "null"
        ) {
          return JSON.parse(saved) as User;
        }

        return null;
      } catch (error) {
        console.error(
          "Failed to load user:",
          error
        );

        return null;
      }
    });

  /* =========================
     ORDERS STATE
  ========================= */

  const [orders, setOrders] =
    useState<Order[]>(() => {
      try {
        const saved =
          localStorage.getItem(
            "amma-orders"
          );

        if (saved) {
          return JSON.parse(
            saved
          ) as Order[];
        }

        return [];
      } catch (error) {
        console.error(
          "Failed to load orders:",
          error
        );

        return [];
      }
    });

  /* =========================
     SAVE USER
  ========================= */

  useEffect(() => {
    if (user) {
      localStorage.setItem(
        "amma-user",
        JSON.stringify(user)
      );
    } else {
      localStorage.removeItem(
        "amma-user"
      );
    }
  }, [user]);

  /* =========================
     SAVE ORDERS
  ========================= */

  useEffect(() => {
    localStorage.setItem(
      "amma-orders",
      JSON.stringify(orders)
    );
  }, [orders]);

  /* =========================
     FETCH USER ORDERS
  ========================= */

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
          import.meta.env.VITE_API_URL;

        const response =
          await fetch(
            `${apiUrl}/orders`,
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

        if (!response.ok) {
          console.error(
            "Failed to fetch orders:",
            response.status
          );

          return;
        }

        const data: unknown =
          await response.json();

        if (!Array.isArray(data)) {
          console.error(
            "Invalid orders response:",
            data
          );

          return;
        }

        const normalizedOrders: Order[] =
          data.map((item: unknown) => {
            const order =
              item as BackendOrder;

            return {
              id: String(
                order._id
              ),

              order_number:
                String(
                  order.order_number
                ),

              items:
                Array.isArray(
                  order.items
                )
                  ? order.items
                  : [],

              total_amount:
                Number(
                  order.total_amount ??
                    0
                ),

              status:
                order.status ??
                "pending",

              created_at:
                String(
                  order.created_at
                ),

              shipping:
                order.shipping ??
                {},

              payment_method:
                order.payment_method ??
                "cod",

              payment_status:
                String(
                  order.payment_status ??
                    "pending"
                ),
            };
          });

        setOrders(
          normalizedOrders
        );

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

  /* =========================
     FETCH ORDERS WHEN USER
     IS LOGGED IN
  ========================= */

  useEffect(() => {
    if (user) {
      fetchOrders();
    } else {
      setOrders([]);
    }
  }, [
    user,
    fetchOrders,
  ]);

  /* =========================
     SIGNUP
  ========================= */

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
              .VITE_API_URL;

          const response =
            await fetch(
              `${apiUrl}/auth/signup`,
              {
                method: "POST",
                headers: {
                  "Content-Type":
                    "application/json",
                },
                body: JSON.stringify(
                  {
                    full_name: name,
                    email,
                    phone,
                    password,
                  }
                ),
              }
            );

          if (!response.ok) {
            return false;
          }

          const data: {
            user: Record<
              string,
              unknown
            >;
            access_token: string;
          } =
            await response.json();

          setUser(
            normalizeUser(
              data.user
            )
          );

          localStorage.setItem(
            "token",
            data.access_token
          );

          return true;
        } catch (error) {
          console.error(
            "Signup error:",
            error
          );

          return false;
        }
      },
      []
    );

  /* =========================
     LOGIN
  ========================= */

  const login =
    useCallback(
      async (
        email: string,
        password: string
      ): Promise<boolean> => {
        try {
          const apiUrl =
            import.meta.env
              .VITE_API_URL;

          const response =
            await fetch(
              `${apiUrl}/auth/login`,
              {
                method: "POST",
                headers: {
                  "Content-Type":
                    "application/json",
                },
                body: JSON.stringify(
                  {
                    email,
                    password,
                  }
                ),
              }
            );

          if (!response.ok) {
            return false;
          }

          const data: {
            user: Record<
              string,
              unknown
            >;
            access_token: string;
          } =
            await response.json();

          setUser(
            normalizeUser(
              data.user
            )
          );

          localStorage.setItem(
            "token",
            data.access_token
          );

          return true;
        } catch (error) {
          console.error(
            "Login error:",
            error
          );

          return false;
        }
      },
      []
    );

  /* =========================
     GOOGLE LOGIN
  ========================= */

  const googleLogin =
    useCallback(
      (
        userData: GoogleLoginData
      ) => {
        const newUser: User = {
          id: userData.id,
          name: userData.full_name,
          email: userData.email,
          phone:
            userData.phone ?? "",
          isAdmin:
            userData.is_admin,
        };

        setUser(newUser);

        localStorage.setItem(
          "token",
          userData.access_token
        );
      },
      []
    );

  /* =========================
     LOGOUT
  ========================= */

  const logout =
    useCallback(
      async () => {
        try {
          if (user?.email) {
            const apiUrl =
              import.meta.env
                .VITE_API_URL;

            await fetch(
              `${apiUrl}/auth/logout`,
              {
                method: "POST",
                headers: {
                  "Content-Type":
                    "application/json",
                },
                body: JSON.stringify(
                  {
                    email:
                      user.email,
                    name:
                      user.name,
                  }
                ),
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

  /* =========================
     PROVIDER
  ========================= */

  return (
    <AuthContext.Provider
      value={{
        user,
        orders,
        login,
        signup,
        googleLogin,
        logout,
        isAdmin:
          user?.isAdmin ?? false,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

/* =========================
   USE AUTH
========================= */

export const useAuth =
  () => {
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
  };