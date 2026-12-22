import React from 'react';
import { Link } from 'react-router-dom';
import {
  Phone,
  MessageSquare,
  MapPin,
  Star,
  CheckCircle2,
  ArrowRight,
  Building2
} from 'lucide-react';
import { Business } from '../../types';
import { BusinessService } from '../../services/businessService';
import { getOptimizedImageUrl, getResponsiveSrcSet } from '../../utils/imageOptimizer';
import { getBusinessCanonicalPath } from '../../utils/seoHelpers';
import { getEffectiveEntitlement } from '../../utils/subscriptionHelpers';

interface BusinessCardProps {
  business: Business;
  priorityBadge?: string;
}

export const BusinessCard: React.FC<BusinessCardProps> = ({ business, priorityBadge }) => {
  const businessPath = getBusinessCanonicalPath(business);
  const entitlement = getEffectiveEntitlement(business);
  const isPremium = entitlement.canUsePremiumFeatures;

  const handleCallClick = () => {
    BusinessService.recordInteraction(business.id, 'call').catch(console.warn);
  };

  const handleWhatsAppClick = () => {
    BusinessService.recordInteraction(business.id, 'whatsapp').catch(console.warn);
  };

  const cleanPhone = business.phone ? business.phone.replace(/[^0-9+]/g, '') : '';
  const cleanWhatsApp = business.whatsapp
    ? business.whatsapp.replace(/[^0-9]/g, '')
    : cleanPhone.replace(/[^0-9]/g, '');

  const rawImage = business.coverImageUrl || business.gallery?.[0] || '';
  const hasPhoto = Boolean(rawImage && !rawImage.includes('1548013146-72479768bada'));
  const optimizedCover = hasPhoto
    ? getOptimizedImageUrl(rawImage, {
        width: 800,
        height: 520,
        crop: 'fill',
        quality: 'best',
        format: 'auto',
      })
    : '';
  const coverSrcSet = hasPhoto
    ? getResponsiveSrcSet(rawImage, [400, 600, 800], {
        height: 520,
        crop: 'fill',
        quality: 'best',
        format: 'auto',
      })
    : '';

  const hasGenuineRating = Boolean(business.rating && business.reviewCount && business.reviewCount > 0);
  const altText = `${business.name} – ${business.categoryName} in ${business.locality || 'Vidisha'}, Madhya Pradesh`;

  return (
    <article
      className={`bg-white rounded-2xl border shadow-card hover:shadow-card-hover transition-all duration-200 overflow-hidden flex flex-col group ${
        isPremium ? 'border-gold-400/70' : 'border-ivory-300'
      }`}
    >
      {/* Top Media */}
      <Link to={businessPath} className="relative h-44 sm:h-48 w-full bg-ivory-200 overflow-hidden block">
        {hasPhoto ? (
          <img
            src={optimizedCover}
            srcSet={coverSrcSet || undefined}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            width={800}
            height={520}
            alt={altText}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 ease-out"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-navy-900 to-navy-800 text-ivory-100 p-4">
            <div className="w-12 h-12 rounded-xl bg-white/10 border border-gold-400/40 flex items-center justify-center mb-2">
              <Building2 className="w-6 h-6 text-gold-300" />
            </div>
            <span className="text-xs font-medium text-ivory-200/90 text-center line-clamp-1">
              {business.categoryName}
            </span>
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-navy-950/75 via-navy-950/20 to-transparent pointer-events-none" />

        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 items-center z-10">
          {isPremium ? (
            <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-navy-900/95 text-gold-300 border border-gold-400/60 uppercase tracking-wider shadow-sm">
              <Star className="w-3 h-3 fill-gold-400 text-gold-400" />
              <span>{priorityBadge || 'Gold Priority • Paid'}</span>
            </span>
          ) : priorityBadge ? (
            <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-white/95 text-navy-900 border border-ivory-300 uppercase tracking-wider shadow-sm">
              <span>{priorityBadge}</span>
            </span>
          ) : business.approvalStatus === 'approved' ? (
            <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-white/95 text-emerald-800 border border-emerald-200 uppercase tracking-wider shadow-sm">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              <span>Verified Merchant</span>
            </span>
          ) : null}
        </div>

        {/* Bottom Overlay */}
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs text-white z-10">
          <span className="inline-flex items-center space-x-1 font-medium drop-shadow-sm truncate">
            <MapPin className="w-3.5 h-3.5 text-gold-300 shrink-0" />
            <span className="truncate">{business.locality || 'Vidisha'}</span>
          </span>

          {hasGenuineRating && (
            <span className="inline-flex items-center space-x-1 bg-navy-950/70 backdrop-blur-sm px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0">
              <Star className="w-3 h-3 fill-gold-400 text-gold-400" />
              <span>
                {Number(business.rating).toFixed(1)} ({business.reviewCount})
              </span>
            </span>
          )}
        </div>
      </Link>

      {/* Body */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-1.5 text-[11px]">
          <span className="font-semibold text-gold-700 uppercase tracking-wider truncate">
            {business.categoryName}
          </span>
          <span className="inline-flex items-center space-x-1 text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-semibold shrink-0 text-[10px]">
            <CheckCircle2 className="w-3 h-3" />
            <span>Verified</span>
          </span>
        </div>

        <h3 className="font-serif text-lg font-bold text-navy-900 group-hover:text-gold-700 transition-colors line-clamp-1 mb-1">
          <Link to={businessPath}>{business.name}</Link>
        </h3>

        <p className="text-xs sm:text-[13px] text-slate-600 line-clamp-2 mb-4 leading-relaxed">
          {business.description}
        </p>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-2 mt-auto pt-3 border-t border-ivory-200">
          {business.phone ? (
            <a
              href={`tel:${cleanPhone}`}
              onClick={handleCallClick}
              className="flex items-center justify-center space-x-1.5 py-2 px-3 rounded-lg border border-navy-900/15 text-navy-900 hover:bg-navy-900 hover:text-white text-xs font-semibold transition-colors"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call</span>
            </a>
          ) : (
            <Link
              to={businessPath}
              className="flex items-center justify-center space-x-1 py-2 px-3 rounded-lg border border-ivory-300 text-slate-500 text-xs font-medium"
            >
              <span>Profile</span>
            </Link>
          )}

          {business.whatsapp ? (
            <a
              href={`https://wa.me/${cleanWhatsApp}?text=${encodeURIComponent(
                `Hello ${business.name}, I found your business on VIDISHACITY BUSINESS (vidishacity.in).`
              )}`}
              target="_blank"
              rel="noreferrer"
              onClick={handleWhatsAppClick}
              className="flex items-center justify-center space-x-1.5 py-2 px-3 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5 text-gold-400" />
              <span>WhatsApp</span>
            </a>
          ) : (
            <Link
              to={businessPath}
              className="flex items-center justify-center space-x-1 py-2 px-3 rounded-lg bg-ivory-200 hover:bg-ivory-300 text-navy-900 text-xs font-semibold transition-colors"
            >
              <span>View</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
};
