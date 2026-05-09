import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, MapPin, Trash2, Edit, LocateFixed } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import BottomNav from "@/components/BottomNav";
import { useToast } from "@/hooks/use-toast";

type Address = {
  _id?: string;
  user_id: string;
  name: string;
  phone: string;
  house: string;
  street: string;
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
  house: "",
  street: "",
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
  const { user } = useAuth();
  const { toast } = useToast();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [form, setForm] = useState<Address>(emptyAddress);
  const [editingId, setEditingId] = useState<string | null>(null);

  const API = import.meta.env.VITE_API_URL;

  const loadAddresses = async () => {
    if (!user?.id) return;

    const res = await fetch(`${API}/addresses/${user.id}`);
    const data = await res.json();

    setAddresses(data.addresses || []);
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

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast({
        title: "Location not supported",
        variant: "destructive",
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        }));

        toast({
          title: "Location captured 📍",
        });
      },
      () => {
        toast({
          title: "Location permission denied",
          variant: "destructive",
        });
      }
    );
  };

  const saveAddress = async () => {
    if (!user?.id) {
      navigate("/login");
      return;
    }

    const payload = {
      ...form,
      user_id: user.id,
    };

    const url = editingId
      ? `${API}/addresses/${editingId}`
      : `${API}/addresses/`;

    const method = editingId ? "PUT" : "POST";

    const res = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      toast({
        title: "Failed to save address",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: editingId ? "Address updated ✅" : "Address saved ✅",
    });

    setForm({
      ...emptyAddress,
      user_id: user.id,
      name: user.name,
      phone: user.phone || "",
    });

    setEditingId(null);
    loadAddresses();
  };

  const editAddress = (address: Address) => {
    setForm(address);
    setEditingId(address._id || null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteAddress = async (id?: string) => {
    if (!id) return;

    await fetch(`${API}/addresses/${id}`, {
      method: "DELETE",
    });

    toast({
      title: "Address deleted",
    });

    loadAddresses();
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6 pb-20">
        <MapPin size={70} className="text-muted-foreground/40" />
        <h2 className="text-xl font-bold mt-4">Login required</h2>
        <button
          onClick={() => navigate("/login")}
          className="mt-5 gradient-golden px-8 py-3 rounded-xl font-bold"
        >
          Login
        </button>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="gradient-brand px-4 pt-3 pb-6 safe-top">
        <button onClick={() => navigate(-1)} className="p-1">
          <ArrowLeft size={22} style={{ color: "hsl(40 100% 97%)" }} />
        </button>

        <h1
          className="text-xl font-bold mt-4"
          style={{ color: "hsl(40 100% 97%)" }}
        >
          Saved Addresses
        </h1>

        <p className="text-sm mt-1" style={{ color: "hsl(38 60% 80%)" }}>
          Add delivery addresses for your orders
        </p>
      </div>

      <div className="px-4 -mt-3 space-y-4">
        <div className="bg-card rounded-2xl p-4 border border-border shadow-sm space-y-3">
          <h2 className="font-bold text-foreground">
            {editingId ? "Edit Address" : "Add New Address"}
          </h2>

          <input
            className="w-full px-4 py-3 rounded-xl border bg-background"
            placeholder="Full Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />

          <input
            className="w-full px-4 py-3 rounded-xl border bg-background"
            placeholder="Phone Number"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />

          <input
            className="w-full px-4 py-3 rounded-xl border bg-background"
            placeholder="House / Flat No"
            value={form.house}
            onChange={(e) => setForm({ ...form, house: e.target.value })}
          />

          <input
            className="w-full px-4 py-3 rounded-xl border bg-background"
            placeholder="Street / Area"
            value={form.street}
            onChange={(e) => setForm({ ...form, street: e.target.value })}
          />

          <div className="grid grid-cols-2 gap-3">
            <input
              className="px-4 py-3 rounded-xl border bg-background"
              placeholder="City"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />

            <input
              className="px-4 py-3 rounded-xl border bg-background"
              placeholder="State"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
            />
          </div>

          <input
            className="w-full px-4 py-3 rounded-xl border bg-background"
            placeholder="Pincode"
            value={form.pincode}
            onChange={(e) => setForm({ ...form, pincode: e.target.value })}
          />

          <input
            className="w-full px-4 py-3 rounded-xl border bg-background"
            placeholder="Landmark optional"
            value={form.landmark}
            onChange={(e) => setForm({ ...form, landmark: e.target.value })}
          />

          <button
            type="button"
            onClick={useCurrentLocation}
            className="w-full bg-secondary rounded-xl py-3 font-semibold flex items-center justify-center gap-2"
          >
            <LocateFixed size={18} />
            Use Current Location
          </button>

          {form.lat && form.lng && (
            <p className="text-xs text-muted-foreground">
              Location saved: {form.lat.toFixed(4)}, {form.lng.toFixed(4)}
            </p>
          )}

          <button
            onClick={saveAddress}
            className="w-full gradient-golden rounded-xl py-3 font-bold"
          >
            {editingId ? "Update Address" : "Save Address"}
          </button>
        </div>

        {addresses.map((address) => (
          <div
            key={address._id}
            className="bg-card rounded-2xl p-4 border border-border shadow-sm"
          >
            <div className="flex justify-between gap-3">
              <div>
                <p className="font-bold">{address.name}</p>
                <p className="text-sm text-muted-foreground">
                  {address.phone}
                </p>
                <p className="text-sm mt-2">
                  {address.house}, {address.street}, {address.city},{" "}
                  {address.state} - {address.pincode}
                </p>
                {address.landmark && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Landmark: {address.landmark}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <button
                  onClick={() => editAddress(address)}
                  className="p-2 rounded-lg bg-secondary"
                >
                  <Edit size={16} />
                </button>

                <button
                  onClick={() => deleteAddress(address._id)}
                  className="p-2 rounded-lg bg-destructive/10 text-destructive"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <BottomNav />
    </div>
  );
}