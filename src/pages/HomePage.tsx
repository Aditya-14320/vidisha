import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Tag,
  ArrowRight,
  Star,
  MapPin,
  ShieldCheck,
  Search,
  PhoneCall,
  TrendingUp,
  Plus
} from 'lucide-react';
import { BRAND_NAME, BRAND_TAGLINE, Category, Business, Offer } from '../types';
import { StorageService } from '../services/storageService';
import { CategoryService } from '../services/categoryService';
import { BusinessService } from '../services/businessService';
import { OfferService } from '../services/offerService';
import { CORE_LOCALITIES } from '../data/localityData';
import { getLocalityCanonicalPath } from '../utils/seoHelpers';
import { SearchBanner } from '../components/common/SearchBanner';
import { CategoryCard } from '../components/common/CategoryCard';
import { BusinessCard } from '../components/business/BusinessCard';
import { OfferCard } from '../components/business/OfferCard';
import { BannerDisplay } from '../components/business/BannerDisplay';
import { BusinessCardSkeleton, CategoryCardSkeleton } from '../components/common/SkeletonCard';
import { SEOHead } from '../components/seo/SEOHead';
import { buildWebSiteSchema } from '../utils/schemaGenerator';

export const HomePage: React.FC = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [featuredPremium, setFeaturedPremium] = useState<Business[]>([]);
  const [popularBusinesses, setPopularBusinesses] = useState<Business[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [localities, setLocalities] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadHomeData() {
      try {
        setLoading(true);
        const [cats, premium, popular, publicOffers, locList] = await Promise.all([
          CategoryService.getPublicCategories(),
          BusinessService.getFeaturedSponsored(4),
          BusinessService.getPublicBusinesses(),
          OfferService.getPublicOffers(),
          StorageService.getLocalities(),
        ]);

        setCategories(cats);
        setFeaturedPremium(premium);
        // Popular local businesses list (Premium first, then Standard rotated fairly on refresh)
        setPopularBusinesses(popular.slice(0, 6));
        setOffers(publicOffers);
        setLocalities(
          locList.filter((l) => l && l !== 'Other / Outskirts').slice(0, 12)
        );
      } catch (err) {
        console.error('Failed to load homepage data', err);
      } finally {
        setLoading(false);
      }
    }

    loadHomeData();

    const unsubscribe = StorageService.subscribeToBusinesses(
      () => {
        loadHomeData();
      },
      { onlyApproved: true }
    );

    return () => {
      unsubscribe();
    };
  }, []);

  const displayLocalities =
    localities.length > 0
      ? localities.map((name) => ({ name, slug: getLocalityCanonicalPath(name) }))
      : CORE_LOCALITIES.map((l) => ({ name: l.name, slug: getLocalityCanonicalPath(l.slug) }));

  return (
    <div className="w-full bg-ivory-100">
      <SEOHead
        title={`${BRAND_NAME} – ${BRAND_TAGLINE}`}
        description="Connecting Vidisha with Local Businesses. Discover the best shops, restaurants, hotels, doctors, coaching classes, gyms and local services in Vidisha, Madhya Pradesh."
        canonical="/"
        ogType="website"
        ogImage="https://vidishacity.in/images/sanchi-stupa.jpg"
        structuredData={buildWebSiteSchema()}
      />

      {/* Sections 2 & 3: Hero (Single Sanchi Stupa Photograph) + Prominent Business Search Bar */}
      <SearchBanner categories={categories} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 space-y-12 sm:space-y-16">
        {/* Section 4: Popular Business Categories */}
        <section>
          <div className="flex items-end justify-between mb-6 pb-3 border-b border-ivory-300">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-gold-700 mb-1">
                Browse by Sector
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900">
                Popular Business Categories
              </h2>
            </div>
            <Link
              to="/categories"
              className="inline-flex items-center space-x-1 text-xs sm:text-sm font-semibold text-navy-900 hover:text-gold-700 transition-colors shrink-0"
            >
              <span>All Categories</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 sm:gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <CategoryCardSkeleton key={i} />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 sm:gap-4">
              {categories.slice(0, 8).map((cat) => (
                <CategoryCard key={cat.id} category={cat} compact />
              ))}
            </div>
          )}
        </section>

        {/* Section 5: Featured / Premium Businesses */}
        <section className="bg-white rounded-3xl p-5 sm:p-8 border border-ivory-300 shadow-card">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-ivory-200">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-navy-900 text-gold-400 flex items-center justify-center shrink-0">
                <Star className="w-5 h-5 fill-gold-400 text-gold-400" />
              </div>
              <div>
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-navy-900">
                  Featured &amp; Premium Businesses
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Highlighted local establishments across Vidisha
                </p>
              </div>
            </div>
            <span className="self-start sm:self-auto text-[11px] font-bold bg-gold-50 text-gold-800 px-3 py-1 rounded-full uppercase tracking-wider border border-gold-300">
              Sponsored / Premium
            </span>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {Array.from({ length: 4 }).map((_, i) => (
                <BusinessCardSkeleton key={i} />
              ))}
            </div>
          ) : featuredPremium.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {featuredPremium.map((biz) => (
                <BusinessCard key={biz.id} business={biz} priorityBadge="Featured" />
              ))}
            </div>
          ) : (
            <div className="text-center py-10 bg-ivory-100 rounded-2xl border border-dashed border-ivory-300">
              <p className="text-sm text-slate-600 mb-3">
                Feature your Vidisha business at the top of local search results.
              </p>
              <Link
                to="/pricing"
                className="inline-flex items-center space-x-1.5 text-sm font-semibold text-navy-900 hover:text-gold-700"
              >
                <span>View Premium Plans</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </section>

        {/* Active Homepage Advertising Banner (Admin Managed) */}
        <BannerDisplay placement="homepage_hero" />

        {/* Section 6: Explore Businesses by Locality */}
        <section>
          <div className="flex items-end justify-between mb-6 pb-3 border-b border-ivory-300">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-ivory-200 text-navy-900 flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5 text-gold-600" />
              </div>
              <div>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900">
                  Explore Businesses by Locality
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Find trusted shops and services right in your Vidisha neighbourhood
                </p>
              </div>
            </div>
            <Link
              to="/localities"
              className="inline-flex items-center space-x-1 text-xs sm:text-sm font-semibold text-navy-900 hover:text-gold-700 transition-colors shrink-0"
            >
              <span>All Areas</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {displayLocalities.slice(0, 8).map((loc) => (
              <Link
                key={loc.slug}
                to={loc.slug}
                className="bg-white rounded-xl border border-ivory-300 hover:border-gold-400 shadow-card hover:shadow-card-hover px-4 py-4 flex items-center justify-between transition-all group"
              >
                <div className="flex items-center space-x-2.5 min-w-0">
                  <MapPin className="w-4 h-4 text-gold-600 shrink-0" />
                  <span className="text-sm font-semibold text-navy-900 group-hover:text-gold-700 truncate">
                    {loc.name}
                  </span>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-gold-600 group-hover:translate-x-0.5 transition-all shrink-0" />
              </Link>
            ))}
          </div>

          {/* Targeted Local SEO Search Links */}
          <div className="mt-6 flex flex-wrap gap-2">
            {[
              { label: 'Restaurants in Vidisha', to: '/restaurants-in-vidisha' },
              { label: 'Cafes in Vidisha', to: '/cafes-in-vidisha' },
              { label: 'Hotels in Vidisha', to: '/hotels-in-vidisha' },
              { label: 'Doctors in Vidisha', to: '/doctors-in-vidisha' },
              { label: 'Coaching Classes', to: '/coaching-in-vidisha' },
              { label: 'Gyms in Vidisha', to: '/gyms-in-vidisha' },
              { label: 'Shops in Vidisha', to: '/shops-in-vidisha' },
              { label: 'Lawyers in Vidisha', to: '/lawyers-in-vidisha' },
              { label: 'Real Estate', to: '/real-estate-in-vidisha' },
              { label: 'Pet Shops & Vet Care', to: '/pet-shops-in-vidisha' },
              { label: 'Medical Stores', to: '/medical-stores-in-vidisha' },
              { label: 'Grocery Shops', to: '/grocery-shops-in-vidisha' },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="px-3 py-1.5 rounded-full bg-white hover:bg-navy-900 text-xs font-medium text-slate-700 hover:text-white border border-ivory-300 transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </section>

        {/* Section 7: Popular Local Businesses */}
        <section>
          <div className="flex items-end justify-between mb-6 pb-3 border-b border-ivory-300">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-gold-700 mb-1">
                Verified Directory
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900">
                Popular Local Businesses
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                Premium listings appear first; Standard listings rotate on every refresh for fair visibility
              </p>
            </div>
            <Link
              to="/search"
              className="inline-flex items-center space-x-1 text-xs sm:text-sm font-semibold text-navy-900 hover:text-gold-700 transition-colors shrink-0"
            >
              <span>View All</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {Array.from({ length: 3 }).map((_, i) => (
                <BusinessCardSkeleton key={i} />
              ))}
            </div>
          ) : popularBusinesses.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {popularBusinesses.map((biz) => (
                <BusinessCard key={biz.id} business={biz} />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-ivory-300 p-8 text-center text-sm text-slate-600">
              Verified local businesses will appear here once approved.
            </div>
          )}
        </section>

        {/* Mid-page Advertising Banner */}
        <BannerDisplay placement="homepage_mid" />

        {/* Section 8: Offers and Promotions */}
        <section>
          <div className="flex items-end justify-between mb-6 pb-3 border-b border-ivory-300">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-gold-50 border border-gold-300 text-gold-700 flex items-center justify-center shrink-0">
                <Tag className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900">
                  Offers &amp; Promotions
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Exclusive deals shared by participating Vidisha businesses
                </p>
              </div>
            </div>
            <Link
              to="/offers"
              className="inline-flex items-center space-x-1 text-xs sm:text-sm font-semibold text-navy-900 hover:text-gold-700 transition-colors shrink-0"
            >
              <span>All Offers</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {offers.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {offers.slice(0, 3).map((offer) => (
                <OfferCard key={offer.id} offer={offer} />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-ivory-300 p-8 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-card">
              <div>
                <h3 className="font-serif text-lg font-bold text-navy-900">
                  Promote Your Store Offers to Vidisha Shoppers
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  Priority Listing members get 1 month Offers Page promotion, 1 eligible in-store offer/campaign, and a 7-day homepage slide banner.
                </p>
              </div>
              <Link
                to="/pricing"
                className="px-5 py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold shrink-0 transition-colors"
              >
                Explore Plans
              </Link>
            </div>
          )}
        </section>

        {/* Section 9: Why Choose VidishaCity Business? */}
        <section>
          <div className="text-center max-w-2xl mx-auto mb-8">
            <p className="text-[11px] font-bold uppercase tracking-widest text-gold-700 mb-1.5">
              Built for Vidisha’s Local Economy
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900">
              Why Choose VidishaCity Business?
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              {BRAND_TAGLINE} Everything residents and business owners need on one trusted local platform.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: ShieldCheck,
                title: 'Verified Local Listings',
                desc: 'Every business is manually reviewed and verified by our team before going live — no spam or fake profiles.',
              },
              {
                icon: Search,
                title: 'Local Search & SEO',
                desc: 'Dedicated category, locality, and business profile pages help Vidisha customers find you on Google.',
              },
              {
                icon: PhoneCall,
                title: 'Direct Call & WhatsApp',
                desc: 'Customers contact your shop directly by phone, WhatsApp, or Google Maps with zero commissions.',
              },
              {
                icon: TrendingUp,
                title: 'Flexible Transparent Plans',
                desc: 'Choose Basic Listing from ₹1,499 / 3 months or upgrade to Priority Listing from ₹2,499 / 3 months for top paid placement.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="bg-white rounded-2xl border border-ivory-300 shadow-card p-6"
                >
                  <div className="w-11 h-11 rounded-xl bg-navy-900 text-gold-400 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-serif text-lg font-bold text-navy-900 mb-2">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 10: List Your Business CTA */}
        <section className="bg-navy-900 text-white rounded-3xl p-8 sm:p-12 shadow-luxury relative overflow-hidden">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-2xl">
              <span className="inline-block px-3 py-1 rounded-full bg-white/10 border border-gold-400/40 text-gold-300 text-[11px] font-semibold uppercase tracking-widest mb-3">
                For Shops, Professionals &amp; Services
              </span>
              <h2 className="font-serif text-2xl sm:text-4xl font-bold tracking-tight text-white mb-3">
                Grow Your Business in Vidisha Today
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Get your dedicated digital profile on vidishacity.in. Basic Listing starts at{' '}
                <strong className="text-white">₹1,499 / 3 months</strong>, or choose Priority Listing starting at{' '}
                <strong className="text-gold-300">₹2,499 / 3 months</strong> for top paid visibility, offers promotion &amp; a 7-day homepage banner.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
              <Link
                to="/list-your-business"
                className="inline-flex items-center justify-center space-x-2 px-7 py-3.5 rounded-lg bg-gold-500 hover:bg-gold-400 text-navy-950 font-bold text-sm transition-colors shadow-sm"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>List Your Business</span>
              </Link>
              <Link
                to="/pricing"
                className="inline-flex items-center justify-center px-7 py-3.5 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/25 font-semibold text-sm transition-colors"
              >
                Compare Pricing Plans
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
