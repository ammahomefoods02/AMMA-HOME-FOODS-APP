import { useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { pickles, pindiVantalu } from '@/data/products';
import ProductCard from '@/components/ProductCard';
import BottomNav from '@/components/BottomNav';

export default function Menu() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="gradient-brand px-4 pt-3 pb-4 safe-top">
        <h1 className="text-lg font-bold" style={{ color: 'hsl(40 100% 97%)' }}>Menu</h1>
        <p className="text-xs mt-0.5" style={{ color: 'hsl(38 60% 80%)' }}>All our delicious products</p>
      </div>

      {/* Pickles */}
      <div className="px-4 mt-4">
        <button onClick={() => navigate('/pickles')} className="flex items-center justify-between w-full mb-3">
          <h2 className="text-lg font-bold text-foreground">🥒 Pickles</h2>
          <span className="text-xs text-accent font-semibold flex items-center">View All <ChevronRight size={14} /></span>
        </button>
        <div className="flex gap-3 overflow-x-auto hide-scrollbar pb-2">
          {pickles.map(p => (
            <div key={p.id} className="min-w-[160px]">
              <ProductCard product={p} />
            </div>
          ))}
        </div>
      </div>

      {/* Pindi Vantalu */}
      <div className="px-4 mt-6">
        <button onClick={() => navigate('/pindi-vantalu')} className="flex items-center justify-between w-full mb-3">
          <h2 className="text-lg font-bold text-foreground">🍘 Pindi Vantalu</h2>
          <span className="text-xs text-accent font-semibold flex items-center">View All <ChevronRight size={14} /></span>
        </button>
        <div className="flex gap-3 overflow-x-auto hide-scrollbar pb-2">
          {pindiVantalu.map(p => (
            <div key={p.id} className="min-w-[160px]">
              <ProductCard product={p} />
            </div>
          ))}
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
