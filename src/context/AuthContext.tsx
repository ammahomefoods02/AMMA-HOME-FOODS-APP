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

export interface Order {
  id: string;
  items: Array<{
    name: string;
    weight: string;
    price: number;
    quantity: number;
    image: string;
  }>;
  total: number;
  status: "placed" | "confirmed" | "preparing" | "shipped" | "delivered";
  date: string;
  address: string;
  paymentMethod: "cod" | "razorpay";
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
  orders: Order[];
  login: (email: string, password: string) => Promise<boolean>;
  signup: (
    name: string,
    email: string,
    phone: string,
    password: string
  ) => Promise<boolean>;
  googleLogin: (userData: GoogleLoginData) => void;
  logout: () => Promise<void>;
  addOrder: (order: Omit<Order, "id" | "date" | "status">) => Order;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function normalizeUser(data: Record<string, unknown>): User {
 return {
  id: String(data.id || ""),
  name: String(data.full_name || data.name || ""),
  email: String(data.email || ""),
  phone: String(data.phone || ""),
  isAdmin: Boolean(data.is_admin || data.isAdmin),
};
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const saved = localStorage.getItem("amma-user");
      return saved && saved !== "null" ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [orders, setOrders] = useState<Order[]>(() => {
    try {
      const saved = localStorage.getItem("amma-orders");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

 useEffect(() => {
  if (user) {
    localStorage.setItem("amma-user", JSON.stringify(user));
  }
}, [user]);

  useEffect(() => {
    localStorage.setItem("amma-orders", JSON.stringify(orders));
  }, [orders]);

  const signup = useCallback(
    async (name: string, email: string, phone: string, password: string) => {
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL}/auth/signup`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            full_name: name,
            email,
            phone,
            password,
          }),
        });

        if (!res.ok) return false;

        const data = await res.json();

        setUser(normalizeUser(data.user));
        localStorage.setItem("token", data.access_token);

        return true;
      } catch (err) {
        console.error(err);
        return false;
      }
    },
    []
  );

  const login = useCallback(async (email: string, password: string) => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) return false;

      const data = await res.json();

      setUser(normalizeUser(data.user));
      localStorage.setItem("token", data.access_token);

      return true;
    } catch (err) {
      console.error(err);
      return false;
    }
  }, []);

  const googleLogin = useCallback((userData: GoogleLoginData) => {
    setUser({
  id: userData.id,
  name: userData.full_name,
  email: userData.email,
  phone: userData.phone || "",
  isAdmin: userData.is_admin,
});
    localStorage.setItem("token", userData.access_token);
  }, []);

  const logout = useCallback(async () => {
    try {
      if (user?.email) {
        await fetch(`${import.meta.env.VITE_API_URL}/auth/logout`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: user.email,
            name: user.name,
          }),
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      localStorage.removeItem("amma-user");
      localStorage.removeItem("token");
      setUser(null);
    }
  }, [user]);

  const addOrder = useCallback(
    (orderData: Omit<Order, "id" | "date" | "status">) => {
      const order: Order = {
        ...orderData,
        id: "ORD" + Date.now().toString(36).toUpperCase(),
        date: new Date().toISOString(),
        status: "placed",
      };

      setOrders((prev) => [order, ...prev]);
      return order;
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        orders,
        login,
        signup,
        googleLogin,
        logout,
        addOrder,
        isAdmin: user?.isAdmin || false,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);

  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return ctx;
};