import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  MapPin,
  ArrowRight,
  X,
  LayoutGrid,
  ChevronDown,
  Plus,
  Building2
} from 'lucide-react';
import { BRAND_NAME, BRAND_TAGLINE, Business, Category } from '../../types';
import { StorageService } from '../../services/storageService';
import { isBusinessPublished, getCategoryCanonicalPath } from '../../utils/seoHelpers';

interface SearchBannerProps {
  categories: Category[];
}

export const SearchBanner: React.FC<SearchBannerProps> = ({ categories }) => {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedLocality, setSelectedLocality] = useState('');
  const [suggestions, setSuggestions] = useState<Business[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [allBusinesses, setAllBusinesses] = useState<Business[]>([]);
  const navigate = useNavigate();
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const [localitiesList, setLocalitiesList] = useState<string[]>([
    'Station Road',
    'Durga Nagar',
    'Khariphatak',
    'Madhavganj',
    'Tilak Chowk',
    'Bada Bazar',
    'Civil Lines',
  ]);

  useEffect(() => {
    StorageService.getBusinesses({ onlyApproved: true }).then(setAllBusinesses).catch(console.warn);
    StorageService.getLocalities()
      .then((locs) => {
        if (locs && locs.length > 0) {
          setLocalitiesList(locs.filter((l) => l !== 'Other / Outskirts'));
        }
      })
      .catch(console.warn);

    const handleClickOutside = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleQueryChange = (val: string) => {
    setQuery(val);
    if (val.trim().length >= 2) {
      const q = val.toLowerCase().trim();
      const matches = allBusinesses
        .filter((b) => isBusinessPublished(b))
        .filter(
          (b) =>
            b.name.toLowerCase().includes(q) ||
            b.categoryName.toLowerCase().includes(q) ||
            b.locality.toLowerCase().includes(q) ||
            b.services?.some((s) => s.toLowerCase().includes(q))
        )
        .slice(0, 5);
      setSuggestions(matches);
      setShowSuggestions(true);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSuggestions(false);
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (selectedCategory) params.set('category', selectedCategory);
    if (selectedLocality) params.set('locality', selectedLocality);
    navigate(`/search?${params.toString()}`);
  };

  const selectSuggestion = (biz: Business) => {
    setShowSuggestions(false);
    navigate(`/business/${biz.slug}`);
  };

  const quickCategories = [
    { label: 'Restaurants', categoryId: 'cat-restaurants', categorySlug: 'restaurants-and-cafes' },
    { label: 'Doctors', categoryId: 'cat-doctors', categorySlug: 'doctors-and-dentists' },
    { label: 'Hotels', categoryId: 'cat-hotels', categorySlug: 'hotels-and-resorts' },
    { label: 'Coaching', categoryId: 'cat-coaching', categorySlug: 'coaching-centres' },
    { label: 'Gyms', categoryId: 'cat-gyms', categorySlug: 'gyms-and-fitness' },
  ];

  return (
    <section className="w-full">
      {/* 2. HERO SECTION — Single Authentic Sanchi Stupa Photograph */}
      <div className="relative w-full min-h-[420px] sm:min-h-[480px] lg:min-h-[520px] bg-navy-900 overflow-hidden flex items-center">
        <img
          src="/images/sanchi-stupa.jpg"
          alt="Sanchi Stupa, Madhya Pradesh – VidishaCity Business local discovery identity"
          width={1600}
          height={1067}
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-[center_45%] pointer-events-none"
        />

        {/* Refined deep-navy scrim for crisp readability without heavy gradients */}
        <div className="absolute inset-0 bg-gradient-to-r from-navy-950/92 via-navy-900/75 to-navy-900/35 pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-navy-950/60 to-transparent pointer-events-none" />

        <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14 sm:py-20 pb-20 sm:pb-24">
          <div className="max-w-2xl">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-gold-400/40 text-gold-300 text-[11px] font-semibold uppercase tracking-widest mb-4">
              <Building2 className="w-3.5 h-3.5 text-gold-400" />
              <span>{BRAND_NAME}</span>
            </div>

            <h1 className="font-serif text-3xl sm:text-5xl lg:text-[54px] font-bold text-white tracking-tight leading-[1.12]">
              Discover Vidisha, Locally.
            </h1>

            <p className="text-gold-300 text-sm sm:text-base font-semibold mt-3 tracking-wide">
              {BRAND_TAGLINE}
            </p>

            <p className="text-ivory-100/90 text-sm sm:text-base max-w-xl mt-3 leading-relaxed">
              Discover the best shops, restaurants, hotels, professionals and local services in Vidisha.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mt-7">
              <Link
                to="/search"
                className="inline-flex items-center justify-center space-x-2 px-6 py-3 rounded-lg bg-gold-500 hover:bg-gold-400 text-navy-950 font-bold text-sm shadow-sm transition-colors"
              >
                <span>Explore Businesses</span>
                <ArrowRight className="w-4 h-4 stroke-[2.5]" />
              </Link>
              <Link
                to="/list-your-business"
                className="inline-flex items-center justify-center space-x-2 px-6 py-3 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/30 font-semibold text-sm backdrop-blur-sm transition-colors"
              >
                <Plus className="w-4 h-4 text-gold-300 stroke-[2.5]" />
                <span>List Your Business</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* 3. PROMINENT BUSINESS SEARCH BAR */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12 sm:-mt-14 relative z-20 mb-10 sm:mb-14">
        <div
          ref={searchContainerRef}
          className="bg-white rounded-2xl border border-ivory-300 shadow-luxury p-3.5 sm:p-5 relative"
        >
          <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 sm:gap-3">
            {/* Business Name Input */}
            <div className="md:col-span-5 relative flex items-center bg-ivory-100 rounded-xl border border-ivory-300 focus-within:border-navy-900 focus-within:bg-white transition-colors px-3.5 h-12">
              <Search className="w-4 h-4 text-slate-400 shrink-0 mr-2.5" />
              <input
                type="text"
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                onFocus={() => query.trim().length >= 2 && setShowSuggestions(true)}
                placeholder="Search business name, shop, service..."
                aria-label="Search businesses by name"
                className="w-full text-sm font-medium focus:outline-none placeholder-slate-400 bg-transparent text-navy-900"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSuggestions([]);
                    setShowSuggestions(false);
                  }}
                  className="p-1 text-slate-400 hover:text-navy-900"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Category Selector */}
            <div className="md:col-span-3 relative flex items-center bg-ivory-100 rounded-xl border border-ivory-300 focus-within:border-navy-900 px-3 h-12">
              <LayoutGrid className="w-4 h-4 text-gold-600 shrink-0 mr-2" />
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                aria-label="Filter by category"
                className="w-full text-sm font-medium focus:outline-none bg-transparent text-navy-900 appearance-none cursor-pointer pr-5 truncate h-full"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 pointer-events-none" />
            </div>

            {/* Locality Selector */}
            <div className="md:col-span-2 relative flex items-center bg-ivory-100 rounded-xl border border-ivory-300 focus-within:border-navy-900 px-3 h-12">
              <MapPin className="w-4 h-4 text-gold-600 shrink-0 mr-1.5" />
              <select
                value={selectedLocality}
                onChange={(e) => setSelectedLocality(e.target.value)}
                aria-label="Filter by locality"
                className="w-full text-sm font-medium focus:outline-none bg-transparent text-navy-900 appearance-none cursor-pointer pr-5 truncate h-full"
              >
                <option value="">All Areas</option>
                {localitiesList.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 pointer-events-none" />
            </div>

            {/* Search Button */}
            <div className="md:col-span-2">
              <button
                type="submit"
                className="w-full h-12 rounded-xl bg-navy-900 hover:bg-navy-800 text-white font-semibold text-sm flex items-center justify-center space-x-1.5 shadow-sm transition-colors"
              >
                <Search className="w-4 h-4 text-gold-400" />
                <span>Search</span>
              </button>
            </div>
          </form>

          {/* Quick Category Pills */}
          <div className="flex flex-wrap items-center gap-2 mt-3.5 pt-3 border-t border-ivory-200 text-xs">
            <span className="text-slate-500 font-medium mr-1">Popular:</span>
            {quickCategories.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  const matched = categories.find(
                    (c) => c.id === item.categoryId || c.slug === item.categorySlug
                  );
                  if (matched) {
                    navigate(getCategoryCanonicalPath(matched));
                  } else {
                    navigate(`/search?q=${encodeURIComponent(item.label)}`);
                  }
                }}
                className="px-3 py-1 rounded-full bg-ivory-100 hover:bg-navy-900 text-navy-900 hover:text-white border border-ivory-300 font-medium transition-colors"
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Live Search Suggestions Dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-3.5 right-3.5 top-[66px] sm:top-[76px] bg-white rounded-xl shadow-2xl border border-ivory-300 overflow-hidden z-50">
              <div className="px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 bg-ivory-100 border-b border-ivory-200 flex items-center justify-between">
                <span>Matching Businesses in Vidisha</span>
                <span className="text-gold-700">{suggestions.length} Found</span>
              </div>
              {suggestions.map((biz) => (
                <button
                  key={biz.id}
                  type="button"
                  onClick={() => selectSuggestion(biz)}
                  className="w-full px-4 py-3 flex items-center justify-between hover:bg-ivory-100 transition-colors border-b border-ivory-200 last:border-b-0 text-left"
                >
                  <div className="min-w-0 pr-3">
                    <p className="text-sm font-semibold text-navy-900 truncate">{biz.name}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {biz.categoryName} • <span className="text-gold-700 font-medium">{biz.locality}</span>
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
