import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  MapPin,
  CreditCard,
  Truck,
  CheckCircle2,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";

type SavedAddress = {
  _id?: string;
  user_id?: string;
  name?: string;
  phone?: string;
  house: string;
  street: string;
  city: string;
  state?: string;
  pincode: string;
  landmark?: string;
  lat?: number | null;
  lng?: number | null;
  is_default?: boolean;
};

export default function Checkout() {
  const navigate = useNavigate();
  const { items, totalPrice, clearCart } = useCart();
  const { user, addOrder } = useAuth();

  const [step, setStep] = useState<"address" | "payment" | "success">("address");
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "razorpay">("cod");
  const [orderResult, setOrderResult] = useState<{ id: string } | null>(null);

  const [deliveryLat, setDeliveryLat] = useState<number | null>(null);
  const [deliveryLng, setDeliveryLng] = useState<number | null>(null);
  const [locationStatus, setLocationStatus] = useState("");

  const [placingOrder, setPlacingOrder] = useState(false);

  const [house, setHouse] = useState("");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [pincode, setPincode] = useState("");
  const [landmark, setLandmark] = useState("");
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressIndex, setSelectedAddressIndex] = useState<number | null>(null);

  useEffect(() => {
  const fetchSavedAddresses = async () => {
    if (!user?.id) return;

    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL}/addresses/${user.id}`
      );

      const data = await res.json();

      setSavedAddresses(data.addresses || []);
    } catch {
      setSavedAddresses([]);
    }
  };

  fetchSavedAddresses();
}, [user?.id]);

  if (!user) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6">
        <h2 className="text-xl font-bold text-foreground">Please login first</h2>
        <p className="text-sm text-muted-foreground mt-2">
          You need to be logged in to checkout
        </p>

        <button
          onClick={() => navigate("/login")}
          className="mt-4 gradient-golden text-accent-foreground font-bold px-8 py-3 rounded-xl"
        >
          Login
        </button>
      </div>
    );
  }

  if (items.length === 0 && step !== "success") {
    navigate("/cart");
    return null;
  }

  const fullAddress = `${house}, ${street}${
    landmark ? `, ${landmark}` : ""
  }, ${city} - ${pincode}`;

  const saveAddressToMongoDB = async () => {
  if (!user?.id) return;

  const alreadyExists = savedAddresses.some(
    (a) =>
      a.house === house &&
      a.street === street &&
      a.city === city &&
      a.pincode === pincode
  );

  if (alreadyExists) return;

  const res = await fetch(`${import.meta.env.VITE_API_URL}/addresses/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      user_id: user.id,
      name: user.name,
      phone: user.phone,
      house,
      street,
      city,
      state: "Telangana",
      pincode,
      landmark,
      lat: deliveryLat,
      lng: deliveryLng,
      is_default: savedAddresses.length === 0,
    }),
  });

  const data = await res.json();

  if (data.address) {
    setSavedAddresses((prev) => [data.address, ...prev]);
  }
};

  const useCheckoutLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus("Location not supported");
      return;
    }

    setLocationStatus("Getting location...");

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDeliveryLat(pos.coords.latitude);
        setDeliveryLng(pos.coords.longitude);
        setLocationStatus("Live location added ✅");
      },
      () => {
        setLocationStatus("Location permission denied");
      },
      { enableHighAccuracy: true }
    );
  };

  const deleteSavedAddress = (indexToDelete: number) => {
  const updated = savedAddresses.filter((_, index) => index !== indexToDelete);

  setSavedAddresses(updated);

  localStorage.setItem("saved_addresses", JSON.stringify(updated));

  if (selectedAddressIndex === indexToDelete) {
    setSelectedAddressIndex(null);
    setHouse("");
    setStreet("");
    setCity("");
    setPincode("");
    setLandmark("");
  }
};

  const handlePlaceOrder = async () => {
    if (placingOrder) return;

    setPlacingOrder(true);

    try {
      const token = localStorage.getItem("token");

      const res = await fetch(`${import.meta.env.VITE_API_URL}/orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          items: items.map((i) => ({
            product_id: i.product.id,
            weight: i.variant.weight,
            price: i.variant.price,
            quantity: i.quantity,
          })),
          shipping: {
            name: user.name,
            phone: user.phone,
            address: fullAddress,
            city,
            pincode,
          },
          payment_method: paymentMethod,
          notes:
            deliveryLat && deliveryLng
              ? `Live location: ${deliveryLat}, ${deliveryLng}`
              : "",
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        alert(JSON.stringify(data, null, 2));
        return;
      }

      if (paymentMethod === "razorpay") {
        if (!window.Razorpay) {
          alert("Razorpay failed to load. Please check internet connection.");
          return;
        }

        const options = {
          key: data.key_id,
          amount: totalPrice * 100,
          currency: "INR",
          name: "Amma Home Foods",
          description: "Order Payment",
          order_id: data.razorpay_order_id,

          handler: async function (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) {
            const verifyRes = await fetch(
              `${import.meta.env.VITE_API_URL}/orders/verify-payment`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                  order_id: data.id,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                }),
              }
            );

            const verifyData = await verifyRes.json();

            if (!verifyData.verified) {
              alert("Payment verification failed");
              return;
            }

            await saveAddressToMongoDB();
            clearCart();
            setOrderResult({ id: data.order_number });
            setStep("success");
            window.scrollTo(0, 0);
          },

          prefill: {
            name: user.name,
            contact: user.phone,
          },

          theme: {
            color: "#f97316",
          },
        };

        const razor = new window.Razorpay(options);
        razor.open();
        return;
      }

      const localOrder = addOrder({
        items: items.map((i) => ({
          name: i.product.name,
          weight: i.variant.weight,
          price: i.variant.price,
          quantity: i.quantity,
          image: i.product.image,
        })),
        total: totalPrice,
        address: fullAddress,
        paymentMethod,
      });

      await saveAddressToMongoDB();
      clearCart();
      setOrderResult({
        id: data.order_number || localOrder.id,
      });
      setStep("success");
      window.scrollTo(0, 0);
    } catch (err) {
      console.error(err);

      alert(err instanceof Error ? err.message : "Order placement failed");
    } finally {
      setPlacingOrder(false);
    }
  };

  if (step === "success") {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6 animate-fade-in">
        <div className="w-20 h-20 rounded-full bg-success/10 flex items-center justify-center">
          <CheckCircle2 size={48} className="text-success" />
        </div>

        <h2 className="text-2xl font-bold text-foreground mt-6">
          Order Placed!
        </h2>

        <p className="text-sm text-muted-foreground mt-2 text-center">
          Your order{" "}
          <span className="font-bold text-accent">{orderResult?.id}</span> has
          been placed successfully.
        </p>

        <p className="text-xs text-muted-foreground mt-1">
          You'll receive confirmation via SMS & Email
        </p>

        <button
          onClick={() => navigate("/orders")}
          className="mt-6 gradient-golden text-accent-foreground font-bold px-8 py-3 rounded-xl"
        >
          Track Order
        </button>

        <button
          onClick={() => navigate("/home")}
          className="mt-3 text-sm text-accent font-semibold"
        >
          Back to Home
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="gradient-brand px-4 pt-3 pb-4 safe-top flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-1">
          <ArrowLeft size={22} style={{ color: "hsl(40 100% 97%)" }} />
        </button>

        <h1 className="text-lg font-bold" style={{ color: "hsl(40 100% 97%)" }}>
          Checkout
        </h1>
      </div>

      <div className="px-4 py-4 flex items-center gap-2">
        <div
          className={`flex-1 h-1 rounded-full ${
            step === "address" || step === "payment"
              ? "gradient-golden"
              : "bg-muted"
          }`}
        />
        

        <div
          className={`flex-1 h-1 rounded-full ${
            step === "payment" ? "gradient-golden" : "bg-muted"
          }`}
        />
      </div>

      <div className="px-4">
        {step === "address" && (
          <div className="space-y-4 animate-slide-up">
            <div className="flex items-center gap-2">
              <MapPin size={20} className="text-accent" />
              <h2 className="font-bold text-foreground">Delivery Address</h2>
            </div>

            <div>
              <label className="text-sm text-muted-foreground">Full Name</label>
              <input
                className="w-full mt-1 px-4 py-3 rounded-xl border border-border bg-card text-foreground text-sm"
                value={user.name}
                readOnly
              />
            </div>

            <div>
              <label className="text-sm text-muted-foreground">Phone</label>
              <input
                className="w-full mt-1 px-4 py-3 rounded-xl border border-border bg-card text-foreground text-sm"
                value={user.phone}
                readOnly
              />
            </div>

            {savedAddresses.length > 0 && (
              <div className="bg-card rounded-2xl p-4 border border-border space-y-3">
                <p className="font-bold text-sm text-foreground">
                  Saved Addresses
                </p>

                {savedAddresses.map((a, index) => (
  <div
    key={index}
    className={`w-full border rounded-xl p-3 ${
      selectedAddressIndex === index
        ? "border-accent bg-brand-cream"
        : "border-border"
    }`}
  >
    <button
      type="button"
      onClick={() => {
        setSelectedAddressIndex(index);
        setHouse(a.house || "");
        setStreet(a.street || "");
        setCity(a.city || "");
        setPincode(a.pincode || "");
        setLandmark(a.landmark || "");
      }}
      className="w-full text-left"
    >
      <div className="flex items-center justify-between">
        <p className="font-semibold text-sm">
          {a.is_default ? "Default Address" : "Saved Address"}
        </p>

        {selectedAddressIndex === index && (
          <span className="text-green-600 font-bold">✓</span>
        )}
      </div>

      <p className="text-xs text-muted-foreground mt-1">
        {a.house}, {a.street}, {a.city} - {a.pincode}
      </p>
    </button>

    <button
      type="button"
      onClick={() => deleteSavedAddress(index)}
      className="text-xs text-red-500 mt-2 font-semibold"
    >
      Remove
    </button>
  </div>
))}
</div>
)}
              
            <div className="bg-card rounded-2xl p-4 border border-border space-y-3">
              <p className="font-bold text-sm text-foreground">
                Add Delivery Address
              </p>

              <input
                className="w-full px-4 py-3 rounded-xl border border-border bg-background text-sm"
                placeholder="House / Flat No"
                value={house}
                onChange={(e) => setHouse(e.target.value)}
              />

              <input
                className="w-full px-4 py-3 rounded-xl border border-border bg-background text-sm"
                placeholder="Street / Area"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
              />

              <div className="grid grid-cols-2 gap-3">
                <input
                  className="w-full px-4 py-3 rounded-xl border border-border bg-background text-sm"
                  placeholder="City"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />

                <input
                  className="w-full px-4 py-3 rounded-xl border border-border bg-background text-sm"
                  placeholder="Pincode"
                  value={pincode}
                  maxLength={6}
                  onChange={(e) =>
                    setPincode(e.target.value.replace(/\D/g, ""))
                  }
                />
              </div>

              <input
                className="w-full px-4 py-3 rounded-xl border border-border bg-background text-sm"
                placeholder="Landmark optional"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
              />
            </div>

            <div className="bg-card rounded-2xl p-4 border border-border space-y-3">
              <p className="font-bold text-sm text-foreground">
                Delivery Location
              </p>

              <p className="text-xs text-muted-foreground">
                If you are ordering from a different place, enable live location
                so our delivery team can find you correctly.
              </p>

              <button
                type="button"
                onClick={useCheckoutLocation}
                className="w-full bg-secondary text-secondary-foreground font-semibold py-3 rounded-xl"
              >
                Use Current Location
              </button>

              {locationStatus && (
                <p className="text-xs text-muted-foreground">
                  {locationStatus}
                </p>
              )}

              {deliveryLat && deliveryLng && (
                <p className="text-xs text-muted-foreground">
                  Location: {deliveryLat.toFixed(5)}, {deliveryLng.toFixed(5)}
                </p>
              )}
            </div>

            <button
              onClick={() => setStep("payment")}
              disabled={!house || !street || !city || pincode.length !== 6}
              className="w-full gradient-golden text-accent-foreground font-bold py-3 rounded-xl disabled:opacity-50 active:scale-95 transition-transform"
            >
              Continue to Payment
            </button>
          </div>
        )}

        {step === "payment" && (
          <div className="space-y-4 animate-slide-up">
            <div className="flex items-center gap-2">
              <CreditCard size={20} className="text-accent" />
              <h2 className="font-bold text-foreground">Payment Method</h2>
            </div>

            <button
              onClick={() => setPaymentMethod("cod")}
              className={`w-full p-4 rounded-xl border-2 flex items-center gap-3 transition-all ${
                paymentMethod === "cod"
                  ? "border-accent bg-brand-cream"
                  : "border-border bg-card"
              }`}
            >
              <Truck size={24} className="text-accent" />

              <div className="text-left">
                <p className="font-semibold text-sm text-foreground">
                  Cash on Delivery
                </p>

                <p className="text-xs text-muted-foreground">
                  Pay when you receive
                </p>
              </div>
            </button>

            <button
              onClick={() => setPaymentMethod("razorpay")}
              className={`w-full p-4 rounded-xl border-2 flex items-center gap-3 transition-all ${
                paymentMethod === "razorpay"
                  ? "border-accent bg-brand-cream"
                  : "border-border bg-card"
              }`}
            >
              <CreditCard size={24} className="text-accent" />

              <div className="text-left">
                <p className="font-semibold text-sm text-foreground">
                  Pay Online (Razorpay)
                </p>

                <p className="text-xs text-muted-foreground">
                  UPI, Cards, Net Banking
                </p>
              </div>
            </button>

            <div className="bg-card rounded-2xl p-4 border border-border space-y-2 mt-4">
              <h3 className="font-bold text-sm text-foreground">
                Order Summary
              </h3>

              {items.map((i) => (
                <div
                  key={`${i.product.id}-${i.variant.weight}`}
                  className="flex justify-between text-sm"
                >
                  <span className="text-muted-foreground">
                    {i.product.name} ({i.variant.weight}) x{i.quantity}
                  </span>

                  <span className="text-foreground">
                    ₹{i.variant.price * i.quantity}
                  </span>
                </div>
              ))}

              <div className="border-t border-border pt-2 flex justify-between font-bold text-foreground">
                <span>Total</span>
                <span>₹{totalPrice}</span>
              </div>
            </div>

            <button
              onClick={handlePlaceOrder}
              disabled={placingOrder}
              className="w-full gradient-golden text-accent-foreground font-bold py-3 rounded-xl active:scale-95 transition-transform disabled:opacity-60"
            >
              {placingOrder
                ? "Placing Order..."
                : paymentMethod === "cod"
                ? "Place Order (COD)"
                : `Pay ₹${totalPrice}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}