import { useNavigate } from 'react-router-dom';
import { MapPin, Star, ChevronRight, Flame } from 'lucide-react';
import { pickles, pindiVantalu } from '@/data/products';
import ProductCard from '@/components/ProductCard';
import BottomNav from '@/components/BottomNav';
import { useEffect, useState } from "react";
import { getUserLocation } from "@/utils/location.tsx";

const categories = [
  { id: 'pickles', name: 'Pickles', emoji: '🥒', path: '/pickles', count: pickles.length },
  { id: 'pindi', name: 'Pindi Vantalu', emoji: '🍘', path: '/pindi-vantalu', count: pindiVantalu.length },
];

export default function Home() {
  const navigate = useNavigate();

  const bestSellers = [
    ...pickles.slice(0, 3),
    ...pindiVantalu.slice(0, 2),
  ];

  const [locationText, setLocationText] = useState("Detecting location...");
  const [showLocationPopup, setShowLocationPopup] = useState(false);
  const [showLocationSheet, setShowLocationSheet] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);

useEffect(() => {
  const savedAddress = localStorage.getItem("selected_address");

  if (!savedAddress) {
    setShowLocationSheet(true);
  } else {
    try {
      const parsed = JSON.parse(savedAddress);
      setLocationText(parsed.text || "Saved location");
    } catch {
      setLocationText("Saved location");
    }
  }

  const storedAddresses = localStorage.getItem("saved_addresses");

  if (storedAddresses) {
    try {
      setSavedAddresses(JSON.parse(storedAddresses));
    } catch {
      setSavedAddresses([]);
    }
  }

  const loadLocation = async () => {
    try {
      const loc = await getUserLocation();
      setLocationText(`${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)}`);
    } catch {
      setLocationText("Enable location");
      setShowLocationSheet(true);
    }
  };

  loadLocation();
}, []);

  return (
    <div className="pb-20 bg-background min-h-screen">
      {/* Header */}
      <div className="gradient-brand px-4 pt-3 pb-6 safe-top">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin size={16} className="text-brand-golden" />
      <div>
         <p
           className="text-xs font-medium"
           style={{ color: 'hsl(38 60% 80%)' }}
         >
           Deliver to
         </p>

          <p
            className="text-sm font-bold"
            style={{ color: 'hsl(40 100% 97%)' }}
          >   
            {locationText}
          </p>
        </div>
          </div>
          <button onClick={() => navigate('/profile')} className="w-9 h-9 rounded-full overflow-hidden border-2" style={{ borderColor: 'hsl(38 90% 50%)' }}>
            <img src="/icon-192.png" alt="profile" className="w-full h-full object-cover" />
          </button>
        </div>

        {/* Search */}
        <button
          onClick={() => navigate('/search')}
          className="mt-4 w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-card/10 backdrop-blur-sm border border-border/20"
        >
          <span className="text-sm" style={{ color: 'hsl(38 60% 80%)' }}>Search pickles, snacks...</span>
        </button>

        {/* Banner */}
        <div className="mt-4 rounded-2xl overflow-hidden relative h-36">
          <img
            src="https://www.ammahomepickles.in/assets/hero-pickles-BoanxIPh.jpg"
            alt="Amma Home Pickles"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/60 to-transparent flex flex-col justify-center pl-4">
            <p className="text-xs font-medium" style={{ color: 'hsl(38 90% 70%)' }}>★ 4.9 Rated by 500+ customers</p>
            <h2 className="text-xl font-bold mt-1" style={{ color: 'hsl(40 100% 97%)' }}>Authentic<br/>Home Pickles</h2>
            <button
              onClick={() => navigate('/pickles')}
              className="mt-2 gradient-golden text-accent-foreground text-xs font-bold px-4 py-1.5 rounded-lg w-fit active:scale-95 transition-transform"
            >
              Shop Now
            </button>
          </div>
        </div>
      </div>

      {/* Categories */}
      <div className="px-4 mt-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-foreground">Categories</h2>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => navigate(cat.path)}
              className="bg-card rounded-2xl p-4 border border-border flex items-center gap-3 active:scale-95 transition-transform"
            >
              <span className="text-3xl">{cat.emoji}</span>
              <div className="text-left">
                <p className="font-semibold text-sm text-foreground">{cat.name}</p>
                <p className="text-xs text-muted-foreground">{cat.count} items</p>
              </div>
              <ChevronRight size={16} className="text-muted-foreground ml-auto" />
            </button>
          ))}
        </div>
      </div>

      {/* Best Sellers */}
      <div className="px-4 mt-6">
        <div className="flex items-center gap-2 mb-3">
          <Flame size={20} className="text-brand-orange" />
          <h2 className="text-lg font-bold text-foreground">Best Sellers</h2>
        </div>
        <div className="flex gap-3 overflow-x-auto hide-scrollbar pb-2">
          {bestSellers.map(p => (
            <div key={p.id} className="min-w-[160px]">
              <ProductCard product={p} />
            </div>
          ))}
        </div>
      </div>

      {/* Pickles Section */}
      <div className="px-4 mt-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-foreground">🥒 Pickles</h2>
          <button onClick={() => navigate('/pickles')} className="text-xs font-semibold text-accent">View All</button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {pickles.slice(0, 4).map(p => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </div>

      {/* Pindi Vantalu Section */}
      <div className="px-4 mt-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-foreground">🍘 Pindi Vantalu</h2>
          <button onClick={() => navigate('/pindi-vantalu')} className="text-xs font-semibold text-accent">View All</button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {pindiVantalu.slice(0, 4).map(p => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </div>

      {/* Quality badges */}
      <div className="px-4 mt-6 mb-4">
        <div className="bg-brand-cream rounded-2xl p-4 grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="text-2xl">🌿</p>
            <p className="text-xs font-semibold text-foreground mt-1">100% Natural</p>
          </div>
          <div>
            <p className="text-2xl">🛡️</p>
            <p className="text-xs font-semibold text-foreground mt-1">Hygiene Certified</p>
          </div>
          <div>
            <p className="text-2xl">⭐</p>
            <p className="text-xs font-semibold text-foreground mt-1">Premium Quality</p>
          </div>
        </div>
      </div>
      {showLocationPopup && (
  <div className="fixed inset-0 bg-black/40 z-50 flex items-end">
    
    <div className="bg-card w-full rounded-t-3xl p-5 animate-slide-up">

      <div className="flex items-center justify-between">
        <h2 className="font-bold text-lg">
          Select Delivery Location
        </h2>

        <button
          onClick={() => setShowLocationPopup(false)}
          className="text-xl"
        >
          ×
        </button>
      </div>

      <button
        onClick={async () => {
          try {

            const loc = await getUserLocation();

            localStorage.setItem(
              "selected_address",
              JSON.stringify(loc)
            );

            setLocationText(
              `${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)}`
            );

            setShowLocationPopup(false);

          } catch {
            alert("Location permission denied");
          }
        }}
        className="w-full mt-4 gradient-golden text-accent-foreground font-bold py-3 rounded-xl"
      >
        Enable Current Location
      </button>

      <button
        onClick={() => navigate("/addresses")}
        className="w-full mt-3 bg-secondary py-3 rounded-xl font-semibold"
      >
        Choose Saved Address
      </button>

    </div>
  </div>
)}
      {showLocationSheet && (
  <div className="fixed inset-0 z-50 bg-black/50 flex items-end">
    <div className="w-full bg-background rounded-t-3xl p-4 animate-slide-up">

      <button
        onClick={() => setShowLocationSheet(false)}
        className="mx-auto mb-4 w-10 h-10 rounded-full bg-muted flex items-center justify-center"
      >
        ×
      </button>

      <div className="bg-card rounded-2xl p-4 flex items-center justify-between mb-4">
        <div>
          <p className="font-bold text-sm">Device location not enabled</p>
          <p className="text-xs text-muted-foreground">
            Enable your device location for a better delivery experience
          </p>
        </div>

        <button
          onClick={async () => {
            try {
              const loc = await getUserLocation();
              setLocationText(`${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)}`);
              setShowLocationSheet(false);
            } catch {
              alert("Location permission denied");
            }
          }}
          className="bg-red-500 text-white px-4 py-2 rounded-xl text-sm font-bold"
        >
          Enable
        </button>
      </div>

      <div className="flex items-center justify-between mb-3">
        <p className="font-bold text-sm">Select a saved address</p>
        <button
          onClick={() => navigate("/addresses")}
          className="text-xs text-red-500 font-semibold"
        >
          See all
        </button>
      </div>

      {savedAddresses.length > 0 ? (
        savedAddresses.slice(0, 2).map((a, index) => (
          <button
            key={index}
            onClick={() => {
              setLocationText(`${a.house}, ${a.street}`);
              setShowLocationSheet(false);
            }}
            className="w-full bg-card rounded-xl p-4 mb-3 text-left"
          >
            <p className="font-semibold text-sm">
              {a.is_default ? "Home" : "Saved Address"}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {a.house}, {a.street}, {a.city}
            </p>
          </button>
        ))
      ) : (
        <p className="text-xs text-muted-foreground mb-3">
          No saved addresses yet
        </p>
      )}

      <button
        onClick={() => navigate("/addresses")}
        className="w-full bg-card rounded-xl p-4 text-left text-muted-foreground text-sm"
      >
        🔍 Search location manually
      </button>
    </div>
  </div>
)}

      <BottomNav />
    </div>
  );
}
