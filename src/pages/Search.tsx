import { useState } from 'react';
import { ArrowLeft, Search as SearchIcon, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { allProducts } from '@/data/products';
import ProductCard from '@/components/ProductCard';
import BottomNav from '@/components/BottomNav';

export default function Search() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const results = query.trim()
    ? allProducts.filter(p =>
        p.name.toLowerCase().includes(query.toLowerCase()) ||
        p.subtitle.toLowerCase().includes(query.toLowerCase()) ||
        p.tags.some(t => t.toLowerCase().includes(query.toLowerCase()))
      )
    : [];

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="px-4 pt-3 pb-3 safe-top flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-1"><ArrowLeft size={22} className="text-foreground" /></button>
        <div className="flex-1 relative">
          <SearchIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            autoFocus
            className="w-full pl-10 pr-10 py-3 rounded-xl border border-border bg-card text-foreground text-sm"
            placeholder="Search pickles, snacks..."
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
          {query && (
            <button onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {!query.trim() && (
        <div className="px-4 py-8 text-center">
          <SearchIcon size={48} className="text-muted-foreground/30 mx-auto" />
          <p className="text-sm text-muted-foreground mt-3">Search for your favorite pickles & snacks</p>
          <div className="flex flex-wrap gap-2 justify-center mt-4">
            {['Mango', 'Chicken', 'Mutton', 'Murukulu', 'Sweet'].map(s => (
              <button key={s} onClick={() => setQuery(s)} className="px-3 py-1.5 rounded-full bg-secondary text-secondary-foreground text-xs font-medium">
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {query.trim() && results.length === 0 && (
        <div className="px-4 py-8 text-center">
          <p className="text-sm text-muted-foreground">No results for "{query}"</p>
        </div>
      )}

      {results.length > 0 && (
        <div className="px-4 grid grid-cols-2 gap-3">
          {results.map(p => <ProductCard key={p.id} product={p} />)}
        </div>
      )}
      <BottomNav />
    </div>
  );
}
