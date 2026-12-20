import React from 'react';
import { Link } from 'react-router-dom';
import { Check, X, ArrowRight, ShieldCheck, Star, Clock, Info } from 'lucide-react';
import { ACTIVE_PLAN_LIST, BRAND_NAME, BRAND_TAGLINE } from '../types';
import { SEOHead } from '../components/seo/SEOHead';

const COMPARISON_ROWS: Array<{
  feature: string;
  standard: string | boolean;
  monthly: string | boolean;
  yearly: string | boolean;
}> = [
  { feature: 'Price', standard: '₹499', monthly: '₹349', yearly: '₹2,499' },
  { feature: 'Payment', standard: 'One-time', monthly: 'Subscription', yearly: 'Subscription' },
  { feature: 'Validity', standard: 'Lifetime*', monthly: '30 Days', yearly: '365 Days' },
  { feature: 'Business Listing', standard: true, monthly: true, yearly: true },
  { feature: 'Photos', standard: '3', monthly: '6', yearly: '6' },
  { feature: 'Call & WhatsApp', standard: true, monthly: true, yearly: true },
  { feature: 'Google Maps', standard: true, monthly: true, yearly: true },
  { feature: 'Business Description', standard: true, monthly: true, yearly: true },
  { feature: 'Premium Badge', standard: false, monthly: true, yearly: true },
  { feature: 'Priority Placement', standard: false, monthly: true, yearly: true },
  { feature: 'Featured Profile', standard: false, monthly: true, yearly: true },
  { feature: 'Offers Promotion', standard: false, monthly: true, yearly: true },
];

function renderCell(val: string | boolean, highlight = false) {
  if (typeof val === 'boolean') {
    return val ? (
      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-100 text-emerald-700">
        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
      </span>
    ) : (
      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 text-slate-400">
        <X className="w-3.5 h-3.5" />
      </span>
    );
  }
  return <span className={highlight ? 'font-bold text-navy-900' : 'font-medium text-slate-700'}>{val}</span>;
}

