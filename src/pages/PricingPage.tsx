import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Check, X, ArrowRight, ShieldCheck, Star, Clock, Info, Crown, Sparkles } from 'lucide-react';
import {
  BRAND_NAME,
  BRAND_TAGLINE,
  BUSINESS_PLANS,
  CorePlanId,
  OFFICIAL_PLAN_PRICING,
  SUBSCRIPTION_DURATIONS,
  SubscriptionDurationMonths,
} from '../types';
import { StorageService } from '../services/storageService';
import { formatDurationLabel } from '../utils/subscriptionHelpers';
import { SEOHead } from '../components/seo/SEOHead';

const COMPARISON_ROWS: Array<{
  feature: string;
  priority: string | boolean;
  basic: string | boolean;
}> = [
  { feature: 'Business Photos', priority: 'Up to 6 Photos', basic: 'Up to 3 Photos' },
  { feature: 'Standard Directory Listing', priority: true, basic: true },
  { feature: 'Verified Merchant Badge', priority: true, basic: true },
  { feature: 'Call & WhatsApp Buttons', priority: true, basic: true },
  { feature: 'Full Address, Locality & Google Maps', priority: true, basic: true },
  { feature: 'Opening Hours & Description', priority: true, basic: true },
  { feature: 'Custom Business Profile URL', priority: true, basic: true },
  { feature: 'Gold Priority Badge (Paid Placement)', priority: true, basic: false },
  { feature: 'Priority Placement Above Standard Listings', priority: true, basic: false },
  { feature: '1 Month Offers Page Promotion', priority: true, basic: false },
  { feature: '1 Eligible In-Store Offer / Campaign', priority: true, basic: false },
  { feature: '7-Day Homepage Slide Banner', priority: true, basic: false },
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
  const [pricing, setPricing] = useState<Record<CorePlanId, Record<SubscriptionDurationMonths, number>>>({
    basic: { ...OFFICIAL_PLAN_PRICING.basic },
    priority: { ...OFFICIAL_PLAN_PRICING.priority },
  });
  const [priorityDuration, setPriorityDuration] = useState<SubscriptionDurationMonths>(3);
  const [basicDuration, setBasicDuration] = useState<SubscriptionDurationMonths>(3);

  useEffect(() => {
    StorageService.getPlanPricing()
      .then((live) => setPricing(live))
      .catch(() => {});
  }, []);

  const calcSavings = (planId: CorePlanId, months: SubscriptionDurationMonths) => {
    if (months === 3) return 0;
    const baseMonthly = pricing[planId][3] / 3;
    const expected = Math.round(baseMonthly * months);
    return Math.max(0, expected - pricing[planId][months]);
  };

  const cards: Array<{
    planId: CorePlanId;
    duration: SubscriptionDurationMonths;
    setDuration: (m: SubscriptionDurationMonths) => void;
    isPriority: boolean;
  }> = [
    // Priority prominently FIRST
    { planId: 'priority', duration: priorityDuration, setDuration: setPriorityDuration, isPriority: true },
    // Basic prominently BESIDE Priority
    { planId: 'basic', duration: basicDuration, setDuration: setBasicDuration, isPriority: false },
  ];

  return (
    <div className="min-h-screen bg-ivory-100 py-10 sm:py-14 pb-24">
      <SEOHead
        title={`Pricing & Plans | ${BRAND_NAME}`}
        description="Official VidishaCity business listing plans: Priority Listing (₹2,499 / 3M, ₹3,999 / 6M, ₹6,499 / 1Y) and Basic Listing (₹1,499 / 3M, ₹2,499 / 6M, ₹4,499 / 1Y)."
        canonical="/pricing"
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: 'Pricing Plans', url: '/pricing' },
        ]}
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="text-center max-w-3xl mx-auto mb-12">
          <span className="inline-flex items-center space-x-1.5 px-3.5 py-1 rounded-full bg-gold-50 border border-gold-300 text-gold-800 text-xs font-bold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Official Business Pricing</span>
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-navy-900 tracking-tight mb-4">
            Simple, Transparent Listing Plans
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            {BRAND_TAGLINE} Choose between <strong>Priority Listing</strong> for top paid visibility or <strong>Basic Listing</strong> for an essential verified profile. Subscriptions activate after manual payment verification and admin approval.
          </p>
        </header>

        {/* Two Pricing Cards — Priority First & Highlighted */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-14 items-stretch">
          {cards.map(({ planId, duration, setDuration, isPriority }) => {
            const plan = BUSINESS_PLANS[planId];
            const activePrice = pricing[planId][duration];
            const perMonth = Math.round(activePrice / duration);
            const savings = calcSavings(planId, duration);

            return (
              <section
                key={planId}
                className={`relative rounded-3xl p-7 sm:p-9 flex flex-col transition-all duration-200 ${
                  isPriority
                    ? 'bg-navy-900 text-white border-2 border-gold-500 shadow-luxury'
                    : 'bg-white text-navy-900 border border-ivory-300 shadow-card hover:shadow-card-hover'
                }`}
              >
                {isPriority && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-gradient-to-r from-gold-400 to-gold-500 text-navy-950 text-[11px] font-extrabold uppercase tracking-wider py-1 px-4 rounded-full shadow-md whitespace-nowrap inline-flex items-center space-x-1">
                    <Crown className="w-3.5 h-3.5" />
                    <span>Premium • Paid Priority Placement</span>
                  </div>
                )}

                {/* Title & Badge */}
                <div className="mb-6">
                  <span
                    className={`inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider mb-3 ${
                      isPriority
                        ? 'bg-gold-500/20 text-gold-300 border border-gold-400/40'
                        : 'bg-ivory-200 text-navy-900 border border-ivory-300'
                    }`}
                  >
                    {isPriority ? <Star className="w-3 h-3 fill-current" /> : <ShieldCheck className="w-3 h-3" />}
                    <span>{plan.badgeLabel}</span>
                  </span>

                  <h2 className={`font-serif text-3xl font-bold ${isPriority ? 'text-white' : 'text-navy-900'}`}>
                    {plan.name}
                  </h2>
                  <p className={`text-xs sm:text-sm mt-2 leading-relaxed ${isPriority ? 'text-slate-300' : 'text-slate-600'}`}>
                    {plan.description}
                  </p>
                </div>

                {/* 3 Duration Options */}
                <div className="mb-6">
                  <p className={`text-[11px] font-bold uppercase tracking-wider mb-2 ${isPriority ? 'text-gold-300' : 'text-slate-500'}`}>
                    Choose Duration (Calendar Months)
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {SUBSCRIPTION_DURATIONS.map((opt) => {
                      const selected = duration === opt.months;
                      const optPrice = pricing[planId][opt.months];
                      return (
                        <button
                          key={opt.months}
                          type="button"
                          onClick={() => setDuration(opt.months)}
                          className={`p-2.5 rounded-xl border text-center transition-all ${
                            isPriority
                              ? selected
                                ? 'bg-gold-500 text-navy-950 border-gold-400 shadow-sm'
                                : 'bg-navy-800/80 text-slate-200 border-navy-700 hover:border-gold-400/60'
                              : selected
                              ? 'bg-navy-900 text-white border-navy-900 shadow-sm'
                              : 'bg-ivory-50 text-navy-900 border-ivory-300 hover:border-navy-900/40'
                          }`}
                        >
                          <div className="text-[11px] font-bold">{opt.label}</div>
                          <div className="text-sm font-extrabold mt-0.5">
                            ₹{optPrice.toLocaleString('en-IN')}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Price Readout */}
                <div className={`pb-5 mb-6 border-b ${isPriority ? 'border-navy-700' : 'border-ivory-200'}`}>
                  <div className="flex items-baseline flex-wrap gap-2">
                    <span className={`text-4xl sm:text-5xl font-extrabold tracking-tight ${isPriority ? 'text-gold-300' : 'text-navy-900'}`}>
                      ₹{activePrice.toLocaleString('en-IN')}
                    </span>
                    <span className={`text-sm font-semibold ${isPriority ? 'text-slate-300' : 'text-slate-500'}`}>
                      / {formatDurationLabel(duration)}
                    </span>
                    {savings > 0 && (
                      <span
                        className={`ml-auto px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          isPriority ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30' : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        Save ₹{savings.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>
                  <div className={`mt-2 flex items-center space-x-1.5 text-xs ${isPriority ? 'text-slate-300' : 'text-slate-600'}`}>
                    <Clock className="w-3.5 h-3.5 text-gold-500 shrink-0" />
                    <span>
                      Approx. ₹{perMonth.toLocaleString('en-IN')}/month • Exact {duration} calendar months from activation date
                    </span>
                  </div>
                </div>

                {/* Features List */}
                <ul className="space-y-2.5 mb-8 flex-1 text-xs sm:text-sm">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start space-x-2.5">
                      <Check
                        className={`w-4 h-4 mt-0.5 shrink-0 ${isPriority ? 'text-gold-400' : 'text-emerald-600'}`}
                      />
                      <span className={isPriority ? 'text-ivory-100' : 'text-slate-700'}>{feat}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  to={`/list-your-business?plan=${planId}&duration=${duration}`}
                  className={`mt-auto w-full py-3.5 px-6 rounded-xl font-bold text-sm text-center inline-flex items-center justify-center space-x-2 transition-all shadow-sm ${
                    isPriority
                      ? 'bg-gold-500 hover:bg-gold-400 text-navy-950'
                      : 'bg-navy-900 hover:bg-navy-800 text-white'
                  }`}
                >
                  <span>Select Plan — ₹{activePrice.toLocaleString('en-IN')} ({formatDurationLabel(duration)})</span>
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
              Basic vs Priority Comparison
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Side-by-side overview of pricing, durations, photos, and paid placement visibility
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-ivory-300 shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-navy-900 text-white text-xs uppercase tracking-wider">
                    <th className="py-4 px-5 font-semibold">Feature / Duration</th>
                    <th className="py-4 px-5 font-semibold text-center bg-navy-800">
                      Priority Listing
                      <span className="block text-[10px] font-normal text-gold-300 normal-case mt-0.5">
                        Paid Placement
                      </span>
                    </th>
                    <th className="py-4 px-5 font-semibold text-center">
                      Basic Listing
                      <span className="block text-[10px] font-normal text-slate-300 normal-case mt-0.5">
                        Standard Verified
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-200">
                  <tr className="bg-gold-50/40">
                    <td className="py-3.5 px-5 font-bold text-navy-900">3 Months</td>
                    <td className="py-3.5 px-5 text-center font-extrabold text-navy-900">
                      ₹{pricing.priority[3].toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-5 text-center font-bold text-slate-800">
                      ₹{pricing.basic[3].toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr className="bg-white">
                    <td className="py-3.5 px-5 font-bold text-navy-900">6 Months</td>
                    <td className="py-3.5 px-5 text-center font-extrabold text-navy-900">
                      ₹{pricing.priority[6].toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-5 text-center font-bold text-slate-800">
                      ₹{pricing.basic[6].toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr className="bg-gold-50/40">
                    <td className="py-3.5 px-5 font-bold text-navy-900">1 Year (12 Months)</td>
                    <td className="py-3.5 px-5 text-center font-extrabold text-navy-900">
                      ₹{pricing.priority[12].toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-5 text-center font-bold text-slate-800">
                      ₹{pricing.basic[12].toLocaleString('en-IN')}
                    </td>
                  </tr>
                  {COMPARISON_ROWS.map((row, idx) => (
                    <tr key={row.feature} className={idx % 2 === 1 ? 'bg-ivory-50' : 'bg-white'}>
                      <td className="py-3.5 px-5 font-semibold text-navy-900">{row.feature}</td>
                      <td className="py-3.5 px-5 text-center bg-gold-50/30">{renderCell(row.priority)}</td>
                      <td className="py-3.5 px-5 text-center">{renderCell(row.basic)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Transparent Notes */}
        <section className="bg-white rounded-2xl border border-ivory-300 shadow-card p-6 sm:p-8 space-y-4">
          <h3 className="font-serif text-xl font-bold text-navy-900 flex items-center space-x-2">
            <Info className="w-5 h-5 text-gold-600" />
            <span>Important Subscription &amp; Placement Disclosure</span>
          </h3>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm text-slate-700 leading-relaxed">
            <li className="flex items-start space-x-2">
              <Check className="w-4 h-4 text-gold-600 mt-0.5 shrink-0" />
              <span><strong>Paid Placement Transparency:</strong> Priority Listing is a clearly labeled paid placement above Basic listings. Ratings and reviews are never altered or faked.</span>
            </li>
            <li className="flex items-start space-x-2">
              <Check className="w-4 h-4 text-gold-600 mt-0.5 shrink-0" />
              <span><strong>Fair Basic Rotation:</strong> Basic listings rotate their relative positions on page refresh so every verified business gets fair visibility.</span>
            </li>
            <li className="flex items-start space-x-2">
              <Check className="w-4 h-4 text-gold-600 mt-0.5 shrink-0" />
              <span><strong>Calendar-Month Expiry:</strong> Subscriptions run for exactly 3, 6, or 12 calendar months calculated from the actual payment verification &amp; activation date.</span>
            </li>
            <li className="flex items-start space-x-2">
              <Check className="w-4 h-4 text-gold-600 mt-0.5 shrink-0" />
              <span><strong>Manual Payment Verification:</strong> Selecting a plan never auto-activates a listing. Main Admin verifies actual payment and issues an official receipt.</span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
};

export default PricingPage;
