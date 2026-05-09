import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Star, Plus, Minus, ShoppingCart, Heart } from 'lucide-react';
import { getProductById } from '@/data/products';
import { useCart } from '@/context/CartContext';

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart, items, updateQuantity } = useCart();
  const product = getProductById(id || '');
  const [selectedVariant, setSelectedVariant] = useState(0);
  const [liked, setLiked] = useState(false);

  if (!product) return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Product not found</div>;

  const variant = product.variants[selectedVariant];
  const cartItem = items.find(i => i.product.id === product.id && i.variant.weight === variant.weight);
  const qty = cartItem?.quantity || 0;

  return (
    <div className="bg-background min-h-screen pb-24">
      {/* Image */}
      <div className="relative h-72">
        <img src={product.image} alt={product.name} className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 to-transparent" />
        <button onClick={() => navigate(-1)} className="absolute top-4 left-4 safe-top w-9 h-9 rounded-full bg-card/80 backdrop-blur-sm flex items-center justify-center">
          <ArrowLeft size={18} className="text-foreground" />
        </button>
        <button onClick={() => setLiked(!liked)} className="absolute top-4 right-4 safe-top w-9 h-9 rounded-full bg-card/80 backdrop-blur-sm flex items-center justify-center">
          <Heart size={18} className={liked ? 'fill-destructive text-destructive' : 'text-foreground'} />
        </button>
        {!product.isVeg && (
          <span className="absolute bottom-4 left-4 bg-destructive text-destructive-foreground text-xs font-bold px-3 py-1 rounded-full">Non-Veg</span>
        )}
      </div>

      <div className="px-4 pt-4">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground">{product.name}</h1>
            <p className="text-sm text-muted-foreground">{product.subtitle}</p>
          </div>
          <div className="flex items-center gap-1 bg-success text-success-foreground px-2 py-0.5 rounded-lg">
            <Star size={12} className="fill-current" />
            <span className="text-xs font-bold">{product.rating}</span>
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-1">{product.reviews} reviews</p>
        <p className="text-sm text-muted-foreground mt-3 leading-relaxed">{product.description}</p>

        {/* Tags */}
        <div className="flex gap-2 mt-3 flex-wrap">
          {product.tags.map(tag => (
            <span key={tag} className="text-xs bg-secondary text-secondary-foreground px-3 py-1 rounded-full font-medium">{tag}</span>
          ))}
        </div>

        {/* Variants */}
        <div className="mt-5">
          <h3 className="text-sm font-semibold text-foreground mb-2">Select Size</h3>
          <div className="flex gap-2">
            {product.variants.map((v, i) => (
              <button
                key={v.weight}
                onClick={() => setSelectedVariant(i)}
                className={`flex-1 py-3 rounded-xl border-2 text-center transition-all ${
                  i === selectedVariant
                    ? 'border-accent bg-brand-cream'
                    : 'border-border bg-card'
                }`}
              >
                <p className="text-xs text-muted-foreground">{v.weight}</p>
                <p className="text-sm font-bold text-foreground mt-0.5">₹{v.price}</p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-card border-t border-border px-4 py-3 safe-bottom">
        <div className="flex items-center gap-4 max-w-md mx-auto">
          <div>
            <p className="text-xs text-muted-foreground">{variant.weight}</p>
            <p className="text-xl font-bold text-foreground">₹{variant.price}</p>
          </div>
          <div className="flex-1">
            {qty === 0 ? (
              <button
                onClick={() => addToCart(product, variant)}
                className="w-full gradient-golden text-accent-foreground font-bold py-3 rounded-xl flex items-center justify-center gap-2 active:scale-95 transition-transform"
              >
                <ShoppingCart size={18} />
                Add to Cart
              </button>
            ) : (
              <div className="flex items-center justify-between bg-secondary rounded-xl py-2 px-4">
                <button onClick={() => updateQuantity(product.id, variant.weight, qty - 1)} className="p-2 text-accent">
                  <Minus size={18} />
                </button>
                <span className="text-lg font-bold text-foreground">{qty}</span>
                <button onClick={() => addToCart(product, variant, 1)} className="p-2 text-accent">
                  <Plus size={18} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