export const PricingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-ivory-100 py-10 sm:py-14 pb-24">
      <SEOHead
        title={`Pricing & Plans | ${BRAND_NAME}`}
        description="Transparent business listing plans in Vidisha: Standard Lifetime Listing (₹499 one-time), Premium Monthly (₹349 / 30 days), and Premium Yearly (₹2,499 / 365 days)."
        canonical="/pricing"
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: 'Pricing Plans', url: '/pricing' },
        ]}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="text-center max-w-3xl mx-auto mb-12">
          <span className="inline-block px-3.5 py-1 rounded-full bg-gold-50 border border-gold-300 text-gold-800 text-xs font-bold uppercase tracking-wider mb-3">
            Simple, Transparent Pricing
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-navy-900 tracking-tight mb-4">
            Business Listing Plans for Vidisha
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            {BRAND_TAGLINE} Choose any plan independently — no prerequisite required. Listings go live after payment verification and admin approval.
          </p>
        </header>

        {/* Three Pricing Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-14 items-stretch">
          {ACTIVE_PLAN_LIST.map((plan) => {
            const isYearly = plan.id === 'premium_yearly';
            const isLifetime = plan.id === 'standard_lifetime';

            return (
              <section
                key={plan.id}
                className={`relative rounded-2xl p-7 flex flex-col transition-all duration-200 ${
                  isYearly
                    ? 'bg-navy-900 text-white border-2 border-gold-500 shadow-luxury'
                    : 'bg-white text-navy-900 border border-ivory-300 shadow-card hover:shadow-card-hover'
                }`}
              >
                {isYearly && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-gold-500 text-navy-950 text-[11px] font-bold uppercase tracking-wider py-1 px-4 rounded-full shadow-sm whitespace-nowrap">
                    Best Value • 365 Days
                  </div>
                )}

                <div className="mb-5">
                  <span
                    className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider mb-3 ${
                      isYearly
                        ? 'bg-white/10 text-gold-300 border border-gold-400/40'
                        : isLifetime
                        ? 'bg-ivory-200 text-navy-900 border border-ivory-300'
                        : 'bg-gold-50 text-gold-800 border border-gold-300'
                    }`}
                  >
                    {plan.includesPremiumBadge ? (
                      <Star className="w-3 h-3 fill-current" />
                    ) : (
                      <ShieldCheck className="w-3 h-3" />
                    )}
                    <span>{plan.validityLabel} Validity</span>
                  </span>

                  <h2 className={`font-serif text-2xl font-bold ${isYearly ? 'text-white' : 'text-navy-900'}`}>
                    {plan.name}
                  </h2>
                  <p className={`text-xs mt-1.5 leading-relaxed ${isYearly ? 'text-slate-300' : 'text-slate-600'}`}>
                    {plan.description}
                  </p>
                </div>

                {/* Price */}
                <div className={`pb-5 mb-5 border-b ${isYearly ? 'border-navy-700' : 'border-ivory-200'}`}>
                  <div className="flex items-baseline gap-2">
                    <span className={`text-4xl font-extrabold tracking-tight ${isYearly ? 'text-gold-300' : 'text-navy-900'}`}>
                      ₹{plan.price.toLocaleString('en-IN')}
                    </span>
                    <span className={`text-xs font-semibold ${isYearly ? 'text-slate-300' : 'text-slate-500'}`}>
                      {plan.billingType === 'one_time' ? 'One-time payment' : `/ ${plan.validityLabel}`}
                    </span>
                  </div>
                  <div className={`mt-2 flex items-center space-x-1.5 text-xs font-medium ${isYearly ? 'text-slate-300' : 'text-slate-600'}`}>
                    <Clock className="w-3.5 h-3.5 text-gold-500 shrink-0" />
                    <span>
                      {plan.billingType === 'one_time'
                        ? 'Lifetime of platform* • Paid one-time (not free)'
                        : `${plan.validityLabel} active • Does NOT include permanent listing`}
                    </span>
                  </div>
                </div>

                {/* Photo Allowance Pill */}
                <div
                  className={`px-3 py-2 rounded-lg text-xs font-semibold mb-5 text-center ${
                    isYearly
                      ? 'bg-navy-800 text-gold-300 border border-navy-700'
                      : 'bg-ivory-100 text-navy-900 border border-ivory-300'
                  }`}
                >
                  Up to {plan.photoLimit} Business Photographs
                </div>

                {/* Features List */}
                <ul className="space-y-2.5 mb-8 flex-1 text-xs sm:text-sm">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start space-x-2.5">
                      <Check className={`w-4 h-4 mt-0.5 shrink-0 ${isYearly ? 'text-gold-400' : 'text-emerald-600'}`} />
                      <span className={isYearly ? 'text-ivory-100' : 'text-slate-700'}>{feat}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  to={`/list-your-business?plan=${plan.id}`}
                  className={`mt-auto w-full py-3 px-5 rounded-lg font-bold text-sm text-center inline-flex items-center justify-center space-x-2 transition-colors ${
                    isYearly
                      ? 'bg-gold-500 hover:bg-gold-400 text-navy-950'
                      : 'bg-navy-900 hover:bg-navy-800 text-white'
                  }`}
                >
                  <span>Select {plan.shortName}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </section>
            );
          })}
        </div>

        {/* Comparison Table */}
        <section className="mb-12">
          <div className="text-center mb-6">
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900">
              Complete Plan Comparison
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Side-by-side breakdown of validity, photos, and promotional visibility
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-ivory-300 shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-navy-900 text-white text-xs uppercase tracking-wider">
                    <th className="py-4 px-5 font-semibold">Feature</th>
                    <th className="py-4 px-5 font-semibold text-center">
                      Standard
                      <span className="block text-[10px] font-normal text-slate-300 normal-case mt-0.5">₹499 • One-time</span>
                    </th>
                    <th className="py-4 px-5 font-semibold text-center">
                      Premium Monthly
                      <span className="block text-[10px] font-normal text-gold-300 normal-case mt-0.5">₹349 • 30 Days</span>
                    </th>
                    <th className="py-4 px-5 font-semibold text-center bg-navy-800">
                      Premium Yearly
                      <span className="block text-[10px] font-normal text-gold-300 normal-case mt-0.5">₹2,499 • 365 Days</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-200">
                  {COMPARISON_ROWS.map((row, idx) => (
                    <tr key={row.feature} className={idx % 2 === 1 ? 'bg-ivory-50' : 'bg-white'}>
                      <td className="py-3.5 px-5 font-semibold text-navy-900">{row.feature}</td>
                      <td className="py-3.5 px-5 text-center">{renderCell(row.standard, row.feature === 'Price')}</td>
                      <td className="py-3.5 px-5 text-center">{renderCell(row.monthly, row.feature === 'Price')}</td>
                      <td className="py-3.5 px-5 text-center bg-gold-50/40">{renderCell(row.yearly, row.feature === 'Price')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Important Notes & Upgrade/Downgrade Transparency */}
        <section className="bg-white rounded-2xl border border-ivory-300 shadow-card p-6 sm:p-8 space-y-4">
          <h3 className="font-serif text-xl font-bold text-navy-900 flex items-center space-x-2">
            <Info className="w-5 h-5 text-gold-600" />
            <span>Important Plan &amp; Expiry Rules</span>
          </h3>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm text-slate-700 leading-relaxed">
            <li className="flex items-start space-x-2">
              <Check className="w-4 h-4 text-gold-600 mt-0.5 shrink-0" />
              <span><strong>*Lifetime Validity:</strong> Standard Lifetime Listing (₹499 one-time payment) remains active for the lifetime of the platform, subject to continued platform operation and listing eligibility.</span>
            </li>
            <li className="flex items-start space-x-2">
              <Check className="w-4 h-4 text-gold-600 mt-0.5 shrink-0" />
              <span><strong>Independent Purchase:</strong> You can buy Premium Monthly or Premium Yearly directly without purchasing Standard Lifetime first.</span>
            </li>
            <li className="flex items-start space-x-2">
              <Check className="w-4 h-4 text-gold-600 mt-0.5 shrink-0" />
              <span><strong>Premium Expiry:</strong> Premium-only listings become inactive after 30 or 365 days unless renewed or converted to Standard Lifetime. Your business data is never deleted.</span>
            </li>
            <li className="flex items-start space-x-2">
              <Check className="w-4 h-4 text-gold-600 mt-0.5 shrink-0" />
              <span><strong>Standard + Premium Protection:</strong> If you own Standard Lifetime and add Premium, expiry automatically downgrades you back to Standard Lifetime features and placement.</span>
            </li>
            <li className="flex items-start space-x-2">
              <Check className="w-4 h-4 text-gold-600 mt-0.5 shrink-0" />
              <span><strong>No Auto-Debit:</strong> Subscriptions never auto-charge or auto-renew without your explicit authorization. Reminders arrive 7 days and 2 days before expiry.</span>
            </li>
            <li className="flex items-start space-x-2">
              <Check className="w-4 h-4 text-gold-600 mt-0.5 shrink-0" />
              <span><strong>Manual Payment Verification:</strong> Every plan activates only after authorized admin payment verification and receipt generation — never from screenshots alone.</span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
};

export default PricingPage;
