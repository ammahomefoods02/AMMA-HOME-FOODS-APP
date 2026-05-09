import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Minus, Star } from 'lucide-react';
import type { Product } from '@/data/products';
import { useCart } from '@/context/CartContext';

interface ProductCardProps {
  product: Product;
  compact?: boolean;
}

export default function ProductCard({ product, compact }: ProductCardProps) {
  const navigate = useNavigate();
  const { addToCart, items, updateQuantity, removeFromCart } = useCart();
  const [selectedVariant] = useState(0);
  const variant = product.variants[selectedVariant];

  const cartItem = items.find(i => i.product.id === product.id && i.variant.weight === variant.weight);
  const qty = cartItem?.quantity || 0;

  if (compact) {
    return (
      <button
        onClick={() => navigate(`/product/${product.id}`)}
        className="flex flex-col items-center gap-2 w-[100px] shrink-0"
      >
        <div className="w-20 h-20 rounded-2xl overflow-hidden shadow-md">
          <img src={product.image} alt={product.name} className="w-full h-full object-cover" loading="lazy" />
        </div>
        <span className="text-xs font-medium text-foreground text-center leading-tight line-clamp-2">{product.name}</span>
        <span className="text-xs font-bold text-accent">₹{variant.price}</span>
      </button>
    );
  }

  return (
    <div className="bg-card rounded-2xl overflow-hidden shadow-sm border border-border animate-fade-in">
      <button onClick={() => navigate(`/product/${product.id}`)} className="w-full">
        <div className="relative h-40 overflow-hidden">
          <img src={product.image} alt={product.name} className="w-full h-full object-cover" loading="lazy" />
          {!product.isVeg && (
            <span className="absolute top-2 left-2 bg-destructive text-destructive-foreground text-[10px] font-bold px-2 py-0.5 rounded-full">
              Non-Veg
            </span>
          )}
          <div className="absolute top-2 right-2 bg-card/90 backdrop-blur-sm text-xs font-semibold px-2 py-0.5 rounded-full flex items-center gap-1">
            <Star size={10} className="fill-accent text-accent" />
            {product.rating}
          </div>
        </div>
      </button>
      <div className="p-3">
        <button onClick={() => navigate(`/product/${product.id}`)} className="text-left w-full">
          <h3 className="font-semibold text-sm text-foreground truncate">{product.name}</h3>
          <p className="text-xs text-muted-foreground">{product.subtitle}</p>
        </button>
        <div className="flex items-center justify-between mt-2">
          <span className="font-bold text-sm text-foreground">₹{variant.price}<span className="text-xs text-muted-foreground font-normal">/{variant.weight}</span></span>
          {qty === 0 ? (
            <button
              onClick={() => addToCart(product, variant)}
              className="gradient-golden text-accent-foreground text-xs font-bold px-4 py-1.5 rounded-lg active:scale-95 transition-transform"
            >
              ADD
            </button>
          ) : (
            <div className="flex items-center gap-2 bg-secondary rounded-lg">
              <button onClick={() => updateQuantity(product.id, variant.weight, qty - 1)} className="p-1.5 text-accent">
                <Minus size={14} />
              </button>
              <span className="text-sm font-bold text-foreground min-w-[16px] text-center">{qty}</span>
              <button onClick={() => addToCart(product, variant, 1)} className="p-1.5 text-accent">
                <Plus size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
