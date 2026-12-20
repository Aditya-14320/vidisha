import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Phone,
  MessageSquare,
  MapPin,
  Clock,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  Share2,
  Tag,
  Sparkles,
  Globe,
  Star,
  Navigation,
  Maximize2,
  X,
  ArrowRight,
  Compass,
  Grid
} from 'lucide-react';
import { BRAND_NAME, Business, Category, Offer } from '../types';
import { getEffectiveEntitlement } from '../utils/subscriptionHelpers';
import { BusinessService } from '../services/businessService';
import { CategoryService } from '../services/categoryService';
import { OfferService } from '../services/offerService';
import { BusinessCard } from '../components/business/BusinessCard';
import { ReportModal } from '../components/business/ReportModal';
import { OfferCard } from '../components/business/OfferCard';
import { SEOHead } from '../components/seo/SEOHead';
import { buildLocalBusinessSchema } from '../utils/schemaGenerator';
import { getOptimizedImageUrl, getResponsiveSrcSet } from '../utils/imageOptimizer';
import {
  isBusinessPublished,
  localityMatches,
  getBusinessCanonicalPath,
  getCategoryCanonicalPath,
  getLocalityCanonicalPath
} from '../utils/seoHelpers';

export const BusinessDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [business, setBusiness] = useState<Business | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [similarBusinesses, setSimilarBusinesses] = useState<Business[]>([]);
  const [nearbyBusinesses, setNearbyBusinesses] = useState<Business[]>([]);
  const [relatedCategories, setRelatedCategories] = useState<Category[]>([]);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadBusinessData() {
      if (!slug) return;
      try {
        setLoading(true);
        const biz = await BusinessService.getBusinessBySlug(slug);
        if (biz) {
          if (!isBusinessPublished(biz)) {
            setBusiness(null);
            return;
          }
          setBusiness(biz);
          setSelectedPhoto(biz.coverImageUrl || biz.gallery[0] || null);
          BusinessService.recordInteraction(biz.id, 'view').catch(console.warn);
          const [bizOffers, allPublic, allCategories] = await Promise.all([
            OfferService.getOffersForBusiness(biz.id),
            BusinessService.getPublicBusinesses(),
            CategoryService.getPublicCategories(),
          ]);
          setOffers(bizOffers);

          const similar = allPublic
            .filter((item) => item.id !== biz.id && item.categoryId === biz.categoryId)
            .slice(0, 3);
          setSimilarBusinesses(similar);

          const similarIds = new Set(similar.map((item) => item.id));
          const sameLocality = allPublic.filter(
            (item) => item.id !== biz.id && localityMatches(item.locality, biz.locality)
          );
          const distinctNearby = [
            ...sameLocality.filter((item) => !similarIds.has(item.id)),
            ...sameLocality.filter((item) => similarIds.has(item.id)),
          ].slice(0, 3);
          setNearbyBusinesses(distinctNearby);

          const activeCategoryIds = new Set(allPublic.map((item) => item.categoryId));
          const relatedCats = allCategories
            .filter((cat) => cat.id !== biz.categoryId && cat.isActive !== false && activeCategoryIds.has(cat.id))
            .slice(0, 8);
          setRelatedCategories(
            relatedCats.length > 0
              ? relatedCats
              : allCategories.filter((cat) => cat.id !== biz.categoryId && cat.isActive !== false).slice(0, 6)
          );
        } else {
          setBusiness(null);
        }
      } catch (err) {
        console.error('Failed to load business profile', err);
      } finally {
        setLoading(false);
      }
    }
    loadBusinessData();
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="h-6 w-32 skeleton-shimmer rounded mb-4" />
        <div className="h-72 w-full skeleton-shimmer rounded-3xl mb-6" />
        <div className="space-y-4">
          <div className="h-8 w-2/3 skeleton-shimmer rounded" />
          <div className="h-4 w-1/3 skeleton-shimmer rounded" />
          <div className="h-20 w-full skeleton-shimmer rounded" />
        </div>
      </div>
    );
  }

  if (!business) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <SEOHead
          title="Business Profile Not Found | VIDISHACITY BUSINESS"
          description="This listing is currently unavailable or unpublished on VIDISHACITY BUSINESS."
          noIndex={true}
        />
        <AlertTriangle className="w-14 h-14 text-gold-700 mx-auto mb-4" />
        <h2 className="font-serif text-2xl font-bold text-navy-900 mb-2">Business Profile Not Found</h2>
        <p className="text-sm text-slate-600 mb-8 font-light">
          This listing may have been relocated, closed, or is currently awaiting moderation.
        </p>
        <Link
          to="/"
          className="px-8 py-3 bg-gradient-to-r from-gold-500 to-gold-600 text-navy-950 font-bold rounded-full text-sm shadow-md"
        >
          Return to Home
        </Link>
      </div>
    );
  }

  const cleanPhone = business.phone ? business.phone.replace(/[^0-9+]/g, '') : '';
  const cleanWhatsApp = business.whatsapp ? business.whatsapp.replace(/[^0-9]/g, '') : cleanPhone.replace(/[^0-9]/g, '');

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: `${business.name} — ${BRAND_NAME}`,
        text: `Discover ${business.name} on ${BRAND_NAME}!`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleAction = (type: 'phone' | 'whatsapp' | 'maps') => {
    const mapped = type === 'phone' ? 'call' : type;
    BusinessService.recordInteraction(business.id, mapped).catch(console.warn);
  };

  const businessCanonical = getBusinessCanonicalPath(business);
  const categoryPath = getCategoryCanonicalPath({
    id: business.categoryId,
    slug: business.categorySlug,
  });
  const localityPath = business.locality ? getLocalityCanonicalPath(business.locality) : '/localities';

  const cleanDescSnippet = business.description
    ? business.description.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim().slice(0, 145)
    : '';
  const seoTitle =
    business.seoTitle?.trim() ||
    `${business.name} – ${business.categoryName} in ${business.locality || 'Vidisha'} | ${BRAND_NAME}`;
  const seoDescription =
    business.seoDescription?.trim() ||
    `${business.name} in ${business.locality || 'Vidisha'}, Madhya Pradesh. ${cleanDescSnippet} View address, hours, products, and contact details.`;

  const breadcrumbItems = [
    { name: 'Home', url: '/' },
    { name: 'Categories', url: '/categories' },
    { name: business.categoryName, url: categoryPath },
    ...(business.locality ? [{ name: business.locality, url: localityPath }] : []),
    { name: business.name, url: businessCanonical },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24">
      {/* Comprehensive SEO Head */}
      <SEOHead
        title={seoTitle}
        description={seoDescription}
        canonical={businessCanonical}
        ogType="business.business"
        ogImage={selectedPhoto || business.coverImageUrl || business.gallery?.[0] || 'https://vidishacity.in/logo.png'}
        structuredData={buildLocalBusinessSchema(business)}
        breadcrumbs={breadcrumbItems}
      />

      {/* Visible Semantic Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
        {breadcrumbItems.map((item, idx) => (
          <React.Fragment key={item.url}>
            {idx > 0 && <span className="text-slate-400">/</span>}
            {idx === breadcrumbItems.length - 1 ? (
              <span className="font-semibold text-gold-700 truncate max-w-[200px] sm:max-w-none" aria-current="page">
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

      {/* Navigation Top Actions */}
      <div className="flex items-center justify-between mb-5">
        <Link
          to={categoryPath}
          className="inline-flex items-center space-x-1 text-xs font-semibold text-slate-600 hover:text-gold-700 transition-colors group"
        >
          <ChevronLeft className="w-4 h-4 text-gold-500 group-hover:-translate-x-0.5 transition-transform" />
          <span>Back to {business.categoryName}</span>
        </Link>

        <button
          onClick={handleShare}
          className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-navy-900 bg-ivory-200 border border-ivory-300 hover:border-gold-500/50 shadow-sm transition-all"
        >
          <Share2 className="w-3.5 h-3.5 text-gold-700" />
          <span>{copiedLink ? 'Link Copied!' : 'Share'}</span>
        </button>
      </div>

      {/* Main Cover & Gallery Section */}
      <div className="bg-white rounded-3xl border border-ivory-300 overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.6)] mb-8">
        {(() => {
          const rawCandidate = selectedPhoto || business.coverImageUrl || business.gallery?.[0] || '';
          const currentPhoto = rawCandidate && !rawCandidate.includes('1548013146-72479768bada') ? rawCandidate : '';
          const isPremiumActive = getEffectiveEntitlement(business).canUsePremiumFeatures;

          if (!currentPhoto) {
            return (
              <div className="relative h-56 sm:h-72 w-full bg-gradient-to-br from-navy-900 to-navy-800 flex flex-col items-center justify-center text-white p-6">
                <div className="w-16 h-16 rounded-2xl bg-white/10 border border-gold-400/40 flex items-center justify-center mb-3 text-2xl font-serif font-bold text-gold-800">
                  {business.name.charAt(0)}
                </div>
                <p className="text-sm text-ivory-200 font-medium">{business.categoryName}</p>
                <div className="absolute top-4 left-4 flex flex-wrap gap-2 items-center">
                  {isPremiumActive && (
                    <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold bg-gold-500 text-navy-950 uppercase tracking-wider shadow-lg">
                      <Star className="w-3.5 h-3.5 fill-navy-950 text-navy-950" />
                      <span>Premium Featured</span>
                    </span>
                  )}
                  <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold bg-navy-950/70 text-white border border-white/20">
                    <CheckCircle2 className="w-3.5 h-3.5 text-gold-700" />
                    <span>Verified Business</span>
                  </span>
                </div>
              </div>
            );
          }

          const heroOptimized = getOptimizedImageUrl(currentPhoto, {
            width: 1600,
            quality: 'best',
            format: 'auto',
            crop: 'limit'
          });
          const heroSrcSet = getResponsiveSrcSet(currentPhoto, [640, 1024, 1400, 1800], {
            quality: 'best',
            format: 'auto',
            crop: 'limit'
          });
          const ambientBlur = getOptimizedImageUrl(currentPhoto, {
            width: 300,
            quality: 'good',
            format: 'auto'
          });

          return (
            <>
              <div
                className="relative h-64 sm:h-96 w-full bg-ivory-200 group cursor-zoom-in overflow-hidden"
                onClick={() => setLightboxOpen(true)}
              >
                {/* Ambient backdrop for smooth aspect ratio blending */}
                <img
                  src={ambientBlur}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-40 scale-110 pointer-events-none"
                />

                {/* Main Sharp Profile Image */}
                <img
                  src={heroOptimized}
                  srcSet={heroSrcSet || undefined}
                  sizes="(max-width: 1024px) 100vw, 1200px"
                  width={1200}
                  height={675}
                  fetchPriority="high"
                  alt={`${business.name} – ${business.categoryName} in ${business.locality || 'Vidisha'}, Madhya Pradesh`}
                  className="relative z-10 w-full h-full object-cover transition-opacity duration-300"
                  decoding="async"
                />

                {/* Ambient dark gradient overlay */}
                <div className="absolute inset-0 z-10 bg-gradient-to-t from-navy-950/70 via-transparent to-black/30 pointer-events-none" />

                {/* Badges Overlay */}
                <div className="absolute top-4 left-4 flex flex-wrap gap-2 items-center z-20 pointer-events-none">
                  {isPremiumActive && (
                    <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold bg-gradient-to-r from-gold-500 to-gold-600 text-navy-950 uppercase tracking-wider shadow-lg">
                      <Star className="w-3.5 h-3.5 fill-navy-950 text-navy-950" />
                      <span>Premium Featured</span>
                    </span>
                  )}
                  <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold bg-ivory-200/90 text-navy-900 border border-ivory-300 backdrop-blur-md shadow-md">
                    <CheckCircle2 className="w-3.5 h-3.5 text-gold-700" />
                    <span>Verified Business</span>
                  </span>
                </div>

                {/* View Fullscreen Photo Pill */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxOpen(true);
                  }}
                  className="absolute bottom-4 right-4 z-20 px-3 py-1.5 rounded-full text-xs font-semibold bg-black/60 hover:bg-black/80 text-white backdrop-blur-md border border-white/20 transition-all flex items-center space-x-1.5 opacity-90 group-hover:opacity-100 shadow-lg"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-gold-700" />
                  <span>View Full Photo</span>
                </button>
              </div>

              {/* Thumbnail Gallery Row */}
              {business.gallery && business.gallery.length > 1 && (
                <div className="p-3 bg-ivory-100 flex items-center space-x-3 overflow-x-auto border-b border-ivory-200">
                  {business.gallery.map((photo, index) => (
                    <button
                      key={index}
                      onClick={() => setSelectedPhoto(photo)}
                      className={`relative w-20 h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-all ${
                        (selectedPhoto === photo || (!selectedPhoto && index === 0 && !business.coverImageUrl))
                          ? 'border-gold-500 scale-105 shadow-md'
                          : 'border-transparent opacity-60 hover:opacity-100 hover:border-ivory-300'
                      }`}
                    >
                      <img
                        src={getOptimizedImageUrl(photo, { width: 240, height: 180, crop: 'fill', quality: 'best', format: 'auto' })}
                        alt={`${business.name} - Gallery Photo ${index + 1}`}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </>
          );
        })()}

        {/* Profile Header Details */}
        <div className="p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
            <div className="flex-1">
              <div className="flex items-center space-x-2 text-xs font-bold text-gold-700 mb-1 uppercase tracking-wider">
                <span>{business.categoryName}</span>
                {business.subcategory && (
                  <>
                    <span className="text-slate-400">•</span>
                    <span className="text-slate-600 font-medium">{business.subcategory}</span>
                  </>
                )}
              </div>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight mb-2">
                <span>{business.name}</span>
                <span className="text-base sm:text-lg font-normal text-gold-700 block sm:inline sm:ml-2">
                  – {business.categoryName} in Vidisha
                </span>
              </h1>
              <p className="text-sm text-slate-700 flex items-center space-x-1.5 mb-3 font-light">
                <MapPin className="w-4 h-4 text-gold-700 shrink-0" />
                <span>{business.address}, {business.locality}, Vidisha, MP</span>
              </p>

              {business.lastVerifiedAt && (
                <div className="text-xs text-slate-600 flex items-center space-x-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-gold-700" />
                  <span>Verified by VIDISHACITY BUSINESS Admin: {business.lastVerifiedAt}</span>
                </div>
              )}
            </div>

            {/* Quick Contact Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              {business.phone && (
                <a
                  href={`tel:${cleanPhone}`}
                  onClick={() => handleAction('phone')}
                  className="px-6 py-3 rounded-full bg-gradient-to-r from-gold-500 to-gold-600 hover:from-gold-400 hover:to-gold-500 text-navy-950 font-bold text-sm shadow-md flex items-center justify-center space-x-2 transition-all active:scale-95"
                >
                  <Phone className="w-4 h-4" />
                  <span>Call {business.phone}</span>
                </a>
              )}

              {business.whatsapp && (
                <a
                  href={`https://wa.me/${cleanWhatsApp}?text=${encodeURIComponent(`Hello ${business.name}, I am reaching out via VIDISHACITY BUSINESS.`)}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => handleAction('whatsapp')}
                  className="px-6 py-3 rounded-full bg-ivory-200 border border-gold-500/40 text-gold-800 hover:bg-ivory-300 font-semibold text-sm shadow-sm flex items-center justify-center space-x-2 transition-all active:scale-95"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>WhatsApp Inquiry</span>
                </a>
              )}

              <a
                href={business.mapUrl || `https://maps.google.com/?q=${encodeURIComponent(`${business.name} ${business.locality} Vidisha`)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleAction('maps')}
                className="px-5 py-3 rounded-full bg-ivory-200 border border-gold-500/40 text-gold-800 hover:bg-ivory-300 font-semibold text-sm shadow-sm flex items-center justify-center space-x-2 transition-all active:scale-95"
              >
                <Navigation className="w-4 h-4 text-gold-700" />
                <span>Get Directions</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Grid: Details & Side Info */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* About Section */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-ivory-300 shadow-md">
            <h2 className="font-serif text-lg font-bold text-navy-900 mb-4 pb-3 border-b border-ivory-200 flex items-center space-x-2">
              <span>About {business.name}</span>
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line font-light">
              {business.description}
            </p>

            {/* Services & Specialties */}
            {business.services && business.services.length > 0 && (
              <div className="mt-6 pt-6 border-t border-ivory-200">
                <h3 className="text-xs font-bold uppercase tracking-widest text-gold-700 mb-3">
                  Services & Specialties
                </h3>
                <div className="flex flex-wrap gap-2">
                  {business.services.map((srv, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1.5 rounded-full bg-ivory-200 text-slate-800 text-xs font-medium border border-ivory-300 hover:border-gold-500/40 transition-colors"
                    >
                      {srv}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Product Catalog / Menu */}
          {business.catalog && business.catalog.length > 0 && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-ivory-300 shadow-md">
              <h2 className="font-serif text-lg font-bold text-navy-900 mb-4 pb-3 border-b border-ivory-200">
                Featured Items & Pricing
              </h2>
              <div className="divide-y divide-ivory-200">
                {business.catalog.map((item, idx) => (
                  <div key={idx} className="py-3.5 flex items-start justify-between">
                    <div>
                      <h4 className="text-sm font-semibold text-navy-900">{item.name}</h4>
                      {item.description && (
                        <p className="text-xs text-slate-600 mt-0.5 font-light">{item.description}</p>
                      )}
                    </div>
                    {item.price !== undefined && (
                      <span className="text-sm font-bold text-gold-700 ml-4">
                        ₹{item.price}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Active Offers from this business */}
          {offers.length > 0 && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-ivory-300 shadow-md">
              <div className="flex items-center space-x-2.5 mb-4 pb-3 border-b border-ivory-200">
                <Tag className="w-5 h-5 text-gold-700" />
                <h2 className="font-serif text-lg font-bold text-navy-900">
                  Exclusive Offers & Promotions
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {offers.map(offer => (
                  <OfferCard key={offer.id} offer={offer} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar Info Column */}
        <div className="space-y-5">
          {/* Timings & Opening Hours Card */}
          <div className="bg-white rounded-3xl p-6 border border-ivory-300 shadow-md">
            <h3 className="font-serif text-base font-bold text-navy-900 mb-4 flex items-center space-x-2">
              <Clock className="w-4 h-4 text-gold-700" />
              <span>Business Hours</span>
            </h3>

            <div className="space-y-2.5 text-sm text-slate-700">
              <div className="flex justify-between items-center py-1.5 border-b border-ivory-200">
                <span className="text-slate-600 text-xs font-medium">Opening Hours</span>
                <span className="font-semibold text-xs text-navy-900">
                  {typeof business.openingHours === 'string' && business.openingHours.trim()
                    ? business.openingHours
                    : 'Contact for timings'}
                </span>
              </div>
              <div className="flex justify-between items-center py-1.5">
                <span className="text-slate-600 text-xs font-medium">Weekly Off</span>
                <span className="font-semibold text-xs text-gold-700">
                  {business.weeklyOff || 'Open all 7 days'}
                </span>
              </div>
            </div>
          </div>

          {/* Location & Directions Card */}
          <div className="bg-white rounded-3xl p-6 border border-ivory-300 shadow-md">
            <h3 className="font-serif text-base font-bold text-navy-900 mb-3 flex items-center space-x-2">
              <MapPin className="w-4 h-4 text-gold-700" />
              <span>Location & Map</span>
            </h3>

            <p className="text-xs text-slate-600 mb-4 leading-relaxed font-light">
              {business.address},{' '}
              {business.locality ? (
                <Link to={localityPath} className="text-gold-700 hover:underline font-medium">
                  {business.locality}
                </Link>
              ) : (
                'Vidisha'
              )}
              , Vidisha, Madhya Pradesh.
            </p>

            <a
              href={business.mapUrl || `https://maps.google.com/?q=${encodeURIComponent(`${business.name} ${business.locality} Vidisha`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 px-4 rounded-full bg-gradient-to-r from-gold-500 to-gold-600 hover:from-gold-400 hover:to-gold-500 text-navy-950 font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-md active:scale-95"
            >
              <Navigation className="w-3.5 h-3.5 text-navy-950" />
              <span>Get Directions</span>
              <ExternalLink className="w-3.5 h-3.5 text-navy-950/80 ml-0.5" />
            </a>

            <div className="mt-4 pt-3 border-t border-ivory-200 flex flex-wrap gap-2 text-[11px]">
              <Link
                to={categoryPath}
                className="px-3 py-1 rounded-full bg-ivory-200 border border-ivory-300 text-slate-700 hover:border-gold-500/40 hover:text-gold-700 transition-colors"
              >
                More {business.categoryName}
              </Link>
              {business.locality && (
                <Link
                  to={localityPath}
                  className="px-3 py-1 rounded-full bg-ivory-200 border border-ivory-300 text-slate-700 hover:border-gold-500/40 hover:text-gold-700 transition-colors"
                >
                  More in {business.locality}
                </Link>
              )}
            </div>
          </div>

          {/* Website */}
          {business.websiteUrl && (
            <div className="bg-white rounded-3xl p-6 border border-ivory-300 shadow-md">
              <h3 className="font-serif text-base font-bold text-navy-900 mb-3 flex items-center space-x-2">
                <Globe className="w-4 h-4 text-gold-700" />
                <span>Official Website</span>
              </h3>
              <a
                href={business.websiteUrl}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-gold-700 hover:underline truncate block transition-colors"
              >
                {business.websiteUrl}
              </a>
            </div>
          )}

          {/* Report Incorrect Info Button */}
          <div className="p-4 bg-white rounded-2xl border border-ivory-300 text-center">
            <p className="text-xs text-slate-600 mb-2 font-light">
              Is something incorrect or outdated with this profile?
            </p>
            <button
              onClick={() => setReportModalOpen(true)}
              className="text-xs font-semibold text-slate-600 hover:text-rose-400 inline-flex items-center space-x-1.5 transition-colors"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
              <span>Report Incorrect Information</span>
            </button>
          </div>
        </div>
      </div>

      {/* Related Business Discovery Section */}
      <section className="mt-12 space-y-10" aria-label="Related business discovery in Vidisha">
        {/* Similar Businesses in Same Category */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-ivory-300 shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5 pb-3 border-b border-ivory-200">
            <div>
              <h2 className="font-serif text-xl font-bold text-navy-900">
                Similar {business.categoryName} in Vidisha
              </h2>
              <p className="text-xs text-slate-600 font-light mt-0.5">
                Compare other verified {business.categoryName.toLowerCase()} listed on VIDISHACITY BUSINESS.
              </p>
            </div>
            <Link
              to={categoryPath}
              className="text-xs font-bold text-gold-700 hover:text-gold-800 inline-flex items-center space-x-1 shrink-0"
            >
              <span>All {business.categoryName}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {similarBusinesses.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {similarBusinesses.map((item) => (
                <BusinessCard key={item.id} business={item} />
              ))}
            </div>
          ) : (
            <div className="p-5 rounded-2xl bg-ivory-200 border border-ivory-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-slate-700 font-light">
                Explore the full {business.categoryName.toLowerCase()} guide for Vidisha, or browse nearby options across the city.
              </p>
              <Link
                to={categoryPath}
                className="px-4 py-2 rounded-full bg-gold-500 hover:bg-gold-400 text-navy-950 font-bold text-xs shrink-0 text-center transition-colors"
              >
                Explore {business.categoryName}
              </Link>
            </div>
          )}
        </div>

        {/* Nearby Businesses in Same Locality */}
        {business.locality && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-ivory-300 shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5 pb-3 border-b border-ivory-200">
              <div>
                <h2 className="font-serif text-xl font-bold text-navy-900">
                  Nearby Businesses in {business.locality}
                </h2>
                <p className="text-xs text-slate-600 font-light mt-0.5">
                  Other verified shops and services operating around {business.locality}, Vidisha.
                </p>
              </div>
              <Link
                to={localityPath}
                className="text-xs font-bold text-gold-700 hover:text-gold-800 inline-flex items-center space-x-1 shrink-0"
              >
                <span>All in {business.locality}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {nearbyBusinesses.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {nearbyBusinesses.map((item) => (
                  <BusinessCard key={item.id} business={item} />
                ))}
              </div>
            ) : (
              <div className="p-5 rounded-2xl bg-ivory-200 border border-ivory-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-xs text-slate-700 font-light">
                  Discover local market information, landmarks, and businesses in {business.locality}, Vidisha.
                </p>
                <Link
                  to={localityPath}
                  className="px-4 py-2 rounded-full bg-[#24242e] hover:bg-gold-500 hover:text-navy-950 text-gold-700 font-bold text-xs shrink-0 text-center border border-gold-500/30 transition-colors"
                >
                  Visit {business.locality} Guide
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Related Categories & Explore More in Vidisha */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl p-6 border border-ivory-300 shadow-md">
            <h2 className="font-serif text-lg font-bold text-navy-900 mb-3 flex items-center space-x-2">
              <Grid className="w-4 h-4 text-gold-700" />
              <span>Related Categories in Vidisha</span>
            </h2>
            <div className="flex flex-wrap gap-2">
              {relatedCategories.map((cat) => (
                <Link
                  key={cat.id}
                  to={getCategoryCanonicalPath(cat)}
                  className="px-3.5 py-2 rounded-xl bg-ivory-200 hover:bg-gold-500 hover:text-navy-950 text-xs font-semibold text-slate-700 border border-[#2e2e3a] transition-all"
                >
                  {cat.name}
                </Link>
              ))}
              <Link
                to="/categories"
                className="px-3.5 py-2 rounded-xl bg-ivory-200 text-gold-700 hover:underline text-xs font-semibold border border-[#2e2e3a]"
              >
                All Categories →
              </Link>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-ivory-300 shadow-md">
            <h2 className="font-serif text-lg font-bold text-navy-900 mb-3 flex items-center space-x-2">
              <Compass className="w-4 h-4 text-gold-700" />
              <span>Explore More Businesses in Vidisha</span>
            </h2>
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'All Shops in Vidisha', url: '/shops-in-vidisha' },
                { label: 'Restaurants in Vidisha', url: '/restaurants-in-vidisha' },
                { label: 'Cafes in Vidisha', url: '/cafes-in-vidisha' },
                { label: 'Hotels in Vidisha', url: '/hotels-in-vidisha' },
                { label: 'Doctors in Vidisha', url: '/doctors-in-vidisha' },
                { label: 'Hospitals in Vidisha', url: '/hospitals-in-vidisha' },
                { label: 'Coaching in Vidisha', url: '/coaching-in-vidisha' },
                { label: 'Gyms in Vidisha', url: '/gyms-in-vidisha' },
                { label: 'Pet Shops in Vidisha', url: '/pet-shops-in-vidisha' },
                { label: 'Real Estate in Vidisha', url: '/real-estate-in-vidisha' },
                { label: 'Lawyers in Vidisha', url: '/lawyers-in-vidisha' },
                { label: 'Browse Localities', url: '/localities' },
              ].map((item) => (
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
        </div>
      </section>

      {/* Fullscreen High-Resolution Lightbox Modal */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-5 right-5 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors z-50"
            title="Close photo"
          >
            <X className="w-6 h-6" />
          </button>

          <div
            className="relative max-w-5xl max-h-[90vh] flex flex-col items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const fullPhoto = selectedPhoto || business.coverImageUrl || business.gallery?.[0];
              const highResUrl = getOptimizedImageUrl(fullPhoto, {
                width: 2000,
                quality: 'best',
                format: 'auto'
              });

              return (
                <>
                  <img
                    src={highResUrl}
                    alt={business.name}
                    className="max-w-full max-h-[82vh] object-contain rounded-2xl shadow-2xl border border-white/10"
                  />
                  <div className="mt-3 flex items-center justify-between w-full px-2 text-xs text-slate-300">
                    <span className="font-semibold text-navy-900">{business.name}</span>
                    <a
                      href={fullPhoto || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-gold-700 hover:text-gold-800 underline inline-flex items-center space-x-1"
                    >
                      <span>Open Original File</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Report Modal */}
      <ReportModal
        business={business}
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
      />
    </div>
  );
};
