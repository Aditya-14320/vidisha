import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  MapPin,
  ChevronRight,
  Building2,
  Filter,
  ArrowRight,
  ShieldCheck,
  Navigation
} from 'lucide-react';
import { Business, LocalityConfig } from '../types';
import { BusinessService } from '../services/businessService';
import { StorageService } from '../services/storageService';
import { buildLocalityConfig, CORE_LOCALITIES } from '../data/localityData';
import { BusinessCard } from '../components/business/BusinessCard';
import { BusinessCardSkeleton } from '../components/common/SkeletonCard';
import { SEOHead } from '../components/seo/SEOHead';
import { buildLocalityPageSchema } from '../utils/schemaGenerator';
import {
  localityMatches,
  getCategoryCanonicalPath,
  getLocalityCanonicalPath,
  toSlug
} from '../utils/seoHelpers';

export const LocalityDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [localityConfig, setLocalityConfig] = useState<LocalityConfig | null>(null);
  const [allLocalities, setAllLocalities] = useState<LocalityConfig[]>(CORE_LOCALITIES);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    let isMounted = true;

    async function loadLocalityData() {
      try {
        setLoading(true);
        const [configs, allPublished] = await Promise.all([
          StorageService.getLocalityConfigs(),
          BusinessService.getPublicBusinesses(),
        ]);

        if (!isMounted) return;

        const resolved = buildLocalityConfig(slug || '', configs);
        setLocalityConfig(resolved);
        setAllLocalities(configs.filter((c) => c.isActive !== false));

        const matching = allPublished.filter((biz) =>
          localityMatches(biz.locality, resolved.name) || localityMatches(biz.locality, resolved.slug)
        );
        setBusinesses(matching);
      } catch (err) {
        console.error('Failed to load locality page data:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadLocalityData();
    setSelectedCategory('all');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const unsubscribe = StorageService.subscribeToBusinesses(() => {
      loadLocalityData();
    }, { onlyApproved: true });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24">
        <div className="h-8 w-48 skeleton-shimmer rounded mb-6" />
        <div className="h-44 w-full skeleton-shimmer rounded-3xl mb-8" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <BusinessCardSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  const activeConfig = localityConfig || buildLocalityConfig(slug || 'vidisha');
  const canonicalPath = getLocalityCanonicalPath(activeConfig.slug);
  const seoTitle =
    activeConfig.seoTitle?.trim() ||
    `${activeConfig.name} Vidisha – Verified Shops & Businesses | VIDISHACITY BUSINESS`;
  const seoDescription =
    activeConfig.seoDescription?.trim() ||
    `Discover verified shops, services, clinics, and local businesses in ${activeConfig.name}, Vidisha (MP ${activeConfig.pincode || '464001'}).`;
  const h1Text = activeConfig.h1?.trim() || `Shops & Businesses in ${activeConfig.name}, Vidisha`;
  const introText =
    activeConfig.seoIntro?.trim() ||
    activeConfig.description ||
    `Browse verified businesses operating in ${activeConfig.name}, Vidisha, Madhya Pradesh.`;

  const categoriesPresent = Array.from(
    new Map(
      businesses.map((b) => [
        b.categoryId,
        { id: b.categoryId, name: b.categoryName, slug: b.categorySlug },
      ])
    ).values()
  );

  const filteredBusinesses =
    selectedCategory === 'all'
      ? businesses
      : businesses.filter((b) => b.categoryId === selectedCategory);

  const breadcrumbItems = [
    { name: 'Home', url: '/' },
    { name: 'Localities', url: '/localities' },
    { name: activeConfig.name, url: canonicalPath },
  ];

  const otherLocalities = allLocalities
    .filter((loc) => toSlug(loc.slug || loc.name) !== toSlug(activeConfig.slug))
    .slice(0, 10);

  return (
    <div className="min-h-screen bg-ivory-100 text-navy-900">
      <SEOHead
        title={seoTitle}
        description={seoDescription}
        canonical={canonicalPath}
        breadcrumbs={breadcrumbItems}
        noIndex={businesses.length === 0}
        structuredData={buildLocalityPageSchema(
          activeConfig.name,
          canonicalPath,
          seoDescription,
          businesses.map((b) => ({
            name: b.name,
            url: `/business/${b.slug || b.id}`,
          }))
        )}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24">
        {/* Visible Semantic Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="mb-6 flex items-center space-x-2 text-xs text-slate-600">
          {breadcrumbItems.map((item, idx) => (
            <React.Fragment key={item.url}>
              {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
              {idx === breadcrumbItems.length - 1 ? (
                <span className="font-semibold text-gold-700" aria-current="page">
                  {item.name}
                </span>
              ) : (
                <Link to={item.url} className="hover:text-navy-900 transition-colors">
                  {item.name}
                </Link>
              )}
            </React.Fragment>
          ))}
        </nav>

        {/* Locality Hero */}
        <header className="relative overflow-hidden bg-gradient-to-br from-[#181820] via-[#141418] to-[#1a1a24] rounded-3xl p-6 sm:p-10 border border-gold-500/30 shadow-[0_12px_45px_rgba(0,0,0,0.7)] mb-10">
          <div className="relative z-10 max-w-3xl">
            <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-[#101014] border border-gold-500/40 text-gold-700 text-xs font-bold uppercase tracking-wider mb-4">
              <MapPin className="w-4 h-4 text-gold-700" />
              <span>Vidisha Locality Guide • PIN {activeConfig.pincode || '464001'}</span>
            </div>

            <h1 className="font-serif text-2xl sm:text-4xl lg:text-5xl font-bold text-navy-900 tracking-tight leading-tight mb-4">
              {h1Text}
            </h1>

            <p className="text-sm sm:text-base text-slate-700 leading-relaxed font-light mb-6">
              {introText}
            </p>

            {activeConfig.landmarks && activeConfig.landmarks.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 pt-4 border-t border-ivory-300">
                <span className="inline-flex items-center space-x-1 text-gold-700 font-semibold">
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Key Landmarks:</span>
                </span>
                {activeConfig.landmarks.map((lm) => (
                  <span
                    key={lm}
                    className="px-2.5 py-1 rounded-full bg-[#101014] border border-ivory-300 text-slate-700"
                  >
                    {lm}
                  </span>
                ))}
              </div>
            )}
          </div>
        </header>

        {/* Category Filter Bar */}
        {categoriesPresent.length > 0 && (
          <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-ivory-300">
            <div className="flex items-center space-x-2 text-xs font-bold text-slate-300">
              <Filter className="w-4 h-4 text-gold-700" />
              <span>Filter {activeConfig.name} by Category:</span>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  selectedCategory === 'all'
                    ? 'bg-gradient-to-r from-gold-500 to-gold-600 text-navy-950 shadow-md'
                    : 'bg-[#1e1e26] text-slate-300 hover:bg-[#282834]'
                }`}
              >
                All ({businesses.length})
              </button>
              {categoriesPresent.map((cat) => {
                const count = businesses.filter((b) => b.categoryId === cat.id).length;
                return (
                  <button
                    type="button"
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      selectedCategory === cat.id
                        ? 'bg-gradient-to-r from-gold-500 to-gold-600 text-navy-950 shadow-md'
                        : 'bg-[#1e1e26] text-slate-300 hover:bg-[#282834]'
                    }`}
                  >
                    {cat.name} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Businesses Grid */}
        <section className="mb-14" aria-labelledby="locality-listings-heading">
          <div className="flex items-center justify-between mb-6 pb-3 border-b border-ivory-200">
            <div>
              <h2 id="locality-listings-heading" className="font-serif text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
                Verified Businesses in {activeConfig.name}
              </h2>
              <p className="text-xs text-slate-600 font-light mt-0.5">
                Showing {filteredBusinesses.length}{' '}
                {filteredBusinesses.length === 1 ? 'published business' : 'published businesses'}
              </p>
            </div>

            <Link
              to="/list-your-business"
              className="text-xs font-bold text-gold-700 hover:text-gold-800 inline-flex items-center space-x-1"
            >
              <span>List Your Shop Here</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {filteredBusinesses.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredBusinesses.map((biz) => (
                <BusinessCard key={biz.id} business={biz} />
              ))}
            </div>
          ) : (
            <div className="p-12 text-center bg-white rounded-3xl border border-[#24242e] text-slate-600 space-y-4">
              <Building2 className="w-12 h-12 text-gold-700/50 mx-auto" />
              <div className="max-w-md mx-auto">
                <h3 className="font-serif text-lg font-bold text-navy-900 mb-1">
                  No Published Listings in {activeConfig.name} Yet
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Are you a business owner operating in {activeConfig.name}, Vidisha? Submit your verified listing so local customers can discover your shop.
                </p>
              </div>
              <Link
                to="/list-your-business"
                className="inline-block px-5 py-2.5 rounded-full bg-gradient-to-r from-gold-500 to-gold-600 text-navy-950 font-bold text-xs shadow-md"
              >
                Register Your Business in {activeConfig.name}
              </Link>
            </div>
          )}
        </section>

        {/* Internal Links: Categories in this locality + Other Vidisha Localities */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-6 bg-white rounded-3xl border border-ivory-300">
            <h2 className="font-serif text-lg font-bold text-navy-900 mb-3 flex items-center space-x-2">
              <ShieldCheck className="w-4 h-4 text-gold-700" />
              <span>Browse Categories Across Vidisha</span>
            </h2>
            <div className="flex flex-wrap gap-2">
              {(categoriesPresent.length > 0
                ? categoriesPresent.map((c) => ({
                    label: c.name,
                    url: getCategoryCanonicalPath({ id: c.id, slug: c.slug }),
                  }))
                : [
                    { label: 'All Shops in Vidisha', url: '/shops-in-vidisha' },
                    { label: 'Mobile Shops', url: '/mobile-shops-in-vidisha' },
                    { label: 'Grocery Shops', url: '/grocery-shops-in-vidisha' },
                    { label: 'Medical Stores', url: '/medical-stores-in-vidisha' },
                    { label: 'Clothing Shops', url: '/clothing-shops-in-vidisha' },
                    { label: 'Restaurants & Cafes', url: '/restaurants-in-vidisha' },
                  ]
              ).map((item) => (
                <Link
                  key={item.url}
                  to={item.url}
                  className="px-3.5 py-2 rounded-xl bg-ivory-200 hover:bg-gold-500 hover:text-navy-950 text-xs font-semibold text-slate-700 border border-[#2e2e3a] transition-all"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>

          <div className="p-6 bg-white rounded-3xl border border-ivory-300">
            <h2 className="font-serif text-lg font-bold text-navy-900 mb-3 flex items-center space-x-2">
              <MapPin className="w-4 h-4 text-gold-700" />
              <span>Other Vidisha Localities</span>
            </h2>
            <div className="flex flex-wrap gap-2">
              {otherLocalities.map((loc) => (
                <Link
                  key={loc.slug}
                  to={getLocalityCanonicalPath(loc.slug)}
                  className="px-3.5 py-2 rounded-xl bg-ivory-200 hover:bg-gold-500 hover:text-navy-950 text-xs font-semibold text-slate-700 border border-[#2e2e3a] transition-all"
                >
                  {loc.name}
                </Link>
              ))}
              <Link
                to="/localities"
                className="px-3.5 py-2 rounded-xl bg-ivory-200 text-gold-700 hover:underline text-xs font-semibold border border-[#2e2e3a]"
              >
                All Vidisha Localities →
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
