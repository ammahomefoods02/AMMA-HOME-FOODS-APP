import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, Trash2, ShoppingBag } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import BottomNav from '@/components/BottomNav';

export default function Cart() {
  const { items, updateQuantity, removeFromCart, totalPrice, totalItems, clearCart } = useCart();
  const navigate = useNavigate();

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6 pb-20">
        <ShoppingBag size={80} className="text-muted-foreground/30" />
        <h2 className="text-xl font-bold text-foreground mt-4">Your cart is empty</h2>
        <p className="text-sm text-muted-foreground mt-2 text-center">Add some delicious pickles and snacks!</p>
        <button
          onClick={() => navigate('/menu')}
          className="mt-6 gradient-golden text-accent-foreground font-bold px-8 py-3 rounded-xl active:scale-95 transition-transform"
        >
          Browse Menu
        </button>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-44">
      <div className="gradient-brand px-4 pt-3 pb-4 safe-top flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-1">
          <ArrowLeft size={22} style={{ color: 'hsl(40 100% 97%)' }} />
        </button>
        <h1 className="text-lg font-bold" style={{ color: 'hsl(40 100% 97%)' }}>Cart ({totalItems})</h1>
      </div>

      <div className="px-4 py-4 space-y-3">
        {items.map(item => (
          <div key={`${item.product.id}-${item.variant.weight}`} className="bg-card rounded-2xl p-3 border border-border flex gap-3 animate-fade-in">
            <img src={item.product.image} alt={item.product.name} className="w-20 h-20 rounded-xl object-cover" loading="lazy" />
            <div className="flex-1">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-semibold text-sm text-foreground">{item.product.name}</h3>
                  <p className="text-xs text-muted-foreground">{item.variant.weight}</p>
                </div>
                <button onClick={() => removeFromCart(item.product.id, item.variant.weight)} className="text-destructive p-1">
                  <Trash2 size={16} />
                </button>
              </div>
              <div className="flex items-center justify-between mt-2">
                <span className="font-bold text-sm text-foreground">₹{item.variant.price * item.quantity}</span>
                <div className="flex items-center gap-2 bg-secondary rounded-lg">
                  <button onClick={() => updateQuantity(item.product.id, item.variant.weight, item.quantity - 1)} className="p-1.5 text-accent">
                    <Minus size={14} />
                  </button>
                  <span className="text-sm font-bold text-foreground min-w-[16px] text-center">{item.quantity}</span>
                  <button onClick={() => updateQuantity(item.product.id, item.variant.weight, item.quantity + 1)} className="p-1.5 text-accent">
                    <Plus size={14} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Bill */}
      <div className="px-4">
        <div className="bg-card rounded-2xl p-4 border border-border space-y-2">
          <h3 className="font-bold text-sm text-foreground mb-3">Bill Details</h3>
          <div className="flex justify-between text-sm"><span className="text-muted-foreground">Item Total</span><span className="text-foreground font-medium">₹{totalPrice}</span></div>
          <div className="flex justify-between text-sm"><span className="text-muted-foreground">Delivery</span><span className="text-success font-medium">FREE</span></div>
          <div className="border-t border-border pt-2 mt-2 flex justify-between text-base"><span className="font-bold text-foreground">Grand Total</span><span className="font-bold text-foreground">₹{totalPrice}</span></div>
        </div>
      </div>

      {/* Checkout Bar */}
      <div className="fixed bottom-16 left-0 right-0 bg-card border-t border-border px-4 py-3 safe-bottom">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">{totalItems} item{totalItems > 1 ? 's' : ''}</p>
            <p className="text-xl font-bold text-foreground">₹{totalPrice}</p>
          </div>
          <button
            onClick={() => navigate('/checkout')}
            className="gradient-golden text-accent-foreground font-bold px-8 py-3 rounded-xl active:scale-95 transition-transform"
          >
            Checkout →
          </button>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
