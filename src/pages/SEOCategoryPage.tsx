import React, { useState, useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  ChevronRight,
  MapPin,
  CheckCircle2,
  Sparkles,
  HelpCircle,
  Building2,
  ChevronDown,
  ArrowRight,
  Filter,
  ShieldCheck
} from 'lucide-react';
import { SEO_CATEGORY_PAGES } from '../data/seoCategoryData';
import { Business, Category } from '../types';
import { BusinessService } from '../services/businessService';
import { CategoryService } from '../services/categoryService';
import { StorageService } from '../services/storageService';
import { BusinessCard } from '../components/business/BusinessCard';
import { BusinessCardSkeleton } from '../components/common/SkeletonCard';
import { DynamicIcon } from '../components/common/DynamicIcon';
import { SEOHead } from '../components/seo/SEOHead';
import { buildItemListSchema, buildFAQSchema, buildGraphSchema } from '../utils/schemaGenerator';
import {
  localityMatches,
  getLocalityCanonicalPath,
  getCategoryCanonicalPath,
  businessMatchesSEOPage
} from '../utils/seoHelpers';

interface SEOCategoryPageProps {
  categoryKey: string;
}

export const SEOCategoryPage: React.FC<SEOCategoryPageProps> = ({ categoryKey }) => {
  const config = SEO_CATEGORY_PAGES[categoryKey];

  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [liveCategory, setLiveCategory] = useState<Category | null>(null);
  const [relatedCategories, setRelatedCategories] = useState<Category[]>([]);
  const [selectedLocality, setSelectedLocality] = useState<string>('all');
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!config) return;
    let isMounted = true;

    async function fetchListings() {
      try {
        setLoading(true);
        const [allPublished, cats] = await Promise.all([
          BusinessService.getPublicBusinesses(),
          CategoryService.getPublicCategories(),
        ]);

        if (!isMounted) return;

        const matchedCat =
          cats.find((c) => c.id === config.categoryId || c.slug === config.categorySlug) || null;
        setLiveCategory(matchedCat);
        setRelatedCategories(
          cats
            .filter((c) => c.id !== (matchedCat?.id || config.categoryId) && c.isActive !== false)
            .slice(0, 6)
        );

        const matchedBusinesses = allPublished.filter((biz) =>
          businessMatchesSEOPage(config, biz, matchedCat?.id)
        );

        setBusinesses(matchedBusinesses);
      } catch (err) {
        console.error(`Failed to load businesses for ${config.title}:`, err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchListings();
    setSelectedLocality('all');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const unsubscribe = StorageService.subscribeToBusinesses(() => {
      fetchListings();
    }, { onlyApproved: true });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [config]);

  if (!config) {
    return <Navigate to="/categories" replace />;
  }

  const effectiveTitle = liveCategory?.seoTitle?.trim() || config.title;
  const effectiveDescription = liveCategory?.seoDescription?.trim() || config.metaDescription;
  const effectiveH1 = liveCategory?.h1?.trim() || config.h1;
  const effectiveOverview = liveCategory?.seoIntro?.trim() || config.editorialGuide.overview;

  const filteredBusinesses =
    selectedLocality === 'all'
      ? businesses
      : businesses.filter((b) => localityMatches(b.locality, selectedLocality));

  // Do not index empty category pages (Requirement 7)
  const shouldNoIndex = !loading && businesses.length === 0;

  const itemListSchema = buildItemListSchema(
    effectiveH1,
    businesses.map((b) => ({
      name: b.name,
      url: `/business/${b.slug || b.id}`,
    }))
  );

  const faqSchema = buildFAQSchema(config.faqs);

  const combinedSchema = buildGraphSchema(itemListSchema, faqSchema);

  return (
    <div className="min-h-screen bg-ivory-100 text-navy-900">
      <SEOHead
        title={effectiveTitle}
        description={effectiveDescription}
        canonical={config.path}
        ogType="website"
        breadcrumbs={config.breadcrumbs}
        structuredData={combinedSchema}
        noIndex={shouldNoIndex}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24">
        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="mb-6 flex items-center space-x-2 text-xs text-slate-600">
          {config.breadcrumbs.map((item, idx) => (
            <React.Fragment key={item.url}>
              {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
              {idx === config.breadcrumbs.length - 1 ? (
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

        {/* Hero Section */}
        <header className="relative overflow-hidden bg-gradient-to-br from-navy-900 via-navy-850 to-navy-950 text-white rounded-3xl p-6 sm:p-10 border border-gold-500/35 shadow-luxury mb-10">
          <div className="absolute top-0 right-0 w-80 h-80 bg-gold-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 max-w-3xl">
            <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-navy-950/80 border border-gold-400/50 text-gold-300 text-xs font-bold uppercase tracking-wider mb-4 shadow-sm">
              <DynamicIcon name={config.iconName} className="w-4 h-4 text-gold-300" />
              <span>Vidisha Local Directory</span>
            </div>

            <h1 className="font-serif text-2xl sm:text-4xl lg:text-5xl font-bold text-white tracking-tight leading-tight mb-4">
              {effectiveH1}
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed mb-6">
              {config.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300 pt-4 border-t border-white/15">
              <div className="flex items-center space-x-1.5">
                <ShieldCheck className="w-4 h-4 text-gold-400" />
                <span className="text-white font-medium">Verified Local Businesses</span>
              </div>
              <div className="flex items-center space-x-1.5">
                <MapPin className="w-4 h-4 text-gold-400" />
                <span>Vidisha, Madhya Pradesh (464001)</span>
              </div>
              <div className="flex items-center space-x-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Direct Phone &amp; WhatsApp Contact</span>
              </div>
            </div>
          </div>
        </header>

        {/* Locality Quick Filters */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-ivory-300 shadow-card">
          <div className="flex items-center space-x-2 text-xs font-bold text-navy-900">
            <Filter className="w-4 h-4 text-gold-700" />
            <span>Filter by Locality in Vidisha:</span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedLocality('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                selectedLocality === 'all'
                  ? 'bg-gradient-to-r from-gold-500 to-gold-600 text-navy-950 shadow-sm'
                  : 'bg-ivory-200 text-navy-900 border border-ivory-300 hover:border-gold-500 hover:bg-ivory-300'
              }`}
            >
              All Localities ({businesses.length})
            </button>
            {config.localities.map((loc) => {
              const count = businesses.filter((b) => localityMatches(b.locality, loc)).length;
              return (
                <button
                  type="button"
                  key={loc}
                  onClick={() => setSelectedLocality(loc)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    selectedLocality === loc
                      ? 'bg-gradient-to-r from-gold-500 to-gold-600 text-navy-950 shadow-sm'
                      : 'bg-ivory-200 text-navy-900 border border-ivory-300 hover:border-gold-500 hover:bg-ivory-300'
                  }`}
                >
                  {loc} {count > 0 && `(${count})`}
                </button>
              );
            })}
          </div>
        </div>

        {/* Business Listings Grid */}
        <section className="mb-14" aria-labelledby="listings-heading">
          <div className="flex items-center justify-between mb-6 pb-3 border-b border-ivory-200">
            <div>
              <h2 id="listings-heading" className="font-serif text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
                Verified {config.categoryName} in Vidisha
              </h2>
              <p className="text-xs text-slate-600 font-light mt-0.5">
                Showing {filteredBusinesses.length} {filteredBusinesses.length === 1 ? 'business' : 'businesses'}
                {selectedLocality !== 'all' ? ` in ${selectedLocality}` : ' across all areas'}
              </p>
            </div>
            <Link
              to="/list-your-business"
              className="text-xs font-bold text-gold-700 hover:text-gold-800 inline-flex items-center space-x-1"
            >
              <span>List Your Business</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <BusinessCardSkeleton key={i} />
              ))}
            </div>
          ) : filteredBusinesses.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredBusinesses.map((biz) => (
                <BusinessCard key={biz.id} business={biz} />
              ))}
            </div>
          ) : (
            <div className="p-12 text-center bg-white rounded-3xl border border-ivory-300 shadow-card text-slate-600 space-y-4">
              <Building2 className="w-12 h-12 text-gold-600 mx-auto" />
              <div className="max-w-md mx-auto">
                <h3 className="font-serif text-lg font-bold text-navy-900 mb-1">
                  No Published Listings Yet
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  There are currently no published {config.categoryName.toLowerCase()} in{' '}
                  {selectedLocality !== 'all' ? selectedLocality : 'Vidisha'}. Once verified local businesses publish their profiles, they will appear here automatically.
                </p>
              </div>
              <Link
                to="/list-your-business"
                className="inline-block px-5 py-2.5 rounded-full bg-gradient-to-r from-gold-500 to-gold-600 text-navy-950 font-bold text-xs shadow-md"
              >
                Register Your Vidisha Business
              </Link>
            </div>
          )}
        </section>

        {/* Localities Covered Section with Internal Links */}
        <section className="mb-14 bg-white rounded-3xl p-6 sm:p-8 border border-ivory-300">
          <h2 className="font-serif text-lg sm:text-xl font-bold text-navy-900 mb-2">
            Explore {config.categoryName} by Vidisha Locality
          </h2>
          <p className="text-xs text-slate-600 mb-4 font-light">
            Browse local shops and services in key neighborhoods across Vidisha (PIN 464001):
          </p>
          <div className="flex flex-wrap gap-2.5">
            {config.localities.map((loc) => (
              <Link
                key={loc}
                to={getLocalityCanonicalPath(loc)}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-ivory-200 hover:bg-gold-500 hover:text-navy-950 text-xs font-semibold text-navy-900 border border-ivory-300 transition-all"
              >
                <MapPin className="w-3.5 h-3.5 text-gold-700" />
                <span>{loc}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Local Guide & Insights Section */}
        <section className="mb-14 bg-white rounded-3xl p-6 sm:p-10 border border-ivory-300 shadow-lg">
          <div className="max-w-4xl">
            <div className="flex items-center space-x-2 text-xs font-bold text-gold-700 uppercase tracking-wider mb-2">
              <Sparkles className="w-4 h-4 text-gold-700" />
              <span>Local Guide & Insights</span>
            </div>

            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900 mb-4">
              Guide to {config.categoryName} in Vidisha
            </h2>

            <p className="text-sm text-slate-700 leading-relaxed font-light mb-8">
              {effectiveOverview}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
              {config.editorialGuide.highlights.map((h, idx) => (
                <div key={idx} className="p-5 rounded-2xl bg-ivory-100 border border-ivory-300">
                  <div className="w-8 h-8 rounded-full bg-gold-100 text-gold-800 font-bold text-xs flex items-center justify-center mb-3">
                    0{idx + 1}
                  </div>
                  <h3 className="font-bold text-sm text-navy-900 mb-2">{h.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {h.description}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-ivory-300 text-xs text-slate-700">
              <div className="p-4 bg-ivory-100 rounded-xl border border-ivory-300">
                <strong className="text-gold-800 block mb-1">Locality Advice:</strong>
                {config.editorialGuide.localitiesAdvice}
              </div>
              <div className="p-4 bg-ivory-100 rounded-xl border border-ivory-300">
                <strong className="text-gold-800 block mb-1">Visiting Tips:</strong>
                {config.editorialGuide.bookingAdvice}
              </div>
            </div>
          </div>
        </section>

        {/* Frequently Asked Questions (FAQ) Section */}
        <section className="mb-14 bg-white rounded-3xl p-6 sm:p-10 border border-ivory-300 shadow-lg">
          <div className="max-w-3xl">
            <div className="flex items-center space-x-2 text-xs font-bold text-gold-700 uppercase tracking-wider mb-2">
              <HelpCircle className="w-4 h-4 text-gold-700" />
              <span>Questions & Answers</span>
            </div>

            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900 mb-6">
              Frequently Asked Questions About {config.categoryName} in Vidisha
            </h2>

            <div className="space-y-3">
              {config.faqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={idx}
                    className="rounded-2xl bg-ivory-200 border border-ivory-300 overflow-hidden transition-all"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full p-4 sm:p-5 text-left font-bold text-sm text-navy-900 flex items-center justify-between gap-4"
                      aria-expanded={isOpen}
                    >
                      <span>{faq.question}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-gold-700 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5 pt-2 text-xs sm:text-sm text-slate-700 leading-relaxed border-t border-ivory-300">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Internal Linking & Related Searches */}
        <section className="p-6 sm:p-8 bg-navy-900 text-white rounded-3xl border border-navy-800 space-y-5 shadow-card">
          <div>
            <h2 className="font-bold text-xs uppercase tracking-wider text-gold-300 mb-3">
              Related Vidisha Directories &amp; Resources
            </h2>
            <div className="flex flex-wrap gap-2.5">
              {config.relatedSearches.map((link) => (
                <Link
                  key={link.url}
                  to={link.url}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-gold-500 hover:text-navy-950 text-xs text-slate-100 font-semibold border border-white/15 transition-all"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>

          {relatedCategories.length > 0 && (
            <div className="pt-4 border-t border-white/10">
              <h3 className="font-bold text-xs uppercase tracking-wider text-slate-300 mb-3">
                Explore Other Categories in Vidisha
              </h3>
              <div className="flex flex-wrap gap-2">
                {relatedCategories.map((cat) => (
                  <Link
                    key={cat.id}
                    to={getCategoryCanonicalPath(cat)}
                    className="px-3.5 py-1.5 rounded-xl bg-navy-800 hover:border-gold-400 hover:text-gold-300 text-xs text-slate-200 font-medium border border-navy-700 transition-all"
                  >
                    {cat.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
