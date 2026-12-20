import React from 'react';
import { Link } from 'react-router-dom';
import { MapPinOff } from 'lucide-react';
import { SEOHead } from '../components/seo/SEOHead';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="max-w-md mx-auto px-4 py-24 text-center text-navy-900 pb-32">
      <SEOHead
        title="404 – Page Not Found | VIDISHACITY BUSINESS"
        description="The requested page in VIDISHACITY BUSINESS local directory does not exist or has moved."
        noIndex={true}
      />
      <div className="w-16 h-16 rounded-3xl bg-ivory-200 border border-gold-500/30 text-gold-700 flex items-center justify-center mx-auto mb-4 shadow-lg">
        <MapPinOff className="w-8 h-8" />
      </div>
      <h1 className="font-serif text-5xl font-black text-navy-900 mb-2">404</h1>
      <h2 className="font-serif text-xl font-bold text-gold-700 mb-2">Page Not Found</h2>
      <p className="text-xs sm:text-sm text-slate-600 mb-8 leading-relaxed font-light">
        The page you are looking for in VIDISHACITY BUSINESS directory does not exist or has been shifted.
      </p>
      <Link
        to="/"
        className="inline-block px-8 py-3 bg-gradient-to-r from-gold-400 via-gold-500 to-gold-400 text-navy-950 font-bold text-sm rounded-full shadow-[0_0_20px_rgba(212,168,49,0.35)] transition-all active:scale-95"
      >
        Return to Home Directory
      </Link>
    </div>
  );
};
