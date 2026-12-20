import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, ChevronRight, ArrowRight, Search } from 'lucide-react';
import { LocalityConfig, Business } from '../types';
import { StorageService } from '../services/storageService';
import { BusinessService } from '../services/businessService';
import { CORE_LOCALITIES } from '../data/localityData';
import { SEOHead } from '../components/seo/SEOHead';
import { localityMatches, getLocalityCanonicalPath } from '../utils/seoHelpers';

export const LocalitiesPage: React.FC = () => {
  const [localities, setLocalities] = useState<LocalityConfig[]>(CORE_LOCALITIES);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([StorageService.getLocalityConfigs(), BusinessService.getPublicBusinesses()])
      .then(([locs, bizs]) => {
        setLocalities(locs.filter((l) => l.isActive !== false));
        setBusinesses(bizs);
      })
      .finally(() => setLoading(false));
  }, []);

  const enrichedLocalities = localities
    .filter(
      (loc) =>
        loc.name.toLowerCase().includes(search.toLowerCase()) ||
        (loc.description || '').toLowerCase().includes(search.toLowerCase())
    )
    .map((loc) => ({
      ...loc,
      businessCount: businesses.filter(
        (b) => localityMatches(b.locality, loc.name) || localityMatches(b.locality, loc.slug)
      ).length,
    }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24">
      <SEOHead
        title="Vidisha Localities & Market Areas – Local Business Directory | VIDISHACITY BUSINESS"
        description="Explore shops, clinics, restaurants, and services by neighborhood in Vidisha, MP including Station Road, Durga Nagar, Khariphatak, Madhavganj, Tilak Chowk, Bada Bazar, and Civil Lines."
        canonical="/localities"
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: 'Localities in Vidisha', url: '/localities' },
        ]}
      />

      <nav aria-label="Breadcrumb" className="mb-6 flex items-center space-x-2 text-xs text-slate-600">
        <Link to="/" className="hover:text-navy-900 transition-colors">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <span className="font-semibold text-gold-700" aria-current="page">
          Localities in Vidisha
        </span>
      </nav>

      <div className="text-center max-w-2xl mx-auto mb-10">
        <div className="inline-flex items-center space-x-2 px-3.5 py-1 rounded-full bg-ivory-200 text-gold-700 text-xs font-semibold border border-gold-500/30 mb-3">
          <MapPin className="w-3.5 h-3.5 text-gold-700" />
          <span>VIDISHACITY BUSINESS • PIN 464001</span>
        </div>
        <h1 className="font-serif text-2xl sm:text-4xl font-bold text-navy-900 tracking-tight mb-3">
          Explore Businesses by Locality in Vidisha
        </h1>
        <p className="text-sm text-slate-600 font-light">
          Find verified local shops, markets, healthcare centres, and services across major neighborhoods of Vidisha, Madhya Pradesh.
        </p>

        <div className="mt-7 max-w-md mx-auto relative">
          <Search className="w-5 h-5 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter localities (e.g. Station Road, Bada Bazar)..."
            className="w-full pl-11 pr-4 py-3 text-sm rounded-full border border-ivory-300 focus:outline-none focus:border-gold-500 bg-white text-navy-900 placeholder-slate-400 shadow-md transition-all"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="h-36 rounded-2xl skeleton-shimmer" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {enrichedLocalities.map((loc) => (
            <Link
              key={loc.slug}
              to={getLocalityCanonicalPath(loc.slug)}
              className="p-5 bg-white rounded-2xl border border-ivory-300 hover:border-gold-500/50 transition-all group flex flex-col justify-between shadow-md"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <div className="w-9 h-9 rounded-xl bg-ivory-200 border border-ivory-300 flex items-center justify-center text-gold-700">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <h2 className="font-serif text-lg font-bold text-navy-900 group-hover:text-gold-700 transition-colors">
                      {loc.name}
                    </h2>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-gold-700 group-hover:translate-x-0.5 transition-all" />
                </div>

                <p className="text-xs text-slate-600 font-light leading-relaxed line-clamp-2 mb-3">
                  {loc.description || `Explore local shops and services in ${loc.name}, Vidisha.`}
                </p>
              </div>

              <div className="pt-3 border-t border-ivory-200 flex items-center justify-between text-[11px]">
                <span className="text-slate-500">PIN {loc.pincode || '464001'}</span>
                <span className="font-semibold text-gold-700">
                  {loc.businessCount} {loc.businessCount === 1 ? 'listing' : 'listings'}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
