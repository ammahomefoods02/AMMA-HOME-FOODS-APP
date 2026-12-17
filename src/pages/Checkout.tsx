import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Home,
  LocateFixed,
  LockKeyhole,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck,
  WalletCards,
} from "lucide-react";

import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { apiJson } from "@/lib/api";

type SavedAddress = {
  _id?: string;
  user_id?: string;
  name?: string;
  phone?: string;
  address?: string;
  house?: string;
  street?: string;
  label?: string;
  city?: string;
  state?: string;
  pincode?: string;
  landmark?: string;
  lat?: number | null;
  lng?: number | null;
  is_default?: boolean;
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;

  handler: (response: RazorpayResponse) => Promise<void>;

  prefill: {
    name: string;
    contact: string;
  };

  theme: {
    color: string;
  };

  modal?: {
    ondismiss?: () => void | Promise<void>;
  };

  config?: {
    display?: {
      blocks?: Record<
        string,
        {
          name: string;
          instruments: Array<{
            method: string;
            [key: string]: unknown;
          }>;
        }
      >;

      sequence?: string[];

      preferences?: {
        show_default_blocks?: boolean;
      };
    };
  };
}

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayNativePlugin {
  open(options: Omit<RazorpayOptions, "handler">): Promise<RazorpayResponse>;
  playSuccessSound(): Promise<void>;
}

const RazorpayNative = registerPlugin<RazorpayNativePlugin>("RazorpayNative");
const PENDING_RAZORPAY_RECOVERY_KEY = "ahf_pending_razorpay_order";
type OrderSuccessSnapshot = {
  address: string;
  paymentMethod: "cod" | "razorpay";
  items: Array<{ name: string; weight: string; price: number; quantity: number }>;
};

interface CreateOrderResponse {
  id?: string | number;
  order_id?: string | number;
  order_number?: string;
  razorpay_order_id?: string;
  key_id?: string;
  razorpay_key_id?: string;
  amount?: number | string;
  currency?: string;
}

interface VerifyPaymentResponse {
  verified?: boolean;
}

interface ReconcilePaymentResponse {
  verified?: boolean;
  paid?: boolean;
  status?: string;
  message?: string;
}

interface RazorpayInstance {
  open: () => void;
}

