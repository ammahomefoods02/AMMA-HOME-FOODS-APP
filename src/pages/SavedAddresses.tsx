import { useEffect, useState } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  CheckCircle2,
  Edit,
  Home,
  LocateFixed,
  MapPin,
  Phone,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import BottomNav from "@/components/BottomNav";
import { useToast } from "@/hooks/use-toast";
import { ApiError, apiJson } from "@/lib/api";

const NotificationBridge = registerPlugin<{ openAppSettings(): Promise<void> }>("NotificationBridge");

type Address = {
  _id?: string;
  user_id: string;
  name: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  landmark: string;
  lat?: number | null;
  lng?: number | null;
  is_default: boolean;
};

const emptyAddress: Address = {
  user_id: "",
  name: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  landmark: "",
  lat: null,
  lng: null,
  is_default: false,
};

export default function SavedAddresses() {
  const navigate = useNavigate();
  const { user, refreshSession } = useAuth();
  const { toast } = useToast();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [addressesError, setAddressesError] = useState<string | null>(null);
  const [form, setForm] = useState<Address>(emptyAddress);
  const [editingId, setEditingId] = useState<string | null>(null);

  const loadAddresses = async () => {
    if (!user?.id) {
      setAddressesLoading(false);
      return;
    }

    setAddressesLoading(true);
    setAddressesError(null);
    try {
      const data = await apiJson<unknown>("/addresses");
      if (!Array.isArray(data)) {
        throw new Error("The saved-address API returned an unexpected response.");
      }
      setAddresses(data as Address[]);
    } catch (error) {
      console.error("Unable to load saved addresses:", error);
      setAddressesError(error instanceof Error ? error.message : "Unable to load saved addresses.");
      // A cached profile must not be treated as an active session. Verify it
      // with the backend when the protected address request is unauthorized.
      if (error instanceof ApiError && error.status === 401) {
        await refreshSession();
      }
    } finally {
      setAddressesLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        user_id: user.id,
        name: user.name,
        phone: user.phone || "",
      }));

      loadAddresses();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const useCurrentLocation = async () => {
    try {
      if (Capacitor.isNativePlatform()) {
        let permission = await Geolocation.checkPermissions();
        if (permission.location !== "granted") {
          if (permission.location === "prompt" || permission.location === "prompt-with-rationale") {
            permission = await Geolocation.requestPermissions();
          }
          if (permission.location !== "granted") {
            toast({
              title: "Location permission is required for current-location address",
              description: "You can still enter your delivery address manually.",
              variant: "destructive",
            });
            await NotificationBridge.openAppSettings();
            return;
          }
        }
        const position = await Geolocation.getCurrentPosition({ enableHighAccuracy: true });
        setForm((prev) => ({ ...prev, lat: position.coords.latitude, lng: position.coords.longitude }));
      } else {
        if (!navigator.geolocation) throw new Error("Location is not supported by this browser.");
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 15000 });
        });
        setForm((prev) => ({ ...prev, lat: position.coords.latitude, lng: position.coords.longitude }));
      }
      toast({ title: "Location captured" });
    } catch (error) {
      toast({
        title: error instanceof Error ? error.message : "Unable to get your current location.",
        description: "You can still enter your delivery address manually.",
        variant: "destructive",
      });
    }
  };

  const saveAddress = async () => {
    if (!user?.id) {
      navigate("/login");
      return;
    }

    const payload = {
      label: "Home",
      name: form.name,
      phone: form.phone,
      address: form.address,
      city: form.city,
      state: form.state || "Telangana",
      pincode: form.pincode,
      landmark: form.landmark,
      lat: form.lat ?? null,
      lng: form.lng ?? null,
      is_default: form.is_default,
    };

    try {
      const saved = await apiJson<Address>(
        editingId ? `/addresses/${editingId}` : "/addresses",
        {
          method: editingId ? "PUT" : "POST",
          body: JSON.stringify(payload),
        },
      );
      if (!saved?._id) throw new Error("The server did not return the saved address.");
    } catch (error) {
      toast({
        title: error instanceof Error ? error.message : "Failed to save address",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: editingId ? "Address updated" : "Address saved",
    });

    setForm({
      ...emptyAddress,
      user_id: user.id,
      name: user.name,
      phone: user.phone || "",
    });

    setEditingId(null);
    await loadAddresses();
  };

  const editAddress = (address: Address) => {
    setForm(address);
    setEditingId(address._id || null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteAddress = async (id?: string) => {
    if (!id) return;

    try {
      await apiJson(`/addresses/${id}`, { method: "DELETE" });
    } catch (error) {
      toast({
        title: error instanceof Error ? error.message : "Address could not be deleted",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Address deleted",
    });

    await loadAddresses();
  };

  const cancelEdit = () => {
    if (!user) return;

    setEditingId(null);
    setForm({
      ...emptyAddress,
      user_id: user.id,
      name: user.name,
      phone: user.phone || "",
    });
  };

  if (!user) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#f8f7f1] px-6 pb-28 text-center">
        <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-[2rem] border border-white bg-white/80 text-[#39764d] shadow-[0_18px_50px_rgba(42,73,52,0.10)]">
          <MapPin className="h-10 w-10" />
        </div>

        <h2 className="mt-5 font-display text-3xl font-bold text-[#293a30]">
          Login required
        </h2>

        <p className="mt-2 text-sm text-[#7b857d]">
          Login to manage your saved delivery addresses.
        </p>

        <button
          type="button"
          onClick={() => navigate("/login")}
          className="mt-6 min-h-[50px] rounded-2xl bg-[#1f5b3a] px-8 font-semibold text-white"
        >
          Login
        </button>

        <BottomNav />
      </div>
    );
  }

  const inputClass =
    "min-h-[52px] w-full rounded-2xl border border-[#dfe5de] bg-[#fbfcf9] px-4 text-sm text-[#293a30] outline-none transition focus:border-[#78a183] focus:ring-4 focus:ring-[#78a183]/10";

  return (
    <div className="min-h-screen bg-[#f8f7f1] pb-28">
      {/* HEADER */}
      <header className="gradient-brand safe-top relative overflow-hidden rounded-b-[2rem] px-4 pb-6 pt-3">
        <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-[#e5c66f]/15 blur-2xl" />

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
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#e5c877]">
              Delivery locations
            </p>
            <h1 className="font-display text-2xl font-bold text-white">
              Saved Addresses
            </h1>
          </div>

          <div className="ml-auto rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-semibold text-white/80 backdrop-blur-xl">
            {addresses.length} saved
          </div>
        </div>
      </header>

      <main className="px-4 pt-5">
        {/* FORM */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-[1.8rem] border border-white bg-white/88 p-4 shadow-[0_14px_40px_rgba(38,72,50,0.07)]"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#edf4ec] text-[#39764d]">
              {editingId ? (
                <Edit className="h-5 w-5" />
              ) : (
                <Plus className="h-5 w-5" />
              )}
            </div>

            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#b57d26]">
                {editingId ? "Update location" : "New location"}
              </p>
              <h2 className="font-display text-xl font-bold text-[#2b3d32]">
                {editingId ? "Edit Address" : "Add New Address"}
              </h2>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <input
              className={inputClass}
              placeholder="Full Name"
              value={form.name}
              onChange={(e) =>
                setForm({ ...form, name: e.target.value })
              }
            />

            <input
              className={inputClass}
              placeholder="Phone Number"
              value={form.phone}
              onChange={(e) =>
                setForm({ ...form, phone: e.target.value })
              }
            />

            <input
              className={inputClass}
              placeholder="Full Address"
              value={form.address}
              onChange={(e) =>
                setForm({ ...form, address: e.target.value })
              }
            />

            <div className="grid grid-cols-2 gap-3">
              <input
                className={inputClass}
                placeholder="City"
                value={form.city}
                onChange={(e) =>
                  setForm({ ...form, city: e.target.value })
                }
              />

              <input
                className={inputClass}
                placeholder="State"
                value={form.state}
                onChange={(e) =>
                  setForm({ ...form, state: e.target.value })
                }
              />
            </div>

            <input
              className={inputClass}
              placeholder="Pincode"
              inputMode="numeric"
              maxLength={6}
              value={form.pincode}
              onChange={(e) =>
                setForm({
                  ...form,
                  pincode: e.target.value.replace(/\D/g, ""),
                })
              }
            />

            <input
              className={inputClass}
              placeholder="Landmark (optional)"
              value={form.landmark}
              onChange={(e) =>
                setForm({ ...form, landmark: e.target.value })
              }
            />

            <button
              type="button"
              onClick={useCurrentLocation}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-[#dce5db] bg-[#edf4ea] font-semibold text-[#39764d]"
            >
              <LocateFixed className="h-4 w-4" />
              Use Current Location
            </button>

            {form.lat !== null &&
              form.lat !== undefined &&
              form.lng !== null &&
              form.lng !== undefined && (
                <div className="rounded-xl bg-[#f6f8f4] px-3 py-2 text-[10px] text-[#758078]">
                  Location: {form.lat.toFixed(4)}, {form.lng.toFixed(4)}
                </div>
              )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void saveAddress()}
                className="flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#1f5b3a] font-semibold text-white shadow-[0_12px_26px_rgba(31,91,58,0.18)]"
              >
                {editingId ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Update Address
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    Save Address
                  </>
                )}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="min-h-[52px] rounded-2xl border border-[#dfe5de] bg-white px-5 text-sm font-semibold text-[#617067]"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </motion.section>

        {/* SAVED LIST */}
        <section className="mt-6">
          <div className="mb-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b57d26]">
              Your locations
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#293a30]">
              Saved delivery addresses
            </h2>
          </div>

          {addressesLoading ? (
            <div className="rounded-[1.6rem] border border-[#e2e8e0] bg-white/75 p-8 text-center text-sm text-[#68766d]">
              Loading your saved addresses…
            </div>
          ) : addressesError ? (
            <div className="rounded-[1.6rem] border border-[#e2e8e0] bg-white/75 p-6 text-center">
              <p className="text-sm font-semibold text-[#31453a]">Could not load saved addresses</p>
              <p className="mt-2 break-words text-xs text-[#7b857d]">{addressesError}</p>
              <button
                type="button"
                onClick={() => void loadAddresses()}
                className="mt-4 min-h-[44px] rounded-xl bg-[#1f5b3a] px-5 text-sm font-semibold text-white"
              >
                Try Again
              </button>
            </div>
          ) : addresses.length === 0 ? (
            <div className="rounded-[1.6rem] border border-dashed border-[#d9e1d8] bg-white/65 p-8 text-center">
              <MapPin className="mx-auto h-8 w-8 text-[#8da196]" />
              <p className="mt-3 text-sm font-semibold text-[#31453a]">
                No saved addresses yet
              </p>
              <p className="mt-1 text-[10px] text-[#879089]">
                Add your first delivery address above.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {addresses.map((address, index) => (
                <motion.article
                  key={address._id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index * 0.05, 0.2) }}
                  className="rounded-[1.6rem] border border-white bg-white/88 p-4 shadow-[0_12px_35px_rgba(38,72,50,0.06)]"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#edf4ec] text-[#39764d]">
                      <Home className="h-5 w-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-display text-lg font-bold text-[#2b3d32]">
                          {address.name}
                        </p>

                        {address.is_default && (
                          <span className="rounded-full bg-[#edf4ec] px-2 py-1 text-[8px] font-bold uppercase tracking-wider text-[#39764d]">
                            Default
                          </span>
                        )}
                      </div>

                      <p className="mt-1 flex items-center gap-1.5 text-[10px] text-[#7d877f]">
                        <Phone className="h-3.5 w-3.5 text-[#39764d]" />
                        {address.phone}
                      </p>

                      <p className="mt-3 text-xs leading-5 text-[#67736b]">
                        {address.address}, {address.city},{" "}
                        {address.state} - {address.pincode}
                      </p>

                      {address.landmark && (
                        <p className="mt-1 text-[10px] text-[#8a938d]">
                          Landmark: {address.landmark}
                        </p>
                      )}

                      {address.lat != null && address.lng != null && (
                        <p className="mt-1 flex items-center gap-1 text-[9px] text-[#8a938d]">
                          <LocateFixed className="h-3 w-3" />
                          Live location saved
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => editAddress(address)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#edf4ec] text-[#39764d]"
                      >
                        <Edit className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => void deleteAddress(address._id)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </section>
      </main>

      <BottomNav />
    </div>
  );
}




