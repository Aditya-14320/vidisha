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
  Building2,
  Check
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
  const [openDropdown, setOpenDropdown] = useState<'category' | 'locality' | null>(null);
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
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowSuggestions(false);
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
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
    setOpenDropdown(null);
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (selectedCategory) params.set('category', selectedCategory);
    if (selectedLocality) params.set('locality', selectedLocality);
    navigate(`/search?${params.toString()}`);
  };

  const selectedCategoryLabel =
    categories.find((c) => c.id === selectedCategory)?.name || 'All Categories';
  const selectedLocalityLabel = selectedLocality || 'All Areas';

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

        {/* High-contrast deep-navy scrim using valid Tailwind opacity steps so hero text is crisp and readable */}
        <div className="absolute inset-0 bg-gradient-to-r from-navy-950/95 via-navy-900/80 to-navy-900/40 pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-navy-950/75 to-transparent pointer-events-none" />

        <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14 sm:py-20 pb-20 sm:pb-24">
          <div className="max-w-2xl">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-navy-950/60 backdrop-blur-sm border border-gold-400/50 text-gold-200 text-[11px] font-semibold uppercase tracking-widest mb-4">
              <Building2 className="w-3.5 h-3.5 text-gold-300" />
              <span>{BRAND_NAME}</span>
            </div>

            <h1 className="font-serif text-3xl sm:text-5xl lg:text-[54px] font-bold text-white tracking-tight leading-[1.12] drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)]">
              Discover Vidisha, Locally.
            </h1>

            <p className="text-gold-200 text-sm sm:text-base font-semibold mt-3 tracking-wide drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)]">
              {BRAND_TAGLINE}
            </p>

            <p className="text-white/95 text-sm sm:text-base max-w-xl mt-3 leading-relaxed font-normal drop-shadow-[0_1px_8px_rgba(0,0,0,0.45)]">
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
                onFocus={() => {
                  setOpenDropdown(null);
                  if (query.trim().length >= 2) setShowSuggestions(true);
                }}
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

            {/* Category Custom Scrollable Dropdown (opens cleanly below, never covers hero or search bar) */}
            <div className="md:col-span-3 relative">
              <button
                type="button"
                aria-label="Filter by category"
                aria-haspopup="listbox"
                aria-expanded={openDropdown === 'category'}
                onClick={() => {
                  setShowSuggestions(false);
                  setOpenDropdown((prev) => (prev === 'category' ? null : 'category'));
                }}
                className={`w-full h-12 flex items-center justify-between bg-ivory-100 rounded-xl border px-3 transition-colors text-left ${
                  openDropdown === 'category'
                    ? 'border-navy-900 bg-white ring-1 ring-navy-900/10'
                    : 'border-ivory-300 hover:border-navy-900/40'
                }`}
              >
                <span className="flex items-center min-w-0">
                  <LayoutGrid className="w-4 h-4 text-gold-600 shrink-0 mr-2" />
                  <span className="text-sm font-medium text-navy-900 truncate">
                    {selectedCategoryLabel}
                  </span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 shrink-0 ml-1.5 transition-transform duration-150 ${
                    openDropdown === 'category' ? 'rotate-180 text-navy-900' : ''
                  }`}
                />
              </button>

              {openDropdown === 'category' && (
                <div
                  role="listbox"
                  aria-label="Business categories"
                  className="absolute left-0 top-full mt-2 w-full md:w-72 bg-white rounded-xl border border-ivory-300 shadow-luxury z-50 overflow-hidden"
                >
                  <div className="px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-ivory-100 border-b border-ivory-200">
                    Select Category
                  </div>
                  <div className="max-h-60 overflow-y-auto overscroll-contain py-1">
                    <button
                      type="button"
                      role="option"
                      aria-selected={selectedCategory === ''}
                      onClick={() => {
                        setSelectedCategory('');
                        setOpenDropdown(null);
                      }}
                      className={`w-full px-3.5 py-2.5 text-sm text-left flex items-center justify-between transition-colors ${
                        selectedCategory === ''
                          ? 'bg-ivory-200/80 text-navy-900 font-semibold'
                          : 'text-slate-700 hover:bg-ivory-100'
                      }`}
                    >
                      <span>All Categories</span>
                      {selectedCategory === '' && <Check className="w-4 h-4 text-gold-600 shrink-0" />}
                    </button>
                    {categories.map((c) => {
                      const active = selectedCategory === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            setSelectedCategory(c.id);
                            setOpenDropdown(null);
                          }}
                          className={`w-full px-3.5 py-2.5 text-sm text-left flex items-center justify-between transition-colors ${
                            active
                              ? 'bg-ivory-200/80 text-navy-900 font-semibold'
                              : 'text-slate-700 hover:bg-ivory-100'
                          }`}
                        >
                          <span className="truncate pr-2">{c.name}</span>
                          {active && <Check className="w-4 h-4 text-gold-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Locality Custom Scrollable Dropdown (opens cleanly below, never covers hero or search bar) */}
            <div className="md:col-span-2 relative">
              <button
                type="button"
                aria-label="Filter by locality"
                aria-haspopup="listbox"
                aria-expanded={openDropdown === 'locality'}
                onClick={() => {
                  setShowSuggestions(false);
                  setOpenDropdown((prev) => (prev === 'locality' ? null : 'locality'));
                }}
                className={`w-full h-12 flex items-center justify-between bg-ivory-100 rounded-xl border px-3 transition-colors text-left ${
                  openDropdown === 'locality'
                    ? 'border-navy-900 bg-white ring-1 ring-navy-900/10'
                    : 'border-ivory-300 hover:border-navy-900/40'
                }`}
              >
                <span className="flex items-center min-w-0">
                  <MapPin className="w-4 h-4 text-gold-600 shrink-0 mr-1.5" />
                  <span className="text-sm font-medium text-navy-900 truncate">
                    {selectedLocalityLabel}
                  </span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 shrink-0 ml-1 transition-transform duration-150 ${
                    openDropdown === 'locality' ? 'rotate-180 text-navy-900' : ''
                  }`}
                />
              </button>

              {openDropdown === 'locality' && (
                <div
                  role="listbox"
                  aria-label="Vidisha localities"
                  className="absolute left-0 md:left-auto md:right-0 top-full mt-2 w-full md:w-56 bg-white rounded-xl border border-ivory-300 shadow-luxury z-50 overflow-hidden"
                >
                  <div className="px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-ivory-100 border-b border-ivory-200">
                    Select Locality
                  </div>
                  <div className="max-h-60 overflow-y-auto overscroll-contain py-1">
                    <button
                      type="button"
                      role="option"
                      aria-selected={selectedLocality === ''}
                      onClick={() => {
                        setSelectedLocality('');
                        setOpenDropdown(null);
                      }}
                      className={`w-full px-3.5 py-2.5 text-sm text-left flex items-center justify-between transition-colors ${
                        selectedLocality === ''
                          ? 'bg-ivory-200/80 text-navy-900 font-semibold'
                          : 'text-slate-700 hover:bg-ivory-100'
                      }`}
                    >
                      <span>All Areas</span>
                      {selectedLocality === '' && <Check className="w-4 h-4 text-gold-600 shrink-0" />}
                    </button>
                    {localitiesList.map((loc) => {
                      const active = selectedLocality === loc;
                      return (
                        <button
                          key={loc}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            setSelectedLocality(loc);
                            setOpenDropdown(null);
                          }}
                          className={`w-full px-3.5 py-2.5 text-sm text-left flex items-center justify-between transition-colors ${
                            active
                              ? 'bg-ivory-200/80 text-navy-900 font-semibold'
                              : 'text-slate-700 hover:bg-ivory-100'
                          }`}
                        >
                          <span className="truncate pr-2">{loc}</span>
                          {active && <Check className="w-4 h-4 text-gold-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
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
