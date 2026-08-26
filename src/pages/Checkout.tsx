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
  house?: string;
  street?: string;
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
}

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
}

export default function Checkout() {
  const navigate = useNavigate();

  const { items, totalPrice, clearCart } = useCart();
  const { user } = useAuth();

  const [step, setStep] = useState<
    "address" | "payment" | "success"
  >("address");

  const [paymentMethod, setPaymentMethod] = useState<
    "cod" | "razorpay"
  >("cod");

  const [orderResult, setOrderResult] = useState<{
    id: string;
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

  const apiUrl =
    import.meta.env.VITE_API_URL || "";

  /*
   * Load saved addresses
   */
  useEffect(() => {
    const fetchSavedAddresses = async () => {
      if (!user?.id) {
        setSavedAddresses([]);
        return;
      }

      try {
        const response = await fetch(
          `${apiUrl}/addresses/${user.id}`
        );

        if (!response.ok) {
          throw new Error("Failed to load addresses");
        }

        const data = await response.json();

        setSavedAddresses(
          Array.isArray(data)
            ? data
            : data.addresses || []
        );
      } catch (error) {
        console.error(
          "Fetch saved addresses error:",
          error
        );

        setSavedAddresses([]);
      }
    };

    fetchSavedAddresses();
  }, [user?.id, apiUrl]);

  /*
   * Login protection
   */
  if (!user) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6">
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
  const fullAddress =
    `${house}, ${street}` +
    `${landmark ? `, ${landmark}` : ""}` +
    `, ${city} - ${pincode}`;

  /*
   * Save address to MongoDB
   */
  const saveAddressToMongoDB = async () => {
    if (!user?.id) {
      return;
    }

    const alreadyExists = savedAddresses.some(
      (address) =>
        (address.house || "") === house &&
        (address.street || "") === street &&
        (address.city || "") === city &&
        (address.pincode || "") === pincode
    );

    if (alreadyExists) {
      return;
    }

    try {
      const response = await fetch(
        `${apiUrl}/addresses/`,
        {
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
            is_default:
              savedAddresses.length === 0,
          }),
        }
      );

      if (!response.ok) {
        console.error(
          "Failed to save address:",
          await response.text()
        );
        return;
      }

      const data = await response.json();

      if (data.address) {
        setSavedAddresses((previous) => [
          data.address,
          ...previous,
        ]);
      }
    } catch (error) {
      console.error(
        "Save address error:",
        error
      );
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
   * Remove saved address
   *
   * Note:
   * Your current backend code does not show a DELETE
   * address endpoint, so this only removes it from
   * the current checkout screen.
   */
  const deleteSavedAddress = (
    indexToDelete: number
  ) => {
    const updatedAddresses =
      savedAddresses.filter(
        (_, index) =>
          index !== indexToDelete
      );

    setSavedAddresses(
      updatedAddresses
    );

    if (
      selectedAddressIndex ===
      indexToDelete
    ) {
      setSelectedAddressIndex(null);

      setHouse("");
      setStreet("");
      setCity("");
      setPincode("");
      setLandmark("");

      setDeliveryLat(null);
      setDeliveryLng(null);
    } else if (
      selectedAddressIndex !== null &&
      selectedAddressIndex > indexToDelete
    ) {
      setSelectedAddressIndex(
        selectedAddressIndex - 1
      );
    }
  };

  /*
   * Place order
   */
  const handlePlaceOrder = async () => {
    if (placingOrder) {
      return;
    }

    if (
      !house ||
      !street ||
      !city ||
      pincode.length !== 6
    ) {
      alert(
        "Please enter a complete delivery address."
      );

      setStep("address");
      return;
    }

    setPlacingOrder(true);

    try {
      const token =
        localStorage.getItem("token");

      if (!token) {
        alert(
          "Your login session has expired. Please login again."
        );

        navigate("/login");
        return;
      }

      /*
       * Create order in backend
       */
      const response = await fetch(
        `${apiUrl}/orders`,
        {
          method: "POST",
          headers: {
            "Content-Type":
              "application/json",
            Authorization:
              `Bearer ${token}`,
          },
          body: JSON.stringify({
            items: items.map((item) => ({
              product_id:
                item.product.id,
              weight:
                item.variant.weight,
              price:
                item.variant.price,
              quantity:
                item.quantity,
            })),

            shipping: {
              name: user.name,
              phone: user.phone,
              address: fullAddress,
              city,
              pincode,
            },

            payment_method:
              paymentMethod,

            notes:
              deliveryLat !== null &&
              deliveryLng !== null
                ? `Live location: ${deliveryLat}, ${deliveryLng}`
                : "",
          }),
        }
      );

      const data =
        await response.json();

      if (!response.ok) {
        console.error(
          "Order API error:",
          data
        );

        alert(
          typeof data === "string"
            ? data
            : data.detail ||
                "Order placement failed."
        );

        return;
      }

      /*
       * Razorpay
       */
      if (
        paymentMethod ===
        "razorpay"
      ) {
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
              Number(
                data.amount ??
                  totalPrice * 100
              ),

            currency:
              data.currency ||
              "INR",

            name:
              "Amma Home Foods",

            description:
              "Order Payment",

            order_id:
              data.razorpay_order_id,

            handler:
              async (
                razorpayResponse
              ) => {
                try {
                  const verifyResponse =
                    await fetch(
                      `${apiUrl}/orders/verify-payment`,
                      {
                        method:
                          "POST",

                        headers: {
                          "Content-Type":
                            "application/json",

                          Authorization:
                            `Bearer ${token}`,
                        },

                        body:
                          JSON.stringify(
                            {
                              order_id:
                                data.id,

                              razorpay_order_id:
                                razorpayResponse.razorpay_order_id,

                              razorpay_payment_id:
                                razorpayResponse.razorpay_payment_id,

                              razorpay_signature:
                                razorpayResponse.razorpay_signature,
                            }
                          ),
                      }
                    );

                  const verifyData =
                    await verifyResponse.json();

                  if (
                    !verifyResponse.ok ||
                    !verifyData.verified
                  ) {
                    console.error(
                      "Payment verification failed:",
                      verifyData
                    );

                    alert(
                      "Payment verification failed. Please contact support."
                    );

                    return;
                  }

                  await saveAddressToMongoDB();

                  clearCart();

                  setOrderResult({
                    id:
                      data.order_number ||
                      data.order_id ||
                      data.id ||
                      "ORDER",
                  });

                  setStep(
                    "success"
                  );

                  window.scrollTo(
                    0,
                    0
                  );
                } catch (error) {
                  console.error(
                    "Payment verification error:",
                    error
                  );

                  alert(
                    "Payment verification failed. Please contact support."
                  );
                } finally {
                  setPlacingOrder(
                    false
                  );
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

        const razor =
          new window.Razorpay(
            razorpayOptions
          );

        razor.open();

        return;
      }

      /*
       * COD order
       *
       * Backend has already created the real order.
       * Do NOT create another local order here.
       */
      await saveAddressToMongoDB();

      clearCart();

      setOrderResult({
        id:
          data.order_number ||
          data.order_id ||
          data.id ||
          "ORDER",
      });

      setStep("success");

      window.scrollTo(
        0,
        0
      );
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
      if (
        paymentMethod === "cod"
      ) {
        setPlacingOrder(false);
      }
    }
  };

  /*
   * Success screen
   */
  if (step === "success") {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6 animate-fade-in">

        <div className="w-20 h-20 rounded-full bg-success/10 flex items-center justify-center">
          <CheckCircle2
            size={48}
            className="text-success"
          />
        </div>

        <h2 className="text-2xl font-bold text-foreground mt-6">
          Order Placed!
        </h2>

        <p className="text-sm text-muted-foreground mt-2 text-center">
          Your order{" "}
          <span className="font-bold text-accent">
            {orderResult?.id}
          </span>{" "}
          has been placed successfully.
        </p>

        <p className="text-xs text-muted-foreground mt-1 text-center">
          You'll receive confirmation via SMS & Email.
        </p>

        <button
          type="button"
          onClick={() =>
            navigate("/orders")
          }
          className="mt-6 gradient-golden text-accent-foreground font-bold px-8 py-3 rounded-xl"
        >
          Track Order
        </button>

        <button
          type="button"
          onClick={() =>
            navigate("/")
          }
          className="mt-3 text-sm text-accent font-semibold"
        >
          Back to Home
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-24">

      {/* Header */}
      <div className="gradient-brand px-4 pt-3 pb-4 safe-top flex items-center gap-3">

        <button
          type="button"
          onClick={() =>
            navigate(-1)
          }
          className="p-1 rounded-lg"
          aria-label="Go back"
        >
          <ArrowLeft
            size={22}
            style={{
              color:
                "hsl(40 100% 97%)",
            }}
          />
        </button>

        <h1
          className="text-lg font-bold"
          style={{
            color:
              "hsl(40 100% 97%)",
          }}
        >
          Checkout
        </h1>
      </div>

      {/* Progress */}
      <div className="px-4 py-4 flex items-center gap-2">

        <div
          className={`flex-1 h-1 rounded-full ${
            step === "address" ||
            step === "payment"
              ? "gradient-golden"
              : "bg-muted"
          }`}
        />

        <div
          className={`flex-1 h-1 rounded-full ${
            step === "payment"
              ? "gradient-golden"
              : "bg-muted"
          }`}
        />
      </div>

      <div className="px-4">

        {/* ADDRESS */}
        {step === "address" && (
          <div className="space-y-4 animate-slide-up">

            <div className="flex items-center gap-2">
              <MapPin
                size={20}
                className="text-accent"
              />

              <h2 className="font-bold text-foreground">
                Delivery Address
              </h2>
            </div>

            {/* Name */}
            <div>
              <label className="text-sm text-muted-foreground">
                Full Name
              </label>

              <input
                className="w-full mt-1 px-4 py-3 rounded-xl border border-border bg-card text-foreground text-sm"
                value={user.name}
                readOnly
              />
            </div>

            {/* Phone */}
            <div>
              <label className="text-sm text-muted-foreground">
                Phone
              </label>

              <input
                className="w-full mt-1 px-4 py-3 rounded-xl border border-border bg-card text-foreground text-sm"
                value={user.phone}
                readOnly
              />
            </div>

            {/* Saved Addresses */}
            {savedAddresses.length > 0 && (
              <div className="bg-card rounded-2xl p-4 border border-border space-y-3">

                <p className="font-bold text-sm text-foreground">
                  Saved Addresses
                </p>

                {savedAddresses.map(
                  (address, index) => (
                    <div
                      key={
                        address._id ||
                        index
                      }
                      className={`w-full border rounded-xl p-3 ${
                        selectedAddressIndex ===
                        index
                          ? "border-accent bg-brand-cream"
                          : "border-border"
                      }`}
                    >

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedAddressIndex(
                            index
                          );

                          setHouse(
                            address.house ||
                              ""
                          );

                          setStreet(
                            address.street ||
                              ""
                          );

                          setCity(
                            address.city ||
                              ""
                          );

                          setPincode(
                            address.pincode ||
                              ""
                          );

                          setLandmark(
                            address.landmark ||
                              ""
                          );

                          setDeliveryLat(
                            address.lat ??
                              null
                          );

                          setDeliveryLng(
                            address.lng ??
                              null
                          );
                        }}
                        className="w-full text-left"
                      >

                        <div className="flex items-center justify-between">

                          <p className="font-semibold text-sm text-foreground">
                            {address.is_default
                              ? "Default Address"
                              : "Saved Address"}
                          </p>

                          {selectedAddressIndex ===
                            index && (
                            <span className="text-green-600 font-bold">
                              ✓
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-muted-foreground mt-1">
                          {address.house ||
                            ""}
                          {address.house &&
                          address.street
                            ? ", "
                            : ""}
                          {address.street ||
                            ""}
                          {address.city
                            ? `, ${address.city}`
                            : ""}
                          {address.pincode
                            ? ` - ${address.pincode}`
                            : ""}
                        </p>

                        {address.landmark && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Landmark:{" "}
                            {
                              address.landmark
                            }
                          </p>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          deleteSavedAddress(
                            index
                          )
                        }
                        className="text-xs text-red-500 mt-2 font-semibold"
                      >
                        Remove
                      </button>

                    </div>
                  )
                )}
              </div>
            )}

            {/* New Address */}
            <div className="bg-card rounded-2xl p-4 border border-border space-y-3">

              <p className="font-bold text-sm text-foreground">
                Add Delivery Address
              </p>

              <input
                className="w-full px-4 py-3 rounded-xl border border-border bg-background text-sm text-foreground"
                placeholder="House / Flat No"
                value={house}
                onChange={(event) =>
                  setHouse(
                    event.target.value
                  )
                }
              />

              <input
                className="w-full px-4 py-3 rounded-xl border border-border bg-background text-sm text-foreground"
                placeholder="Street / Area"
                value={street}
                onChange={(event) =>
                  setStreet(
                    event.target.value
                  )
                }
              />

              <div className="grid grid-cols-2 gap-3">

                <input
                  className="w-full px-4 py-3 rounded-xl border border-border bg-background text-sm text-foreground"
                  placeholder="City"
                  value={city}
                  onChange={(event) =>
                    setCity(
                      event.target.value
                    )
                  }
                />

                <input
                  className="w-full px-4 py-3 rounded-xl border border-border bg-background text-sm text-foreground"
                  placeholder="Pincode"
                  value={pincode}
                  maxLength={6}
                  inputMode="numeric"
                  onChange={(event) =>
                    setPincode(
                      event.target.value.replace(
                        /\D/g,
                        ""
                      )
                    )
                  }
                />

              </div>

              <input
                className="w-full px-4 py-3 rounded-xl border border-border bg-background text-sm text-foreground"
                placeholder="Landmark (optional)"
                value={landmark}
                onChange={(event) =>
                  setLandmark(
                    event.target.value
                  )
                }
              />

            </div>

            {/* Location */}
            <div className="bg-card rounded-2xl p-4 border border-border space-y-3">

              <p className="font-bold text-sm text-foreground">
                Delivery Location
              </p>

              <p className="text-xs text-muted-foreground">
                If you are ordering from a different place, enable live location so our delivery team can find you correctly.
              </p>

              <button
                type="button"
                onClick={
                  useCheckoutLocation
                }
                className="w-full bg-secondary text-secondary-foreground font-semibold py-3 rounded-xl"
              >
                Use Current Location
              </button>

              {locationStatus && (
                <p className="text-xs text-muted-foreground">
                  {locationStatus}
                </p>
              )}

              {deliveryLat !== null &&
                deliveryLng !== null && (
                  <p className="text-xs text-muted-foreground">
                    Location:{" "}
                    {deliveryLat.toFixed(
                      5
                    )}
                    ,{" "}
                    {deliveryLng.toFixed(
                      5
                    )}
                  </p>
                )}

            </div>

            {/* Continue */}
            <button
              type="button"
              onClick={() =>
                setStep("payment")
              }
              disabled={
                !house ||
                !street ||
                !city ||
                pincode.length !== 6
              }
              className="w-full gradient-golden text-accent-foreground font-bold py-3 rounded-xl disabled:opacity-50 active:scale-95 transition-transform"
            >
              Continue to Payment
            </button>

          </div>
        )}

        {/* PAYMENT */}
        {step === "payment" && (
          <div className="space-y-4 animate-slide-up">

            <div className="flex items-center gap-2">

              <CreditCard
                size={20}
                className="text-accent"
              />

              <h2 className="font-bold text-foreground">
                Payment Method
              </h2>

            </div>

            {/* COD */}
            <button
              type="button"
              onClick={() =>
                setPaymentMethod("cod")
              }
              className={`w-full p-4 rounded-xl border-2 flex items-center gap-3 transition-all ${
                paymentMethod === "cod"
                  ? "border-accent bg-brand-cream"
                  : "border-border bg-card"
              }`}
            >

              <Truck
                size={24}
                className="text-accent"
              />

              <div className="text-left">

                <p className="font-semibold text-sm text-foreground">
                  Cash on Delivery
                </p>

                <p className="text-xs text-muted-foreground">
                  Pay when you receive
                </p>

              </div>

            </button>

            {/* Razorpay */}
            <button
              type="button"
              onClick={() =>
                setPaymentMethod(
                  "razorpay"
                )
              }
              className={`w-full p-4 rounded-xl border-2 flex items-center gap-3 transition-all ${
                paymentMethod ===
                "razorpay"
                  ? "border-accent bg-brand-cream"
                  : "border-border bg-card"
              }`}
            >

              <CreditCard
                size={24}
                className="text-accent"
              />

              <div className="text-left">

                <p className="font-semibold text-sm text-foreground">
                  Pay Online (Razorpay)
                </p>

                <p className="text-xs text-muted-foreground">
                  UPI, Cards, Net Banking
                </p>

              </div>

            </button>

            {/* Order Summary */}
            <div className="bg-card rounded-2xl p-4 border border-border space-y-2 mt-4">

              <h3 className="font-bold text-sm text-foreground">
                Order Summary
              </h3>

              {items.map((item) => (
                <div
                  key={`${item.product.id}-${item.variant.weight}`}
                  className="flex justify-between gap-3 text-sm"
                >

                  <span className="text-muted-foreground">
                    {item.product.name}{" "}
                    ({item.variant.weight}){" "}
                    ×{item.quantity}
                  </span>

                  <span className="text-foreground whitespace-nowrap">
                    ₹
                    {item.variant.price *
                      item.quantity}
                  </span>

                </div>
              ))}

              <div className="border-t border-border pt-2 flex justify-between font-bold text-foreground">

                <span>Total</span>

                <span>
                  ₹{totalPrice}
                </span>

              </div>

            </div>

            {/* Place order */}
            <button
              type="button"
              onClick={
                handlePlaceOrder
              }
              disabled={placingOrder}
              className="w-full gradient-golden text-accent-foreground font-bold py-3 rounded-xl active:scale-95 transition-transform disabled:opacity-60"
            >
              {placingOrder
                ? "Placing Order..."
                : paymentMethod ===
                  "cod"
                ? "Place Order (COD)"
                : `Pay ₹${totalPrice}`}
            </button>

            {/* Back */}
            <button
              type="button"
              onClick={() =>
                setStep("address")
              }
              disabled={placingOrder}
              className="w-full text-sm text-accent font-semibold py-2 disabled:opacity-50"
            >
              ← Back to Address
            </button>

          </div>
        )}

      </div>
    </div>
  );
}