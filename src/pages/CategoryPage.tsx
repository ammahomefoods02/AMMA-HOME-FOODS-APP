import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { pickles, pindiVantalu } from '@/data/products';
import ProductCard from '@/components/ProductCard';
import BottomNav from '@/components/BottomNav';

export default function CategoryPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const isPindi = location.pathname === '/pindi-vantalu';
  const products = isPindi ? pindiVantalu : pickles;
  const title = isPindi ? 'Pindi Vantalu' : 'Pickles';
  const allTags = Array.from(new Set(products.flatMap(p => p.tags)));
  const [activeTag, setActiveTag] = useState('All');

  const filtered = activeTag === 'All' ? products : products.filter(p => p.tags.includes(activeTag));

  return (
    <div className="pb-20 bg-background min-h-screen">
      <div className="gradient-brand px-4 pt-3 pb-4 safe-top flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-1">
          <ArrowLeft size={22} style={{ color: 'hsl(40 100% 97%)' }} />
        </button>
        <h1 className="text-lg font-bold" style={{ color: 'hsl(40 100% 97%)' }}>{title}</h1>
        <span className="text-xs ml-auto font-medium" style={{ color: 'hsl(38 60% 80%)' }}>{filtered.length} items</span>
      </div>

      {/* Tags */}
      <div className="px-4 py-3 flex gap-2 overflow-x-auto hide-scrollbar">
        <button
          onClick={() => setActiveTag('All')}
          className={`shrink-0 px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
            activeTag === 'All' ? 'gradient-golden text-accent-foreground' : 'bg-secondary text-secondary-foreground'
          }`}
        >
          All
        </button>
        {allTags.map(tag => (
          <button
            key={tag}
            onClick={() => setActiveTag(tag)}
            className={`shrink-0 px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              activeTag === tag ? 'gradient-golden text-accent-foreground' : 'bg-secondary text-secondary-foreground'
            }`}
          >
            {tag}
          </button>
        ))}
      </div>

      <div className="px-4 grid grid-cols-2 gap-3">
        {filtered.map(p => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
      <BottomNav />
    </div>
  );
}
