import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, LayoutGrid, Search, Tag, FilePlus } from 'lucide-react';

export const BottomNav: React.FC = () => {
  const location = useLocation();
  const isActive = (path: string) => location.pathname === path;

  const itemClass = (active: boolean) =>
    `flex flex-col items-center py-1 px-2 rounded-lg text-[10px] font-medium transition-colors ${
      active ? 'text-navy-900 font-bold' : 'text-slate-500 hover:text-navy-900'
    }`;

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-t border-ivory-300 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(11,18,32,0.08)]"
    >
      <div className="flex items-center justify-around max-w-md mx-auto">
        <Link to="/" className={itemClass(isActive('/'))}>
          <Home className={`w-5 h-5 mb-0.5 ${isActive('/') ? 'text-gold-600 stroke-[2.5]' : 'text-slate-500'}`} />
          <span>Home</span>
        </Link>

        <Link to="/categories" className={itemClass(isActive('/categories'))}>
          <LayoutGrid className={`w-5 h-5 mb-0.5 ${isActive('/categories') ? 'text-gold-600 stroke-[2.5]' : 'text-slate-500'}`} />
          <span>Categories</span>
        </Link>

        <Link to="/list-your-business" className="flex flex-col items-center -mt-5 group">
          <div className="w-12 h-12 rounded-full bg-navy-900 text-gold-400 flex items-center justify-center shadow-lg border-2 border-white group-active:scale-95 transition-transform">
            <FilePlus className="w-5 h-5 stroke-[2.3]" />
          </div>
          <span className="text-[10px] font-bold text-navy-900 mt-0.5">List Biz</span>
        </Link>

        <Link to="/offers" className={itemClass(isActive('/offers'))}>
          <Tag className={`w-5 h-5 mb-0.5 ${isActive('/offers') ? 'text-gold-600 stroke-[2.5]' : 'text-slate-500'}`} />
          <span>Offers</span>
        </Link>

        <Link to="/search" className={itemClass(isActive('/search'))}>
          <Search className={`w-5 h-5 mb-0.5 ${isActive('/search') ? 'text-gold-600 stroke-[2.5]' : 'text-slate-500'}`} />
          <span>Search</span>
        </Link>
      </div>
    </nav>
  );
};
