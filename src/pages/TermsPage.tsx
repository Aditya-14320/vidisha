import React from 'react';
import { SEOHead } from '../components/seo/SEOHead';

export const TermsPage: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 pb-28 text-navy-900">
      <SEOHead
        title="Terms of Service – VIDISHACITY BUSINESS"
        description="Review the terms and conditions for using the VIDISHACITY BUSINESS local business discovery portal and advertising directory."
        canonical="/terms"
      />
      <h1 className="font-serif text-2xl sm:text-4xl font-bold text-navy-900 tracking-tight mb-2">
        Terms of Service
      </h1>
      <p className="text-xs text-slate-600 mb-8 font-light">
        Last updated: October 2026 • VIDISHACITY BUSINESS
      </p>

      <div className="bg-white rounded-3xl p-6 sm:p-10 border border-ivory-300 shadow-xl space-y-6 text-sm text-slate-700 leading-relaxed font-light">
        <section>
          <h2 className="font-serif text-base font-bold text-navy-900 mb-2">1. Acceptance of Terms</h2>
          <p>
            By accessing or using the VIDISHACITY BUSINESS website or Progressive Web App, you agree to comply with and be bound by these Terms of Service.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-base font-bold text-navy-900 mb-2">2. Nature of Directory Service</h2>
          <p>
            VIDISHACITY BUSINESS is a community directory and commercial advertising platform. Information regarding businesses, operational hours, offers, and locations is compiled from merchant submissions and public observations. Users are advised to verify details directly with the merchant before making commitments.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-base font-bold text-navy-900 mb-2">3. Commercial Placements & Disclaimers</h2>
          <p>
            Paid listings, featured banners, and Top 10 slots represent paid advertising space. They do not constitute an endorsement, guarantee of merchant performance, or insurance of service quality by VIDISHACITY BUSINESS.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-base font-bold text-navy-900 mb-2">4. Prohibited Content</h2>
          <p>
            Merchants may not submit unlawful, misleading, fraudulent, or infringing content. Any profile found in violation will be suspended without refund.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-base font-bold text-navy-900 mb-2">5. Official Contact Details</h2>
          <p>
            For questions, legal notices, or merchant assistance, contact the VIDISHACITY BUSINESS administration:
          </p>
          <ul className="mt-3 space-y-1.5 text-slate-600">
            <li><strong>Phone:</strong> <a href="tel:7000845940" className="text-gold-700 hover:underline">7000845940</a></li>
            <li><strong>WhatsApp:</strong> <a href="https://wa.me/917000845940" target="_blank" rel="noreferrer" className="text-gold-700 hover:underline">7000845940</a></li>
            <li><strong>Address:</strong> Vidisha, Madhya Pradesh – 464001</li>
            <li><strong>Email:</strong> <span className="font-semibold text-gold-700">contact@vidishacity.in</span></li>
          </ul>
        </section>
      </div>
    </div>
  );
};
