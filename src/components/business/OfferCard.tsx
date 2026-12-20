import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Tag,
  Calendar,
  MapPin,
  CheckCircle2,
  Phone,
  MessageSquare,
  Navigation,
  ChevronRight,
  ShieldCheck,
  ShoppingBag
} from 'lucide-react';
import { Offer } from '../../types';
import { OfferDetailsModal } from './OfferDetailsModal';

interface OfferCardProps {
  offer: Offer;
}

export const OfferCard: React.FC<OfferCardProps> = ({ offer }) => {
  const [modalOpen, setModalOpen] = useState(false);

  const cleanPhone = offer.businessPhone ? offer.businessPhone.replace(/[^0-9+]/g, '') : '';
  const cleanWhatsApp = offer.businessWhatsapp
    ? offer.businessWhatsapp.replace(/[^0-9]/g, '')
    : cleanPhone.replace(/[^0-9]/g, '');

  const whatsappMessage = encodeURIComponent(
    `Hello ${offer.businessName}, I saw your offer "${offer.title}" on VIDISHACITY BUSINESS. Could you please confirm if this offer is valid today?`
  );

  const mapQuery =
    offer.businessMapUrl ||
    `https://maps.google.com/?q=${encodeURIComponent(
      `${offer.businessName}, ${offer.businessAddress || offer.businessLocality || 'Vidisha'}`
    )}`;

  return (
    <>
      <article className="bg-white rounded-2xl border border-ivory-300 shadow-card hover:border-gold-400 hover:shadow-card-hover transition-all duration-200 p-5 flex flex-col relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gold-500" />

        <div className="flex items-center justify-between mb-3 pt-1 gap-2">
          <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-gold-50 text-gold-800 border border-gold-300">
            <Tag className="w-3 h-3 text-gold-600" />
            <span>{offer.discountBadge || 'Special Offer'}</span>
          </span>

          <div className="flex items-center space-x-1.5">
            {offer.isSponsored && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-navy-900 text-gold-300 uppercase tracking-wider">
                Featured
              </span>
            )}
            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-ivory-200 text-slate-700">
              <ShoppingBag className="w-2.5 h-2.5 text-gold-600" />
              <span>In-Store</span>
            </span>
          </div>
        </div>

        <div className="mb-2">
          <div className="flex items-center justify-between gap-1 text-[11px] mb-0.5">
            <span className="text-gold-700 font-semibold uppercase tracking-wider text-[10px] truncate">
              {offer.categoryName || 'Vidisha Business'}
            </span>
            {offer.isBusinessVerified && (
              <span className="inline-flex items-center space-x-1 text-emerald-700 font-semibold shrink-0 text-[10px]">
                <CheckCircle2 className="w-3 h-3" />
                <span>Verified</span>
              </span>
            )}
          </div>

          <h4 className="font-serif text-sm font-bold text-navy-900 line-clamp-1">
            {offer.businessSlug ? (
              <Link to={`/business/${offer.businessSlug}`} className="hover:text-gold-700 hover:underline">
                {offer.businessName}
              </Link>
            ) : (
              offer.businessName
            )}
          </h4>

          <div className="flex items-center space-x-1 text-[11px] text-slate-500 mt-0.5">
            <MapPin className="w-3 h-3 text-gold-600 shrink-0" />
            <span className="truncate">{offer.businessLocality || 'Vidisha'}</span>
          </div>
        </div>

        <h3 className="font-serif text-base font-bold text-navy-900 mb-1.5 leading-snug">
          {offer.title}
        </h3>

        <p className="text-xs text-slate-600 mb-3.5 line-clamp-2 leading-relaxed">
          {offer.description}
        </p>

        {offer.eligibilityConditions && (
          <div className="mb-3 p-2.5 bg-ivory-100 rounded-lg border border-ivory-300 text-[11px] text-slate-600 flex items-start space-x-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-gold-600 shrink-0 mt-0.5" />
            <span className="line-clamp-1">
              <strong className="text-navy-900">Terms:</strong> {offer.eligibilityConditions}
            </span>
          </div>
        )}

        {offer.couponCode && (
          <div className="mb-3 px-3 py-2 bg-gold-50 border border-dashed border-gold-400 rounded-lg flex items-center justify-between text-xs">
            <span className="text-[10px] text-gold-800 uppercase font-bold tracking-wider">Code:</span>
            <span className="font-mono font-bold text-navy-900 tracking-widest text-sm">
              {offer.couponCode}
            </span>
          </div>
        )}

        <div className="mt-auto pt-2.5 border-t border-ivory-200 flex items-center justify-between text-[11px] text-slate-500 mb-3">
          <div className="flex items-center space-x-1.5">
            <Calendar className="w-3 h-3 text-slate-400" />
            <span>Valid till {offer.expiryDate}</span>
          </div>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="w-full py-2.5 px-4 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-semibold text-xs shadow-sm flex items-center justify-center space-x-1.5 transition-colors mb-2"
        >
          <span>View Offer Details</span>
          <ChevronRight className="w-4 h-4 text-gold-400" />
        </button>

        <div className="grid grid-cols-3 gap-1.5 text-[11px] font-semibold">
          {offer.businessPhone ? (
            <a
              href={`tel:${cleanPhone}`}
              className="py-1.5 px-2 rounded-lg bg-ivory-100 hover:bg-ivory-200 border border-ivory-300 text-navy-900 flex items-center justify-center space-x-1 transition-colors"
            >
              <Phone className="w-3 h-3 text-gold-600" />
              <span>Call</span>
            </a>
          ) : (
            <div className="py-1.5 px-2 text-center text-slate-400 text-[10px] rounded-lg bg-ivory-100">—</div>
          )}

          {offer.businessWhatsapp ? (
            <a
              href={`https://wa.me/${cleanWhatsApp}?text=${whatsappMessage}`}
              target="_blank"
              rel="noreferrer"
              className="py-1.5 px-2 rounded-lg bg-ivory-100 hover:bg-ivory-200 border border-ivory-300 text-navy-900 flex items-center justify-center space-x-1 transition-colors"
            >
              <MessageSquare className="w-3 h-3 text-emerald-600" />
              <span>Chat</span>
            </a>
          ) : (
            <div className="py-1.5 px-2 text-center text-slate-400 text-[10px] rounded-lg bg-ivory-100">—</div>
          )}

          <a
            href={mapQuery}
            target="_blank"
            rel="noreferrer"
            className="py-1.5 px-2 rounded-lg bg-ivory-100 hover:bg-ivory-200 border border-ivory-300 text-navy-900 flex items-center justify-center space-x-1 transition-colors"
          >
            <Navigation className="w-3 h-3 text-gold-600" />
            <span>Map</span>
          </a>
        </div>
      </article>

      {modalOpen && <OfferDetailsModal offer={offer} onClose={() => setModalOpen(false)} />}
    </>
  );
};
