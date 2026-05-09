import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Package, ShoppingBag, Users, TrendingUp, ChevronRight, Eye } from 'lucide-react';
import { useAuth, type Order } from '@/context/AuthContext';
import { allProducts } from '@/data/products';

export default function Admin() {
  const navigate = useNavigate();
  const { isAdmin, orders } = useAuth();
  const [tab, setTab] = useState<'overview' | 'orders' | 'products'>('overview');

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6">
        <h2 className="text-xl font-bold text-foreground">Access Denied</h2>
        <p className="text-sm text-muted-foreground mt-2">Admin access only</p>
        <button onClick={() => navigate('/')} className="mt-4 gradient-golden text-accent-foreground font-bold px-8 py-3 rounded-xl">Go Home</button>
      </div>
    );
  }

  const totalRevenue = orders.reduce((s, o) => s + o.total, 0);

  return (
    <div className="min-h-screen bg-background pb-8">
      <div className="gradient-brand px-4 pt-3 pb-4 safe-top flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-1"><ArrowLeft size={22} style={{ color: 'hsl(40 100% 97%)' }} /></button>
        <h1 className="text-lg font-bold" style={{ color: 'hsl(40 100% 97%)' }}>Admin Panel</h1>
      </div>

      {/* Tabs */}
      <div className="px-4 py-3 flex gap-2">
        {(['overview', 'orders', 'products'] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold capitalize transition-colors ${
              tab === t ? 'gradient-golden text-accent-foreground' : 'bg-secondary text-secondary-foreground'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="px-4">
        {tab === 'overview' && (
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-card rounded-2xl p-4 border border-border">
              <TrendingUp size={24} className="text-success" />
              <p className="text-2xl font-bold text-foreground mt-2">₹{totalRevenue}</p>
              <p className="text-xs text-muted-foreground">Total Revenue</p>
            </div>
            <div className="bg-card rounded-2xl p-4 border border-border">
              <ShoppingBag size={24} className="text-accent" />
              <p className="text-2xl font-bold text-foreground mt-2">{orders.length}</p>
              <p className="text-xs text-muted-foreground">Total Orders</p>
            </div>
            <div className="bg-card rounded-2xl p-4 border border-border">
              <Package size={24} className="text-brand-orange" />
              <p className="text-2xl font-bold text-foreground mt-2">{allProducts.length}</p>
              <p className="text-xs text-muted-foreground">Products</p>
            </div>
            <div className="bg-card rounded-2xl p-4 border border-border">
              <Users size={24} className="text-primary" />
              <p className="text-2xl font-bold text-foreground mt-2">{JSON.parse(localStorage.getItem('amma-users') || '[]').length}</p>
              <p className="text-xs text-muted-foreground">Users</p>
            </div>
          </div>
        )}

        {tab === 'orders' && (
          <div className="space-y-3">
            {orders.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No orders yet</p>
            ) : (
              orders.map(order => (
                <div key={order.id} className="bg-card rounded-2xl p-4 border border-border">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-bold text-sm text-foreground">{order.id}</p>
                      <p className="text-xs text-muted-foreground">{new Date(order.date).toLocaleString()}</p>
                    </div>
                    <span className="text-xs font-bold px-2 py-1 rounded-full bg-accent/10 text-accent capitalize">{order.status}</span>
                  </div>
                  <div className="mt-2 space-y-1">
                    {order.items.map((item, i) => (
                      <p key={i} className="text-xs text-muted-foreground">{item.name} ({item.weight}) x{item.quantity} — ₹{item.price * item.quantity}</p>
                    ))}
                  </div>
                  <div className="mt-2 pt-2 border-t border-border flex justify-between">
                    <span className="text-xs text-muted-foreground">{order.paymentMethod === 'cod' ? 'COD' : 'Online'} • {order.address.substring(0, 30)}...</span>
                    <span className="font-bold text-sm text-foreground">₹{order.total}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'products' && (
          <div className="space-y-2">
            {allProducts.map(p => (
              <div key={p.id} className="bg-card rounded-xl p-3 border border-border flex items-center gap-3">
                <img src={p.image} alt={p.name} className="w-12 h-12 rounded-lg object-cover" loading="lazy" />
                <div className="flex-1">
                  <p className="font-semibold text-sm text-foreground">{p.name}</p>
                  <p className="text-xs text-muted-foreground">{p.category} • ₹{p.variants[0].price}/{p.variants[0].weight}</p>
                </div>
                <button onClick={() => navigate(`/product/${p.id}`)} className="text-muted-foreground"><Eye size={16} /></button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
