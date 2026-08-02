import { useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { ArrowLeft, User, ShoppingBag, MapPin, LogOut, Shield, Phone, Mail, ChevronRight } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import BottomNav from '@/components/BottomNav';

export default function Profile() {
  const navigate = useNavigate();
  const { user, logout, orders, isAdmin } = useAuth();

  if (!user) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6 pb-20">
        <User size={80} className="text-muted-foreground/30" />
        <h2 className="text-xl font-bold text-foreground mt-4">Login to your account</h2>
        <p className="text-sm text-muted-foreground mt-2 text-center">View orders, manage profile and more</p>
        <div className="flex gap-3 mt-6">
          <button onClick={() => navigate('/login')} className="gradient-golden text-accent-foreground font-bold px-8 py-3 rounded-xl">Login</button>
          <button onClick={() => navigate('/signup')} className="bg-secondary text-secondary-foreground font-bold px-8 py-3 rounded-xl">Sign Up</button>
        </div>
        <BottomNav />
      </div>
    );
  }

  const menuItems = [
    { icon: ShoppingBag, label: 'My Orders', sub: `${orders.length} orders`, path: '/orders' },
    { icon: MapPin, label: 'Saved Addresses', sub: 'Home, Work & Other addresses', path: '/addresses' },
    { icon: Phone, label: 'Contact Us', sub: '+91 6300787801', path: '/contact' },
    ...(isAdmin ? [{ icon: Shield, label: 'Admin Panel', sub: 'Manage store', path: '/admin' }] : []),
  ];

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="gradient-brand px-4 pt-3 pb-6 safe-top">
        <h1 className="text-lg font-bold" style={{ color: 'hsl(40 100% 97%)' }}>Profile</h1>
        <div className="mt-4 flex items-center gap-4">
          <div className="w-16 h-16 rounded-full gradient-golden flex items-center justify-center text-accent-foreground text-2xl font-bold">
            {user.name.charAt(0)}
          </div>
          <div>
            <h2 className="text-lg font-bold" style={{ color: 'hsl(40 100% 97%)' }}>{user.name}</h2>
            <p className="text-xs flex items-center gap-1" style={{ color: 'hsl(38 60% 80%)' }}>
              <Mail size={12} /> {user.email}
            </p>
            <p className="text-xs flex items-center gap-1 mt-0.5" style={{ color: 'hsl(38 60% 80%)' }}>
              <Phone size={12} /> {user.phone}
            </p>
          </div>
        </div>
      </div>

      <div className="px-4 py-4 space-y-2">
        {menuItems.map(item => (
          <button
            key={item.label}
            onClick={() => navigate(item.path)}
            className="w-full bg-card rounded-xl p-4 border border-border flex items-center gap-3 active:scale-[0.98] transition-transform"
          >
            <item.icon size={20} className="text-accent" />
            <div className="text-left flex-1">
              <p className="font-semibold text-sm text-foreground">{item.label}</p>
              <p className="text-xs text-muted-foreground">{item.sub}</p>
            </div>
            <ChevronRight size={16} className="text-muted-foreground" />
          </button>
        ))}

        <button
          onClick={() => { logout(); navigate('/'); }}
          className="w-full bg-card rounded-xl p-4 border border-destructive/20 flex items-center gap-3 mt-4"
        >
          <LogOut size={20} className="text-destructive" />
          <span className="font-semibold text-sm text-destructive">Logout</span>
        </button>
      </div>
      <BottomNav />
    </div>
  );
}