export default function Checkout() {
  const navigate = useNavigate();

  const { items, totalPrice, clearCart } = useCart();
  const { user, fetchOrders } = useAuth();

  const [step, setStep] = useState<
    "address" | "payment" | "success"
  >("address");

  const [paymentMethod, setPaymentMethod] = useState<
    "cod" | "razorpay"
  >("cod");

  const [orderResult, setOrderResult] = useState<{
    id: string;
    customerName: string;
    phone: string;
    address: string;
    paymentMethod: "cod" | "razorpay";
    totalAmount: number;
    items: Array<{
      name: string;
      weight: string;
      price: number;
      quantity: number;
    }>;
  } | null>(null);

  const [deliveryLat, setDeliveryLat] =
    useState<number | null>(null);

  const [deliveryLng, setDeliveryLng] =
    useState<number | null>(null);

  const [locationStatus, setLocationStatus] =
    useState("");

  const [placingOrder, setPlacingOrder] =
    useState(false);

  const [house, setHouse] = useState("");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [pincode, setPincode] = useState("");
  const [landmark, setLandmark] = useState("");

  const [savedAddresses, setSavedAddresses] =
    useState<SavedAddress[]>([]);

  const [selectedAddressIndex, setSelectedAddressIndex] =
    useState<number | null>(null);

  const [deliveryCharge, setDeliveryCharge] = useState(0);
  const [deliverySettingsLoaded, setDeliverySettingsLoaded] = useState(false);
  const [deliverySettingsError, setDeliverySettingsError] = useState(false);

  useEffect(() => {
    let active = true;

    const loadDeliverySettings = async () => {
      try {
        const data = await apiJson<{ enabled?: boolean; charge?: number }>("/delivery-settings");
        if (active) {
          const enabled = data.enabled === true;
          const charge = Number(data.charge || 0);
          setDeliveryCharge(enabled && Number.isFinite(charge) ? Math.max(0, Math.round(charge * 100) / 100) : 0);
          setDeliverySettingsError(false);
        }
      } catch (error) {
        console.error("Delivery settings error:", error);
        if (active) {
          setDeliverySettingsError(true);
        }
      } finally {
        if (active) {
          setDeliverySettingsLoaded(true);
        }
      }
    };

    void loadDeliverySettings();
    return () => {
      active = false;
    };
  }, []);

  const grandTotal = totalPrice + deliveryCharge;
  /*
   * Unlock Web Audio during the Place Order tap. Android WebView may block
   * audio that is first created after an asynchronous network/payment flow.
   */
  const successAudioContextRef = useRef<AudioContext | null>(null);
  const successSoundPlayedRef = useRef(false);
  // Keep app-resume recovery from competing with an active Razorpay checkout.
  const razorpayFlowActiveRef = useRef(false);

  const primeSuccessAudio = () => {
    try {
      const AudioContextConstructor = window.AudioContext;
      if (!AudioContextConstructor) return;

      if (!successAudioContextRef.current) {
        successAudioContextRef.current = new AudioContextConstructor();
      }

      if (successAudioContextRef.current.state === "suspended") {
        void successAudioContextRef.current.resume().catch((error) => {
          console.warn("Unable to unlock order confirmation sound:", error);
        });
      }
    } catch (error) {
      console.warn("Order confirmation audio is unavailable:", error);
    }
  };

  const playSuccessSound = () => {
    if (successSoundPlayedRef.current) return;
    successSoundPlayedRef.current = true;

    if (Capacitor.isNativePlatform()) {
      void RazorpayNative.playSuccessSound().catch((error) => {
        console.warn("Native order confirmation sound failed; trying Web Audio:", error);
        successSoundPlayedRef.current = false;
        playWebSuccessSound();
      });
      return;
    }

    playWebSuccessSound();
  };

  const playWebSuccessSound = () => {
    const context = successAudioContextRef.current;
    if (!context) return;

    const playChime = () => {
      const notes = [659.25, 783.99, 987.77];
      const startAt = context.currentTime + 0.03;

      notes.forEach((frequency, index) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const noteStart = startAt + index * 0.16;

        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, noteStart);
        gain.gain.setValueAtTime(0.0001, noteStart);
        gain.gain.exponentialRampToValueAtTime(0.16, noteStart + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.28);

        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(noteStart);
        oscillator.stop(noteStart + 0.3);
      });
    };

    if (context.state === "running") {
      playChime();
    } else {
      void context.resume().then(playChime).catch((error) => {
        console.warn("Unable to play order confirmation sound:", error);
      });
    }
  };

  /*
   * Load saved addresses
   */
  useEffect(() => {
    let active = true;

    const fetchSavedAddresses = async () => {
      if (!user?.id) {
        setSavedAddresses([]);
        setSelectedAddressIndex(null);
        return;
      }

      try {
        const data = await apiJson<unknown>("/addresses");
        if (!active) return;

        const addresses = Array.isArray(data) ? data as SavedAddress[] : [];
        setSavedAddresses(addresses);

        // Select the saved default address, or the newest address if no
        // default exists. Legacy website addresses store their full text in
        // "address", while newer app entries may also have house/street.
        if (addresses.length > 0) {
          const defaultIndex = addresses.findIndex((address) => address.is_default);
          const index = defaultIndex >= 0 ? defaultIndex : 0;
          const address = addresses[index];
          setSelectedAddressIndex(index);
          setHouse(address.house || address.address || "");
          setStreet(address.street || "");
          setCity(address.city || "");
          setPincode(address.pincode || "");
          setLandmark(address.landmark || "");
          setDeliveryLat(address.lat ?? null);
          setDeliveryLng(address.lng ?? null);
        } else {
          setSelectedAddressIndex(null);
        }
      } catch (error) {
        if (active) {
          console.error("Fetch saved addresses error:", error);
        }
      }
    };

    void fetchSavedAddresses();
    return () => {
      active = false;
    };
  }, [user?.id]);

  /*
   * Recover saved Razorpay payments before any render guard can return.
   * The app can be reopened on Checkout after Android has been restarted.
   */
  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    let recovering = false;
    let appStateListener: { remove: () => Promise<void> } | undefined;

    const recoverPendingPayment = async () => {
      if (recovering || !active || step === "success" || razorpayFlowActiveRef.current) return;
      let pending: {
        orderId?: string;
        order?: CreateOrderResponse;
        snapshot?: OrderSuccessSnapshot;
      } | null = null;
      try {
        const raw = localStorage.getItem(PENDING_RAZORPAY_RECOVERY_KEY);
        if (!raw) return;
        pending = JSON.parse(raw);
      } catch (error) {
        console.warn("Unable to read saved Razorpay recovery state:", error);
        return;
      }
      if (!pending?.orderId || !pending.order) return;

      recovering = true;
      setPlacingOrder(true);
      try {
        const retryDelays = [500, 1000, 1500, 2500, 4000, 6000, 8000];
        let paid = false;
        for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
          try {
            const result = await apiJson<ReconcilePaymentResponse>(
              `/orders/${encodeURIComponent(pending.orderId)}/reconcile-payment`,
              { method: "POST" },
            );
            if (result.verified && result.paid) {
              paid = true;
              break;
            }
          } catch (error) {
            console.warn("Saved Razorpay payment recovery attempt failed:", error);
          }
          if (attempt < retryDelays.length) {
            await new Promise((resolve) => window.setTimeout(resolve, retryDelays[attempt]));
          }
        }

        if (active && paid && pending.order) {
          const snapshot = pending.snapshot;
          localStorage.removeItem(PENDING_RAZORPAY_RECOVERY_KEY);
          setOrderResult({
            id: String(pending.order.order_number || pending.order.order_id || pending.order.id || "ORDER"),
            customerName: user.name,
            phone: user.phone || "",
            address: snapshot?.address || "",
            paymentMethod: "razorpay",
            totalAmount: Number(pending.order.amount) / 100,
            items: snapshot?.items || items.map((item) => ({
              name: item.product.name,
              weight: item.variant.weight,
              price: item.variant.price,
              quantity: item.quantity,
            })),
          });
          setStep("success");
          window.scrollTo(0, 0);
          clearCart();
          void fetchOrders().catch((error) => {
            console.error("Refresh order history after payment recovery:", error);
          });
          playSuccessSound();
        }
      } finally {
        recovering = false;
        if (active) setPlacingOrder(false);
      }
    };

    void recoverPendingPayment();
    if (Capacitor.isNativePlatform()) {
      void CapacitorApp.addListener("appStateChange", ({ isActive }) => {
        if (isActive) void recoverPendingPayment();
      }).then((listener) => {
        appStateListener = listener;
        if (!active) void listener.remove();
      });
    }
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") void recoverPendingPayment();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      void appStateListener?.remove();
    };
  // This listener is scoped to the active customer and checkout step.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, step]);

  /*
   * Login protection
   */
  if (!user) {
    return (
      <div className="premium-page min-h-screen bg-background flex flex-col items-center justify-center px-6">
        <h2 className="text-xl font-bold text-foreground">
          Please login first
        </h2>

        <p className="text-sm text-muted-foreground mt-2 text-center">
          You need to be logged in to checkout.
        </p>

        <button
          type="button"
          onClick={() => navigate("/login")}
          className="mt-4 gradient-golden text-accent-foreground font-bold px-8 py-3 rounded-xl"
        >
          Login
        </button>
      </div>
    );
  }

  /*
   * Empty cart protection
   */
  if (items.length === 0 && step !== "success") {
    navigate("/cart", { replace: true });
    return null;
  }

  /*
   * Full address used by backend
   */
  const fullAddress = [
    house.trim(),
    street.trim(),
    landmark.trim(),
    `${city.trim()} - ${pincode.trim()}`,
  ].filter(Boolean).join(", ");

  /*
   * Save address to MongoDB
   */
  const saveAddressToMongoDB = async (): Promise<string | null> => {
    if (!user?.id) {
      return null;
    }

    const normalizedHouse = house.trim();
    const normalizedStreet = street.trim();
    const normalizedCity = city.trim();
    const normalizedPincode = pincode.trim();
    const addressText = [normalizedHouse, normalizedStreet, landmark.trim()]
      .filter(Boolean)
      .join(", ");

    const existing = savedAddresses.find((address) => {
      const sameLocation =
        (address.city || "").trim().toLowerCase() === normalizedCity.toLowerCase() &&
        (address.pincode || "").trim() === normalizedPincode;
      const sameParts =
        (address.house || "").trim() === normalizedHouse &&
        (address.street || "").trim() === normalizedStreet;
      const sameWebsiteAddress =
        (address.address || "").trim().toLowerCase() === addressText.toLowerCase();
      return sameLocation && (sameParts || sameWebsiteAddress);
    });

    if (existing?._id) {
      return existing._id;
    }

    try {
      const saved = await apiJson<SavedAddress>("/addresses", {
        method: "POST",
        body: JSON.stringify({
          label: "Home",
          name: user.name,
          phone: user.phone,
          address: addressText,
          house: normalizedHouse,
          street: normalizedStreet,
          city: normalizedCity,
          state: "Telangana",
          pincode: normalizedPincode,
          landmark: landmark.trim(),
          lat: deliveryLat,
          lng: deliveryLng,
        }),
      });

      if (saved?._id) {
        setSavedAddresses((previous) => [saved, ...previous]);
        setSelectedAddressIndex(0);
        return String(saved._id);
      }
      return null;
    } catch (error) {
      console.error("Save address error:", error);
      return null;
    }
  };

  /*
   * Use browser's current location
   */
  const useCheckoutLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus(
        "Location is not supported by this browser."
      );
      return;
    }

    setLocationStatus(
      "Getting your current location..."
    );

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude =
          position.coords.latitude;

        const longitude =
          position.coords.longitude;

        setDeliveryLat(latitude);
        setDeliveryLng(longitude);

        setLocationStatus(
          "Live location added successfully."
        );
      },
      (error) => {
        console.error(
          "Location error:",
          error
        );

        setLocationStatus(
          "Location permission denied. Please allow location access."
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  };

  /*
   * Remove a saved address from the authenticated account.
   */
  const deleteSavedAddress = async (indexToDelete: number) => {
    const address = savedAddresses[indexToDelete];
    if (address?._id) {
      try {
        await apiJson(`/addresses/${address._id}`, { method: "DELETE" });
      } catch (error) {
        alert(error instanceof Error ? error.message : "Unable to delete saved address.");
        return;
      }
    }

    setSavedAddresses((previous) => previous.filter((_, index) => index !== indexToDelete));
    if (selectedAddressIndex === indexToDelete) {
      setSelectedAddressIndex(null);
      setHouse("");
      setStreet("");
      setCity("");
      setPincode("");
      setLandmark("");
      setDeliveryLat(null);
      setDeliveryLng(null);
    } else if (selectedAddressIndex !== null && selectedAddressIndex > indexToDelete) {
      setSelectedAddressIndex(selectedAddressIndex - 1);
    }
  };

  /*
   * Commit the confirmed order to the UI before clearing the cart or
   * refreshing order history. This prevents the empty-cart guard from
   * navigating away during either COD or verified Razorpay checkout.
   */
  const completeOrderSuccess = (data: CreateOrderResponse, snapshot?: OrderSuccessSnapshot) => {
    localStorage.removeItem(PENDING_RAZORPAY_RECOVERY_KEY);
    setOrderResult({
      id: String(
        data.order_number ||
        data.order_id ||
        data.id ||
        "ORDER"
      ),
      customerName: user.name,
      phone: user.phone || "",
      address: snapshot?.address ?? fullAddress,
      paymentMethod: snapshot?.paymentMethod ?? paymentMethod,
      totalAmount: Number(data.amount) / 100,
      items: snapshot?.items ?? items.map((item) => ({
        name: item.product.name,
        weight: item.variant.weight,
        price: item.variant.price,
        quantity: item.quantity,
      })),
    });

    setStep("success");
    window.scrollTo(0, 0);

    // These are follow-up tasks; neither may delay the success screen.
    clearCart();
    void fetchOrders().catch((error) => {
      console.error("Refresh order history after checkout:", error);
    });
    playSuccessSound();
  };

  /*
   * Recover payments where the Android UPI app completes but the native
   * Razorpay callback is delayed, incomplete, or reports a callback error.
   * The backend independently checks captured payments with Razorpay.
   */
  const reconcilePaymentOnce = async (orderId: string): Promise<boolean> => {
    try {
      const result = await apiJson<ReconcilePaymentResponse>(
        `/orders/${encodeURIComponent(orderId)}/reconcile-payment`,
        { method: "POST" },
      );
      return Boolean(result.verified && result.paid);
    } catch (error) {
      console.warn("Razorpay payment status check after dismissal failed:", error);
      return false;
    }
  };

  const reconcilePayment = async (orderId: string): Promise<boolean> => {
    const retryDelays = [500, 1000, 1500, 2500, 4000, 6000, 8000];
    for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
      try {
        const result = await apiJson<ReconcilePaymentResponse>(
          `/orders/${encodeURIComponent(orderId)}/reconcile-payment`,
          { method: "POST" },
        );
        if (result.verified && result.paid) return true;
      } catch (error) {
        console.warn("Razorpay payment reconciliation attempt failed:", error);
      }

      if (attempt < retryDelays.length) {
        await new Promise((resolve) => window.setTimeout(resolve, retryDelays[attempt]));
      }
    }
    return false;
  };



  /*
   * Place order
   */
  const handlePlaceOrder = async () => {
    if (placingOrder) {
      return;
    }

    if (!deliverySettingsLoaded || deliverySettingsError) {
      alert("Delivery charges could not be loaded. Please refresh checkout and try again.");
      return;
    }

    if (
      !(house.trim() || street.trim()) ||
      !city.trim() ||
      pincode.length !== 6
    ) {
      alert(
        "Please enter a complete delivery address."
      );

      setStep("address");
      return;
    }

    setPlacingOrder(true);
    // Must run synchronously from the user's tap to unlock Android WebView audio.
    primeSuccessAudio();

    try {
      /*
       * Save/resolve an address owned by the authenticated Website API session.
       */
      const addressId = await saveAddressToMongoDB();
      if (!addressId) {
        alert("Your delivery address could not be saved. Please try again.");
        return;
      }

      const data = await apiJson<CreateOrderResponse>("/orders", {
        method: "POST",
        body: JSON.stringify({
          address_id: addressId,
          items: items.map((item) => ({
            product_id: item.product.id,
            weight: item.variant.weight,
            price: item.variant.price,
            quantity: item.quantity,
          })),
          payment_method: paymentMethod,
          notes: deliveryLat !== null && deliveryLng !== null
            ? `Live location: ${deliveryLat}, ${deliveryLng}`
            : "",
        }),
      });

      /*
       * Save the order before handing control to Razorpay/UPI. This survives
       * Android backgrounding and process restarts.
       */
      if (paymentMethod === "razorpay") {
        const snapshot: OrderSuccessSnapshot = {
          address: fullAddress,
          paymentMethod: "razorpay",
          items: items.map((item) => ({
            name: item.product.name,
            weight: item.variant.weight,
            price: item.variant.price,
            quantity: item.quantity,
          })),
        };
        localStorage.setItem(PENDING_RAZORPAY_RECOVERY_KEY, JSON.stringify({
          orderId: String(data.id || ""),
          order: data,
          snapshot,
          savedAt: new Date().toISOString(),
        }));
      }

      /*
       * Razorpay
       */
      if (
        paymentMethod ===
        "razorpay"
      ) {
        const razorpayConfig: NonNullable<RazorpayOptions["config"]> = {
          display: {
            blocks: {
              payment_methods: {
                name: "Pay Using",
                instruments: [
                  { method: "upi" },
                  { method: "card" },
                  { method: "netbanking" },
                  { method: "wallet" },
                ],
              },
            },
            sequence: ["block.payment_methods"],
            preferences: {
              show_default_blocks: true,
            },
          },
        };

        if (Capacitor.isNativePlatform()) {
          const nativeOptions: Omit<RazorpayOptions, "handler"> = {
            key: data.key_id || data.razorpay_key_id || "",
            amount: Number(data.amount),
            currency: data.currency || "INR",
            name: "Amma Home Foods",
            description: "Order Payment",
            order_id: data.razorpay_order_id || "",
            prefill: {
              name: user.name,
              contact: user.phone,
            },
            theme: { color: "#f97316" },
            config: razorpayConfig,
          };

          if (!nativeOptions.key || !nativeOptions.order_id || !data.id || !Number.isFinite(nativeOptions.amount) || nativeOptions.amount <= 0) {
            throw new Error("The server returned incomplete Razorpay order details.");
          }

          razorpayFlowActiveRef.current = true;
          try {
            const paymentResponse = await RazorpayNative.open(nativeOptions);
            const verifyData = await apiJson<VerifyPaymentResponse>(
              `/orders/${encodeURIComponent(String(data.id))}/verify-payment`,
              {
                method: "POST",
                body: JSON.stringify({
                  razorpay_order_id: paymentResponse.razorpay_order_id,
                  razorpay_payment_id: paymentResponse.razorpay_payment_id,
                  razorpay_signature: paymentResponse.razorpay_signature,
                }),
              },
            );

            if (!verifyData.verified) {
              throw new Error("Payment verification failed. Please contact support.");
            }

            completeOrderSuccess(data);
          } catch (error) {
            /*
             * A UPI app can report success even when the SDK return callback
             * is incomplete. Never trust the client callback alone: ask our
             * backend to inspect Razorpay's captured-payment records.
             */
            const code = String((error as { code?: unknown })?.code || "");
            if (code === "PAYMENT_CANCELLED") {
              // Do not run the long retry loop for an explicit customer cancellation.
              // Check once for a captured payment before clearing local recovery state.
              const paidAfterExit = await reconcilePaymentOnce(String(data.id));
              if (paidAfterExit) {
                completeOrderSuccess(data);
              } else {
                localStorage.removeItem(PENDING_RAZORPAY_RECOVERY_KEY);
                alert("Payment cancelled. No online payment was confirmed. You can now choose Cash on Delivery or try Pay Online again.");
              }
            } else {
              const recovered = await reconcilePayment(String(data.id));
              if (recovered) {
                completeOrderSuccess(data);
              } else {
                alert("We could not confirm the payment yet. Your order is saved as pending. Please check My Orders or contact Amma Home Foods before trying to pay again.");
              }
            }
          } finally {
            razorpayFlowActiveRef.current = false;
            setPlacingOrder(false);
          }
          return;
        }

        if (!window.Razorpay) {
          alert(
            "Razorpay failed to load. Please check your internet connection and try again."
          );

          return;
        }

        if (
          !data.razorpay_order_id
        ) {
          console.error(
            "Missing Razorpay order ID:",
            data
          );

          alert(
            "Razorpay order was not created correctly."
          );

          return;
        }

        const razorpayOptions: RazorpayOptions =
          {
            key:
              data.key_id ||
              data.razorpay_key_id ||
              "",

            amount:
              Number(data.amount),

            currency:
              data.currency ||
              "INR",

            name:
              "Amma Home Foods",

            description:
              "Order Payment",

            order_id:
              data.razorpay_order_id,
            config: razorpayConfig,
            handler:
              async (
                razorpayResponse
              ) => {
                try {
                  const verifyData = await apiJson<VerifyPaymentResponse>(
                    `/orders/${encodeURIComponent(String(data.id))}/verify-payment`,
                    {
                      method: "POST",
                      body: JSON.stringify({
                        razorpay_order_id: razorpayResponse.razorpay_order_id,
                        razorpay_payment_id: razorpayResponse.razorpay_payment_id,
                        razorpay_signature: razorpayResponse.razorpay_signature,
                      }),
                    },
                  );

                  // apiJson throws for non-2xx responses; check the server result.
                  if (!verifyData.verified) {
                    throw new Error("Signature verification did not confirm payment; checking Razorpay payment status.");
                  }

                  completeOrderSuccess(data);
                } catch (error) {
                  console.error("Payment verification error:", error);
                  const recovered = await reconcilePayment(String(data.id));
                  if (recovered) {
                    completeOrderSuccess(data);
                  } else {
                    alert("We could not confirm the payment yet. Your order remains pending. Please check My Orders or contact Amma Home Foods before trying to pay again.");
                  }
                } finally {
                  razorpayFlowActiveRef.current = false;
                  setPlacingOrder(false);
                }
              },

            prefill: {
              name:
                user.name,

              contact:
                user.phone,
            },

            theme: {
              color:
                "#f97316",
            },
          };

        if (
          !razorpayOptions.key
        ) {
          console.error(
            "Missing Razorpay key:",
            data
          );

          alert(
            "Razorpay key is missing from the server response."
          );

          return;
        }

        razorpayOptions.modal = {
          ondismiss: async () => {
            try {
              const paidAfterExit = await reconcilePaymentOnce(String(data.id));
              if (paidAfterExit) {
                completeOrderSuccess(data);
              } else {
                localStorage.removeItem(PENDING_RAZORPAY_RECOVERY_KEY);
                alert("Payment cancelled. No online payment was confirmed. You can now choose Cash on Delivery or try Pay Online again.");
              }
            } finally {
              razorpayFlowActiveRef.current = false;
              setPlacingOrder(false);
            }
          },
        };

        const razor = new window.Razorpay(razorpayOptions);
        razorpayFlowActiveRef.current = true;
        razor.open();

        return;
      }

      /*
       * COD order
       *
       * Backend has already created the real order.
       * Do NOT create another local order here.
       */
      completeOrderSuccess(data);
    } catch (error) {
      console.error(
        "Order placement error:",
        error
      );

      alert(
        error instanceof Error
          ? error.message
          : "Order placement failed."
      );
    } finally {
      /*
       * Razorpay payment keeps this state
       * until verification finishes.
       */
      if (paymentMethod === "cod" || !razorpayFlowActiveRef.current) {
        setPlacingOrder(false);
      }
    }
  };

  /*
   * Success screen
   */
  if (step === "success") {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#f8f7f1] px-6 text-center">
        <div className="pointer-events-none absolute -left-24 top-20 h-80 w-80 rounded-full bg-[#dcebdd]/70 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 bottom-20 h-80 w-80 rounded-full bg-[#f0dfb8]/55 blur-3xl" />

        <motion.div
          initial={{ opacity: 0, scale: 0.82, y: 22 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 180, damping: 18 }}
          className="relative z-10 w-full max-w-sm rounded-[2.2rem] border border-white bg-white/78 p-7 shadow-[0_28px_80px_rgba(42,73,52,0.12)] backdrop-blur-2xl"
        >
          <motion.div
            initial={{ scale: 0.4, rotate: -20 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 0.12, type: "spring", stiffness: 220 }}
            className="mx-auto flex h-24 w-24 items-center justify-center rounded-[2rem] bg-[#e7f5e8] text-[#2f7a4d]"
          >
            <CheckCircle2 className="h-12 w-12" />
          </motion.div>

          <div className="mx-auto mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#edf4ec] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#39764d]">
            <Sparkles className="h-3.5 w-3.5" />
            Order confirmed
          </div>

          <h2 className="mt-4 font-display text-3xl font-bold text-[#293a30]">
            Order Placed!
          </h2>

          <p className="mt-3 text-sm leading-6 text-[#758078]">
            Your order{" "}
            <span className="font-bold text-[#39764d]">
              {orderResult?.id}
            </span>{" "}
            has been placed successfully.
          </p>

          {orderResult && (
            <div className="mt-5 rounded-[1.5rem] border border-[#e0e7df] bg-white p-4 text-left shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#9a7a42]">
                    Order details
                  </p>

                  <p className="mt-1 text-sm font-bold text-[#293a30]">
                    {orderResult.id}
                  </p>
                </div>

                <span className="rounded-full bg-[#edf4ec] px-3 py-1.5 text-[9px] font-bold uppercase text-[#39764d]">
                  {orderResult.paymentMethod === "cod"
                    ? "Cash on Delivery"
                    : "Paid Online"}
                </span>
              </div>

              <div className="mt-4 border-t border-[#edf0eb] pt-4">
                <p className="text-[9px] uppercase tracking-wider text-[#8a938d]">
                  Deliver to
                </p>

                <p className="mt-1 text-sm font-semibold text-[#31453a]">
                  {orderResult.customerName}
                </p>

                <p className="mt-1 text-[11px] text-[#707c74]">
                  {orderResult.phone}
                </p>

                <p className="mt-2 text-[11px] leading-5 text-[#707c74]">
                  {orderResult.address}
                </p>
              </div>

              <div className="mt-4 border-t border-[#edf0eb] pt-4">
                <p className="text-[9px] uppercase tracking-wider text-[#8a938d]">
                  Items ordered
                </p>

                <div className="mt-3 space-y-3">
                  {orderResult.items.map(
                    (item, index) => (
                      <div
                        key={`${item.name}-${index}`}
                        className="flex items-start justify-between gap-3"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[#31453a]">
                            {item.name}
                          </p>

                          <p className="mt-1 text-[10px] text-[#879088]">
                            {item.weight} × {item.quantity}
                          </p>
                        </div>

                        <p className="text-xs font-bold text-[#31453a]">
                          ₹
                          {(
                            item.price *
                            item.quantity
                          ).toLocaleString(
                            "en-IN"
                          )}
                        </p>
                      </div>
                    )
                  )}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#edf0eb] pt-4">
                <p className="text-xs font-semibold text-[#6f7b73]">
                  Order total
                </p>

                <p className="text-lg font-bold text-[#1f5b3a]">
                  ₹
                  {orderResult.totalAmount.toLocaleString(
                    "en-IN"
                  )}
                </p>
              </div>
            </div>
          )}
          <div className="mt-5 rounded-2xl border border-[#dfe7de] bg-[#f6f8f3] p-4 text-left">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#39764d] shadow-sm">
                <PackageCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#31453a]">
                  Confirmation sent
                </p>
                <p className="mt-0.5 text-[10px] text-[#818b84]">
                  SMS & email updates will follow.
                </p>
              </div>
            </div>
          </div>

          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => navigate("/orders")}
            className="mt-6 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1f5b3a] font-semibold text-white shadow-[0_14px_30px_rgba(31,91,58,0.22)]"
          >
            Track Order
            <ChevronRight className="h-4 w-4" />
          </motion.button>

          <button
            type="button"
            onClick={() => navigate("/home")}
            className="mt-3 w-full py-2 text-sm font-semibold text-[#39764d]"
          >
            Back to Home
          </button>
        </motion.div>
      </div>
    );
  }

  const inputClass =
    "min-h-[54px] w-full rounded-2xl border border-[#dfe5de] bg-[#fbfcf9] px-4 text-sm text-[#293a30] outline-none transition focus:border-[#78a183] focus:ring-4 focus:ring-[#78a183]/10";

  return (
    <div className="min-h-screen bg-[#f8f7f1] pb-28">
      {/* HEADER */}
      <header className="gradient-brand safe-top relative overflow-hidden rounded-b-[2rem] px-4 pb-6 pt-3">
        <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-[#e5c66f]/15 blur-2xl" />

        <div className="relative z-10 flex items-center gap-3">
          <motion.button
            whileTap={{ scale: 0.88 }}
            type="button"
            onClick={() => navigate(-1)}
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white backdrop-blur-xl"
          >
            <ArrowLeft className="h-5 w-5" />
          </motion.button>

          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#e6c977]">
              Secure checkout
            </p>
            <h1 className="font-display text-2xl font-bold text-white">
              Checkout
            </h1>
          </div>

          <div className="ml-auto flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[9px] font-semibold text-white/80 backdrop-blur-xl">
            <LockKeyhole className="h-3.5 w-3.5 text-[#e6c977]" />
            Protected
          </div>
        </div>

        {/* STEP INDICATOR */}
        <div className="relative z-10 mt-5 grid grid-cols-2 gap-2">
          {[
            { key: "address", label: "Address", icon: MapPin },
            { key: "payment", label: "Payment", icon: CreditCard },
          ].map((item, index) => {
            const Icon = item.icon;
            const active =
              step === item.key ||
              (item.key === "address" && step === "payment");

            return (
              <div
                key={item.key}
                className={`rounded-2xl border p-3 transition ${
                  active
                    ? "border-white/18 bg-white/12"
                    : "border-white/10 bg-white/5"
                }`}
              >
                <div className="flex items-center gap-2">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                      active
                        ? "bg-[#e1c26f] text-[#24402d]"
                        : "bg-white/10 text-white/55"
                    }`}
                  >
                    {index === 0 && step === "payment" ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Icon className="h-4 w-4" />
                    )}
                  </div>

                  <div>
                    <p className="text-[8px] uppercase tracking-wider text-white/45">
                      Step {index + 1}
                    </p>
                    <p
                      className={`text-xs font-semibold ${
                        active ? "text-white" : "text-white/50"
                      }`}
                    >
                      {item.label}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </header>

      <main className="px-4 pt-5">
        <AnimatePresence mode="wait">
          {step === "address" && (
            <motion.section
              key="address"
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.25 }}
            >
              <div className="mb-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b57d26]">
                  Delivery
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-[#293a30]">
                  Where should we deliver?
                </h2>
                <p className="mt-1 text-[11px] text-[#818b84]">
                  Choose a saved address or add a new one.
                </p>
              </div>

              {/* CUSTOMER */}
              <div className="rounded-[1.6rem] border border-white bg-white/85 p-4 shadow-[0_12px_35px_rgba(38,72,50,0.06)]">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#edf4ec] text-[#39764d]">
                    <Home className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[#8a938d]">
                      Customer
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[#31453a]">
                      {user.name}
                    </p>
                    <p className="mt-0.5 text-xs text-[#7d877f]">{user.phone}</p>
                  </div>
                </div>
              </div>

              {/* SAVED ADDRESSES */}
              {savedAddresses.length > 0 && (
                <section className="mt-4">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="font-display text-lg font-bold text-[#2b3d32]">
                      Saved Addresses
                    </h3>
                    <span className="rounded-full bg-[#edf4ec] px-2.5 py-1 text-[9px] font-semibold text-[#39764d]">
                      {savedAddresses.length}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {savedAddresses.map((address, index) => {
                      const selected = selectedAddressIndex === index;

                      return (
                        <motion.div
                          whileTap={{ scale: 0.99 }}
                          key={address._id || index}
                          className={`rounded-[1.4rem] border p-3 transition ${
                            selected
                              ? "border-[#8db296] bg-[#edf5eb] shadow-[0_8px_24px_rgba(57,118,77,0.08)]"
                              : "border-[#e1e7e0] bg-white"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAddressIndex(index);
                              setHouse(address.house || address.address || "");
                              setStreet(address.street || "");
                              setCity(address.city || "");
                              setPincode(address.pincode || "");
                              setLandmark(address.landmark || "");
                              setDeliveryLat(address.lat ?? null);
                              setDeliveryLng(address.lng ?? null);
                            }}
                            className="w-full text-left"
                          >
                            <div className="flex items-start gap-3">
                              <div
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                  selected
                                    ? "bg-[#39764d] text-white"
                                    : "bg-[#eef2ed] text-[#647269]"
                                }`}
                              >
                                <MapPin className="h-4 w-4" />
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <p className="text-xs font-semibold text-[#31453a]">
                                    {address.is_default
                                      ? "Default Address"
                                      : "Saved Address"}
                                  </p>

                                  {selected && (
                                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#39764d] text-white">
                                      <Check className="h-3 w-3" />
                                    </span>
                                  )}
                                </div>

                                <p className="mt-1 text-[11px] leading-5 text-[#758078]">
                                  {address.house || address.address || ""}
                                  {(address.house || address.address) && address.street ? ", " : ""}
                                  {address.street || ""}
                                  {address.city ? `, ${address.city}` : ""}
                                  {address.pincode ? ` - ${address.pincode}` : ""}
                                </p>

                                {address.landmark && (
                                  <p className="mt-1 text-[10px] text-[#8b948e]">
                                    Landmark: {address.landmark}
                                  </p>
                                )}
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => deleteSavedAddress(index)}
                            className="mt-2 flex items-center gap-1.5 pl-12 text-[10px] font-semibold text-red-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove from this checkout
                          </button>
                        </motion.div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* NEW ADDRESS */}
              <section className="mt-4 rounded-[1.7rem] border border-white bg-white/85 p-4 shadow-[0_12px_35px_rgba(38,72,50,0.06)]">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#edf4ec] text-[#39764d]">
                    <MapPin className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#2b3d32]">
                      Delivery Address
                    </h3>
                    <p className="text-[10px] text-[#858f88]">
                      Add or adjust your delivery details.
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  <input
                    className={inputClass}
                    placeholder="House / Flat No"
                    value={house}
                    onChange={(event) => setHouse(event.target.value)}
                  />

                  <input
                    className={inputClass}
                    placeholder="Street / Area"
                    value={street}
                    onChange={(event) => setStreet(event.target.value)}
                  />

                  <div className="grid grid-cols-2 gap-3">
                    <input
                      className={inputClass}
                      placeholder="City"
                      value={city}
                      onChange={(event) => setCity(event.target.value)}
                    />

                    <input
                      className={inputClass}
                      placeholder="Pincode"
                      value={pincode}
                      maxLength={6}
                      inputMode="numeric"
                      onChange={(event) =>
                        setPincode(event.target.value.replace(/\D/g, ""))
                      }
                    />
                  </div>

                  <input
                    className={inputClass}
                    placeholder="Landmark (optional)"
                    value={landmark}
                    onChange={(event) => setLandmark(event.target.value)}
                  />
                </div>
              </section>

              {/* LIVE LOCATION */}
              <section className="mt-4 rounded-[1.6rem] border border-[#dce5db] bg-[#edf4ea] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#39764d] shadow-sm">
                    <LocateFixed className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-[#31453a]">
                      Live Delivery Location
                    </h3>
                    <p className="mt-1 text-[10px] leading-5 text-[#7b877e]">
                      Add your current location when ordering from a different
                      place so the delivery team can find you easily.
                    </p>
                  </div>
                </div>

                <motion.button
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  onClick={useCheckoutLocation}
                  className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-white font-semibold text-[#39764d] shadow-sm"
                >
                  <LocateFixed className="h-4 w-4" />
                  Use Current Location
                </motion.button>

                {locationStatus && (
                  <p className="mt-2 text-[10px] leading-5 text-[#758078]">
                    {locationStatus}
                  </p>
                )}

                {deliveryLat !== null && deliveryLng !== null && (
                  <div className="mt-2 rounded-xl bg-white/70 px-3 py-2 text-[9px] font-medium text-[#6d7971]">
                    {deliveryLat.toFixed(5)}, {deliveryLng.toFixed(5)}
                  </div>
                )}
              </section>

              <motion.button
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={() => setStep("payment")}
                disabled={
                  !house ||
                  !street ||
                  !city ||
                  pincode.length !== 6
                }
                className="mt-5 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1f5b3a] font-semibold text-white shadow-[0_14px_30px_rgba(31,91,58,0.22)] disabled:opacity-45"
              >
                Continue to Payment
                <ChevronRight className="h-4 w-4" />
              </motion.button>
            </motion.section>
          )}

          {step === "payment" && (
            <motion.section
              key="payment"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              transition={{ duration: 0.25 }}
            >
              <div className="mb-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b57d26]">
                  Payment
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-[#293a30]">
                  Choose payment method
                </h2>
                <p className="mt-1 text-[11px] text-[#818b84]">
                  Your payment is processed securely.
                </p>
              </div>

              <div className="space-y-3">
                <motion.button
                  whileTap={{ scale: 0.985 }}
                  type="button"
                  onClick={() => setPaymentMethod("cod")}
                  className={`flex w-full items-center gap-4 rounded-[1.6rem] border p-4 text-left transition ${
                    paymentMethod === "cod"
                      ? "border-[#8db296] bg-[#edf5eb] shadow-[0_10px_28px_rgba(57,118,77,0.08)]"
                      : "border-[#e0e6df] bg-white"
                  }`}
                >
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                      paymentMethod === "cod"
                        ? "bg-[#39764d] text-white"
                        : "bg-[#eef2ed] text-[#647269]"
                    }`}
                  >
                    <Truck className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#31453a]">
                      Cash on Delivery
                    </p>
                    <p className="mt-1 text-[10px] text-[#7e8981]">
                      Pay when your order arrives
                    </p>
                  </div>

                  {paymentMethod === "cod" && (
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#39764d] text-white">
                      <Check className="h-3.5 w-3.5" />
                    </div>
                  )}
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.985 }}
                  type="button"
                  onClick={() => setPaymentMethod("razorpay")}
                  className={`flex w-full items-center gap-4 rounded-[1.6rem] border p-4 text-left transition ${
                    paymentMethod === "razorpay"
                      ? "border-[#8db296] bg-[#edf5eb] shadow-[0_10px_28px_rgba(57,118,77,0.08)]"
                      : "border-[#e0e6df] bg-white"
                  }`}
                >
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                      paymentMethod === "razorpay"
                        ? "bg-[#39764d] text-white"
                        : "bg-[#eef2ed] text-[#647269]"
                    }`}
                  >
                    <WalletCards className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#31453a]">
                      Pay Online
                    </p>
                    <p className="mt-1 text-[10px] text-[#7e8981]">
                      UPI, cards & net banking via Razorpay
                    </p>
                  </div>

                  {paymentMethod === "razorpay" && (
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#39764d] text-white">
                      <Check className="h-3.5 w-3.5" />
                    </div>
                  )}
                </motion.button>
              </div>

              {/* ORDER SUMMARY */}
              <section className="mt-5 rounded-[1.7rem] border border-white bg-white/88 p-4 shadow-[0_12px_35px_rgba(38,72,50,0.06)]">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#edf4ec] text-[#39764d]">
                    <PackageCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#2b3d32]">
                      Order Summary
                    </h3>
                    <p className="text-[10px] text-[#858f88]">
                      {items.length} product{items.length === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  {items.map((item) => (
                    <div
                      key={`${item.product.id}-${item.variant.weight}`}
                      className="flex items-center gap-3"
                    >
                      <img
                        src={item.product.image}
                        alt={item.product.name}
                        className="h-12 w-12 shrink-0 rounded-xl object-cover"
                      />

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[#31453a]">
                          {item.product.name}
                        </p>
                        <p className="mt-0.5 text-[9px] text-[#8a938d]">
                          {item.variant.weight} × {item.quantity}
                        </p>
                      </div>

                      <p className="text-xs font-bold text-[#235c3a]">
                        ₹{item.variant.price * item.quantity}
                      </p>
                    </div>
                  ))}
                </div>

                {deliverySettingsError && (
                  <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-600">
                    Delivery charges could not be loaded. Refresh checkout before placing the order.
                  </p>
                )}
                <div className="mt-4 space-y-2 border-t border-[#e4e9e3] pt-4">
                  <div className="flex items-center justify-between text-xs text-[#718078]">
                    <span>Items subtotal</span>
                    <span>₹{totalPrice}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#718078]">
                    <span>Delivery charge</span>
                    <span>{deliverySettingsLoaded ? (deliveryCharge > 0 ? `₹${deliveryCharge}` : "Free") : "Loading..."}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-display text-lg font-bold text-[#293a30]">
                      Total
                    </span>
                    <span className="text-xl font-bold text-[#235c3a]">
                      ₹{grandTotal}
                    </span>
                  </div>
                </div>
              </section>

              <div className="mt-4 flex items-center justify-center gap-2 text-[10px] text-[#7f8a82]">
                <ShieldCheck className="h-4 w-4 text-[#39764d]" />
                Secure transaction & protected checkout
              </div>

              <motion.button
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={handlePlaceOrder}
                disabled={placingOrder || !deliverySettingsLoaded || deliverySettingsError}
                className="mt-5 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1f5b3a] px-5 font-semibold text-white shadow-[0_14px_30px_rgba(31,91,58,0.22)] disabled:opacity-55"
              >
                {placingOrder ? (
                  "Processing..."
                ) : paymentMethod === "cod" ? (
                  <>
                    <Truck className="h-4 w-4" />
                    Place Order • ₹{grandTotal}
                  </>
                ) : (
                  <>
                    <CreditCard className="h-4 w-4" />
                    Pay Securely • ₹{grandTotal}
                  </>
                )}
              </motion.button>

              <button
                type="button"
                onClick={() => setStep("address")}
                disabled={placingOrder}
                className="mt-2 w-full py-3 text-sm font-semibold text-[#39764d] disabled:opacity-50"
              >
                Back to Address
              </button>
            </motion.section>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}








