import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Building2,
  Phone,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  Tag,
  Search,
  Info,
  Plus,
  X,
  CreditCard,
  Star
} from 'lucide-react';
import {
  ACTIVE_PLAN_LIST,
  ActivePlanId,
  BRAND_NAME,
  BUSINESS_PLANS,
  Category,
  CorePlanId,
  ListingApplication,
  OFFICIAL_PLAN_PRICING,
  PAYMENT_INSTRUCTIONS,
  SUBSCRIPTION_DURATIONS,
  SubscriptionDurationMonths,
} from '../types';
import { CategoryService } from '../services/categoryService';
import { ApplicationService } from '../services/applicationService';
import { StorageService, DEFAULT_VIDISHA_LOCALITIES } from '../services/storageService';
import { ImageUploadInput } from '../components/common/ImageUploadInput';
import { SEOHead } from '../components/seo/SEOHead';
import {
  formatDurationLabel,
  getAuthoritativePlanPrice,
  getPlanDefinition,
  normalizeDurationMonths,
  resolvePlanId,
} from '../utils/subscriptionHelpers';

export const ListBusinessPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const preselectedCategory = searchParams.get('category') || '';
  const rawPlan = searchParams.get('plan') || searchParams.get('package');
  const rawDuration = searchParams.get('duration');
  const preselectedPlan: ActivePlanId = resolvePlanId(rawPlan || 'priority');
  const preselectedDuration: SubscriptionDurationMonths = normalizeDurationMonths(rawDuration, rawPlan);

  const [pricing, setPricing] = useState<Record<CorePlanId, Record<SubscriptionDurationMonths, number>>>({
    basic: { ...OFFICIAL_PLAN_PRICING.basic },
    priority: { ...OFFICIAL_PLAN_PRICING.priority },
  });
  const [categories, setCategories] = useState<Category[]>([]);
  const [formData, setFormData] = useState({
    businessName: '',
    ownerName: '',
    phone: '',
    whatsapp: '',
    email: '',
    categoryId: preselectedCategory,
    address: '',
    locality: 'Station Road',
    mapUrl: '',
    description: '',
    servicesInput: '',
    openingHours: '09:00 AM - 08:30 PM',
    weeklyOff: 'None',
    websiteUrl: '',
    requestedPackage: preselectedPlan,
    subscriptionDuration: preselectedDuration,
    paymentMethod: 'upi' as 'upi' | 'bank_transfer' | 'cash' | 'cheque',
    paymentReference: '',
    logoUrl: '',
    photo1: '',
    photo2: '',
    photo3: '',
    photo4: '',
    photo5: '',
    photo6: '',
    consentTerms: false,
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedApplication, setSubmittedApplication] = useState<ListingApplication | null>(null);

  // Tracking tab state
  const [activeTab, setActiveTab] = useState<'apply' | 'track'>('apply');
  const [trackingQuery, setTrackingQuery] = useState('');
  const [trackingResults, setTrackingResults] = useState<ListingApplication[] | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);

  const [localities, setLocalities] = useState<string[]>(DEFAULT_VIDISHA_LOCALITIES);
  const [isAddingLocality, setIsAddingLocality] = useState(false);
  const [newLocalityInput, setNewLocalityInput] = useState('');

  const selectedPlan = BUSINESS_PLANS[formData.requestedPackage];
  const selectedPrice = getAuthoritativePlanPrice(
    formData.requestedPackage,
    formData.subscriptionDuration,
    pricing
  );
  const photoLimit = selectedPlan.photoLimit;

  useEffect(() => {
    StorageService.getPlanPricing().then(setPricing).catch(() => {});
    StorageService.getLocalities().then(setLocalities).catch(console.warn);
    CategoryService.getPublicCategories().then((data) => {
      setCategories(data);
      if (!formData.categoryId && data.length > 0) {
        setFormData((prev) => ({ ...prev, categoryId: preselectedCategory || data[0].id }));
      }
    });
  }, [preselectedCategory]);

  const handleTrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingQuery.trim()) return;
    setTrackingLoading(true);
    try {
      const results = await ApplicationService.trackApplication(trackingQuery.trim());
      setTrackingResults(results);
    } catch {
      setTrackingResults([]);
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleAddNewLocality = async () => {
    const trimmed = newLocalityInput.trim();
    if (!trimmed) return;
    const res = await StorageService.addCustomLocality(trimmed);
    const canonicalName = res.name;
    setLocalities((prev) => {
      if (prev.some((l) => l.toLowerCase() === canonicalName.toLowerCase())) return prev;
      const withoutOther = prev.filter((l) => l !== 'Other / Outskirts');
      return [...[...withoutOther, canonicalName].sort((a, b) => a.localeCompare(b)), 'Other / Outskirts'];
    });
    setFormData((prev) => ({ ...prev, locality: canonicalName }));
    setIsAddingLocality(false);
    setNewLocalityInput('');
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData((prev) => ({ ...prev, [name]: checked }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.businessName.trim() || formData.businessName.length < 2) {
      setError('Business name is required.');
      return;
    }
    if (!formData.ownerName.trim()) {
      setError('Owner / authorized contact name is required.');
      return;
    }
    if (!formData.phone.trim() || formData.phone.length < 10) {
      setError('Please enter a valid 10-digit phone number.');
      return;
    }
    if (!formData.address.trim()) {
      setError('Full physical address in Vidisha is required.');
      return;
    }
    if (!formData.consentTerms) {
      setError(`You must agree to the ${BRAND_NAME} Listing Policy.`);
      return;
    }

    const rawPhotos = [
      formData.photo1,
      formData.photo2,
      formData.photo3,
      ...(photoLimit >= 6 ? [formData.photo4, formData.photo5, formData.photo6] : []),
    ]
      .map((p) => p.trim())
      .filter(Boolean);

    if (rawPhotos.length > photoLimit) {
      setError(`${selectedPlan.name} allows a maximum of ${photoLimit} photos.`);
      return;
    }

    setSubmitting(true);
    try {
      let formattedMapUrl = formData.mapUrl.trim();
      if (formattedMapUrl && !/^https?:\/\//i.test(formattedMapUrl)) {
        formattedMapUrl = 'https://' + formattedMapUrl;
      }

      const res = await ApplicationService.submitApplication({
        businessName: formData.businessName.trim(),
        ownerName: formData.ownerName.trim(),
        phone: formData.phone.trim(),
        whatsapp: formData.whatsapp.trim() || formData.phone.trim(),
        email: formData.email.trim() || undefined,
        categoryId: formData.categoryId,
        locality: formData.locality,
        address: formData.address.trim(),
        mapUrl: formattedMapUrl || undefined,
        description: formData.description.trim(),
        services: formData.servicesInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        openingHours: formData.openingHours.trim(),
        weeklyOff: formData.weeklyOff.trim(),
        websiteUrl: formData.websiteUrl.trim() || undefined,
        requestedPackage: formData.requestedPackage,
        planId: formData.requestedPackage,
        subscriptionDuration: formData.subscriptionDuration,
        paymentMethod: formData.paymentMethod,
        paymentReference: formData.paymentReference.trim() || undefined,
        logoUrl: formData.logoUrl.trim() || undefined,
        gallery: rawPhotos,
        consentTerms: true,
      });

      if (res.success && res.application) {
        setSubmittedApplication(res.application);
      } else {
        setError(res.error || 'Failed to submit registration.');
      }
    } catch (err: any) {
      setError(err.message || 'Error submitting registration.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full px-3.5 py-2.5 text-sm rounded-lg border border-ivory-300 bg-ivory-50 focus:bg-white focus:outline-none focus:border-navy-900 text-navy-900 placeholder-slate-400';

  if (submittedApplication) {
    const plan = getPlanDefinition(submittedApplication.requestedPackage);
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 pb-24">
        <div className="bg-white rounded-3xl p-8 sm:p-10 border border-ivory-300 shadow-luxury text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900 mb-2">
            Registration Received
          </h2>
          <p className="text-sm text-slate-600 mb-6 leading-relaxed">
            Thank you, <strong className="text-navy-900">{submittedApplication.ownerName}</strong>. Your listing for{' '}
            <strong className="text-navy-900">{submittedApplication.businessName}</strong> is saved with status{' '}
            <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold uppercase bg-gold-100 text-gold-800 border border-gold-300">
              Pending Verification
            </span>.
          </p>

          <div className="bg-ivory-100 border border-ivory-300 rounded-2xl p-5 text-left text-xs space-y-2.5 mb-6">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Application ID</span>
              <span className="font-mono font-bold text-navy-900">{submittedApplication.id}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Selected Plan</span>
              <span className="font-bold text-navy-900">
                {plan.name} ({formatDurationLabel(submittedApplication.subscriptionDuration || 3)})
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Amount Payable</span>
              <span className="font-bold text-navy-900">
                ₹{(submittedApplication.expectedAmount || submittedApplication.planPrice || plan.price).toLocaleString('en-IN')}
              </span>
            </div>
            {submittedApplication.paymentReference && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Transaction Ref</span>
                <span className="font-mono font-semibold text-navy-900">{submittedApplication.paymentReference}</span>
              </div>
            )}
          </div>

          <div className="bg-navy-900 text-ivory-100 rounded-2xl p-5 text-left text-xs space-y-2 mb-8">
            <h4 className="font-bold text-gold-300 text-sm flex items-center space-x-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>Important Activation Notice</span>
            </h4>
            <p className="text-slate-300 leading-relaxed">
              Your business listing is <strong>not active yet</strong>. Our Main Admin will verify your business details and confirm the actual payment of{' '}
              <strong className="text-white">
                ₹{(submittedApplication.expectedAmount || submittedApplication.planPrice || plan.price).toLocaleString('en-IN')}
              </strong>{' '}
              before activating your {plan.name} ({formatDurationLabel(submittedApplication.subscriptionDuration || 3)}) subscription and issuing your official receipt.
            </p>
            <p className="text-slate-300">
              Need help? WhatsApp us at <strong className="text-gold-300">{PAYMENT_INSTRUCTIONS.supportPhone}</strong>.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/" className="px-6 py-3 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-semibold text-sm">
              Back to Home
            </Link>
            <Link to="/owner-dashboard" className="px-6 py-3 rounded-lg bg-ivory-200 hover:bg-ivory-300 text-navy-900 font-semibold text-sm">
              Go to Owner Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 pb-24">
      <SEOHead
        title={`List Your Business | ${BRAND_NAME}`}
        description="Register your shop, restaurant, hotel, clinic or service on VidishaCity Business. Priority Listing (₹2,499/3M, ₹3,999/6M, ₹6,499/1Y) or Basic Listing (₹1,499/3M, ₹2,499/6M, ₹4,499/1Y)."
        canonical="/list-your-business"
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: 'List Your Business', url: '/list-your-business' },
        ]}
      />

      <div className="text-center max-w-2xl mx-auto mb-8">
        <span className="text-xs font-bold text-gold-700 uppercase tracking-widest">
          Business Registration
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-navy-900 tracking-tight mt-1 mb-2">
          List Your Business on {BRAND_NAME}
        </h1>
        <p className="text-sm text-slate-600">
          Select any plan independently, submit your business details, and complete payment verification to go live.
        </p>

        <div className="inline-flex rounded-xl bg-white border border-ivory-300 p-1 shadow-card mt-6 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('apply')}
            className={`px-5 py-2.5 rounded-lg transition-colors ${
              activeTab === 'apply' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            New Registration
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('track')}
            className={`px-5 py-2.5 rounded-lg transition-colors inline-flex items-center space-x-1.5 ${
              activeTab === 'track' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Track Status</span>
          </button>
        </div>
      </div>

      {activeTab === 'track' ? (
        <div className="bg-white rounded-2xl p-6 sm:p-10 border border-ivory-300 shadow-card space-y-6">
          <div className="text-center max-w-lg mx-auto">
            <h2 className="font-serif text-xl font-bold text-navy-900 mb-1">Track Registration Status</h2>
            <p className="text-xs text-slate-600">
              Enter your registered phone number or Application ID.
            </p>
          </div>
          <form onSubmit={handleTrackSubmit} className="max-w-md mx-auto flex gap-2">
            <input
              type="text"
              required
              value={trackingQuery}
              onChange={(e) => setTrackingQuery(e.target.value)}
              placeholder="Phone number or App ID"
              className={inputCls}
            />
            <button
              type="submit"
              disabled={trackingLoading}
              className="px-5 py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-semibold text-xs shrink-0"
            >
              {trackingLoading ? 'Checking...' : 'Check'}
            </button>
          </form>

          {trackingResults !== null && (
            <div className="space-y-3 pt-4 border-t border-ivory-200">
              {trackingResults.length === 0 ? (
                <p className="text-center text-xs text-slate-500 py-6">
                  No applications found matching "{trackingQuery}".
                </p>
              ) : (
                trackingResults.map((app) => {
                  const p = getPlanDefinition(app.requestedPackage);
                  return (
                    <div key={app.id} className="p-4 rounded-xl bg-ivory-100 border border-ivory-300 text-xs space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-sm text-navy-900">{app.businessName}</strong>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-gold-100 text-gold-800 border border-gold-300">
                          {app.status}
                        </span>
                      </div>
                      <p className="text-slate-600">
                        Plan: <strong>{p.name}</strong> (₹{p.price.toLocaleString('en-IN')}) • Area: {app.locality} • Ref: {app.id}
                      </p>
                      {app.adminNotes && (
                        <p className="text-navy-900 bg-white p-2 rounded border border-ivory-300">
                          <strong>Admin Note:</strong> {app.adminNotes}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="bg-white rounded-3xl p-6 sm:p-10 border border-ivory-300 shadow-card space-y-8">
          <div className="p-4 bg-gold-50 border border-gold-300 rounded-xl text-xs text-navy-900 flex items-start space-x-2.5">
            <Info className="w-4 h-4 text-gold-700 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Admin Verification Policy:</strong> Listings are activated only after admin review and actual payment verification — never from payment screenshots alone.
            </p>
          </div>

          {error && (
            <div className="p-4 bg-rose-50 text-rose-800 text-sm rounded-xl border border-rose-200 flex items-center space-x-2">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: Select Plan & Duration (Priority prominently first) */}
          <section>
            <h2 className="font-serif text-lg font-bold text-navy-900 mb-3 pb-2 border-b border-ivory-200 flex items-center space-x-2">
              <Tag className="w-4 h-4 text-gold-600" />
              <span>1. Select Your Plan &amp; Duration</span>
            </h2>
            <p className="text-xs text-slate-600 mb-4">
              Choose Priority Listing for top paid placement or Basic Listing for a verified directory profile, then select your calendar-month duration.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              {ACTIVE_PLAN_LIST.map((plan) => {
                const selected = formData.requestedPackage === plan.id;
                const isPriority = plan.id === 'priority';
                const cardPrice = pricing[plan.id][formData.subscriptionDuration];
                return (
                  <label
                    key={plan.id}
                    className={`relative p-5 rounded-2xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                      selected
                        ? isPriority
                          ? 'border-gold-500 bg-navy-900 text-white shadow-md'
                          : 'border-navy-900 bg-ivory-100 text-navy-900 shadow-sm'
                        : isPriority
                        ? 'border-gold-300 bg-gold-50/40 text-navy-900 hover:border-gold-500'
                        : 'border-ivory-300 bg-white text-navy-900 hover:border-navy-900/40'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-sm font-bold flex items-center space-x-1.5">
                          {isPriority && (
                            <Star className={`w-4 h-4 ${selected ? 'fill-gold-400 text-gold-400' : 'fill-gold-500 text-gold-500'}`} />
                          )}
                          <span>{plan.name}</span>
                        </span>
                        <input
                          type="radio"
                          name="requestedPackage"
                          value={plan.id}
                          checked={selected}
                          onChange={() => setFormData((prev) => ({ ...prev, requestedPackage: plan.id }))}
                          className="accent-gold-500"
                        />
                      </div>
                      <p className={`text-2xl font-extrabold mt-1 ${selected && isPriority ? 'text-gold-300' : 'text-navy-900'}`}>
                        ₹{cardPrice.toLocaleString('en-IN')}
                        <span className={`text-xs font-semibold ml-1.5 ${selected && isPriority ? 'text-slate-300' : 'text-slate-500'}`}>
                          / {formatDurationLabel(formData.subscriptionDuration)}
                        </span>
                      </p>
                      <p className={`text-[11px] font-semibold mt-1 ${selected && isPriority ? 'text-gold-300' : 'text-gold-700'}`}>
                        {isPriority ? 'Paid Priority Placement • Gold Badge' : 'Standard Listing • Verified Merchant'}
                      </p>
                      <p className={`text-[11px] mt-1.5 leading-snug ${selected && isPriority ? 'text-slate-300' : 'text-slate-600'}`}>
                        Up to {plan.photoLimit} photos
                        {isPriority ? ' • Offers Promo • 7-Day Banner' : ' • Call, WhatsApp & Maps'}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            {/* Duration selector */}
            <div className="grid grid-cols-3 gap-2.5">
              {SUBSCRIPTION_DURATIONS.map((opt) => {
                const active = formData.subscriptionDuration === opt.months;
                const price = pricing[formData.requestedPackage][opt.months];
                return (
                  <button
                    key={opt.months}
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, subscriptionDuration: opt.months }))}
                    className={`p-3 rounded-xl border-2 text-center transition-all ${
                      active
                        ? 'border-navy-900 bg-navy-900 text-white shadow-sm'
                        : 'border-ivory-300 bg-ivory-50 text-navy-900 hover:border-gold-400'
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                    <div className={`text-sm font-extrabold mt-0.5 ${active ? 'text-gold-300' : 'text-navy-900'}`}>
                      ₹{price.toLocaleString('en-IN')}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* STEP 2: Business Details */}
          <section>
            <h2 className="font-serif text-lg font-bold text-navy-900 mb-4 pb-2 border-b border-ivory-200 flex items-center space-x-2">
              <Building2 className="w-4 h-4 text-gold-600" />
              <span>2. Business Details</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-navy-900 mb-1">Business Name *</label>
                <input type="text" required name="businessName" value={formData.businessName} onChange={handleChange} placeholder="e.g. Sharma Sweets & Restaurant" className={inputCls} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-navy-900 mb-1">Owner / Contact Person *</label>
                <input type="text" required name="ownerName" value={formData.ownerName} onChange={handleChange} placeholder="Full name" className={inputCls} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-navy-900 mb-1">Business Category *</label>
                <select required name="categoryId" value={formData.categoryId} onChange={handleChange} className={inputCls}>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* STEP 3: Contact Details */}
          <section>
            <h2 className="font-serif text-lg font-bold text-navy-900 mb-4 pb-2 border-b border-ivory-200 flex items-center space-x-2">
              <Phone className="w-4 h-4 text-gold-600" />
              <span>3. Phone, WhatsApp &amp; Email</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-navy-900 mb-1">Calling Number *</label>
                <input type="tel" required name="phone" value={formData.phone} onChange={handleChange} placeholder="+91 94250 XXXXX" className={inputCls} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-navy-900 mb-1">WhatsApp Number</label>
                <input type="tel" name="whatsapp" value={formData.whatsapp} onChange={handleChange} placeholder="Same as phone if blank" className={inputCls} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-navy-900 mb-1">Email (for Owner Dashboard)</label>
                <input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="owner@example.com" className={inputCls} />
              </div>
            </div>
          </section>

          {/* STEP 4: Address & Locality */}
          <section>
            <h2 className="font-serif text-lg font-bold text-navy-900 mb-4 pb-2 border-b border-ivory-200 flex items-center space-x-2">
              <MapPin className="w-4 h-4 text-gold-600" />
              <span>4. Locality, Address &amp; Google Maps</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-navy-900">Locality *</label>
                  <button
                    type="button"
                    onClick={() => setIsAddingLocality(!isAddingLocality)}
                    className="text-[11px] font-semibold text-gold-700 hover:underline inline-flex items-center"
                  >
                    <Plus className="w-3 h-3 mr-0.5" />
                    <span>{isAddingLocality ? 'List' : 'Add New'}</span>
                  </button>
                </div>
                {!isAddingLocality ? (
                  <select name="locality" value={formData.locality} onChange={handleChange} className={inputCls}>
                    {localities.map((loc) => (
                      <option key={loc} value={loc}>{loc}</option>
                    ))}
                  </select>
                ) : (
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newLocalityInput}
                      onChange={(e) => setNewLocalityInput(e.target.value)}
                      placeholder="New locality"
                      className={inputCls}
                    />
                    <button type="button" onClick={handleAddNewLocality} className="px-3 rounded-lg bg-navy-900 text-white text-xs font-semibold">Add</button>
                    <button type="button" onClick={() => setIsAddingLocality(false)} className="p-2 text-slate-500"><X className="w-4 h-4" /></button>
                  </div>
                )}
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-navy-900 mb-1">Full Address *</label>
                <input type="text" required name="address" value={formData.address} onChange={handleChange} placeholder="Shop no., complex, landmark, Vidisha" className={inputCls} />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-navy-900 mb-1">Google Maps Location Link</label>
                <input type="url" name="mapUrl" value={formData.mapUrl} onChange={handleChange} placeholder="https://maps.app.goo.gl/..." className={inputCls} />
              </div>
            </div>
          </section>

          {/* STEP 5: Opening Hours, Description & Photos */}
          <section>
            <h2 className="font-serif text-lg font-bold text-navy-900 mb-4 pb-2 border-b border-ivory-200 flex items-center space-x-2">
              <Clock className="w-4 h-4 text-gold-600" />
              <span>5. Description, Timings &amp; Photos (Max {photoLimit})</span>
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-navy-900 mb-1">Business Description *</label>
                <textarea rows={3} required name="description" value={formData.description} onChange={handleChange} placeholder="Describe your products, services, and specialties..." className={inputCls} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1">Services / Products</label>
                  <input type="text" name="servicesInput" value={formData.servicesInput} onChange={handleChange} placeholder="Comma separated" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1">Opening Hours</label>
                  <input type="text" name="openingHours" value={formData.openingHours} onChange={handleChange} placeholder="09:00 AM - 08:30 PM" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1">Weekly Off</label>
                  <input type="text" name="weeklyOff" value={formData.weeklyOff} onChange={handleChange} placeholder="Sunday / None" className={inputCls} />
                </div>
              </div>

              <div className="p-4 bg-ivory-100 rounded-xl border border-ivory-300 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-navy-900">
                    Business Photographs — {selectedPlan.name} allows up to {photoLimit} photos
                  </span>
                  <span className="text-gold-700 font-semibold">
                    {photoLimit === 3 ? 'Upgrade to Priority for 6 photos' : '6 photo slots unlocked'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <ImageUploadInput label="Photo 1 (Main)" value={formData.photo1} onChange={(url) => setFormData((p) => ({ ...p, photo1: url }))} folder="vidisha-applications/storefronts" darkTheme={false} />
                  <ImageUploadInput label="Photo 2" value={formData.photo2} onChange={(url) => setFormData((p) => ({ ...p, photo2: url }))} folder="vidisha-applications/interiors" darkTheme={false} />
                  <ImageUploadInput label="Photo 3" value={formData.photo3} onChange={(url) => setFormData((p) => ({ ...p, photo3: url }))} folder="vidisha-applications/specialties" darkTheme={false} />
                  {photoLimit >= 6 && (
                    <>
                      <ImageUploadInput label="Photo 4 (Premium)" value={formData.photo4} onChange={(url) => setFormData((p) => ({ ...p, photo4: url }))} folder="vidisha-applications/gallery" darkTheme={false} />
                      <ImageUploadInput label="Photo 5 (Premium)" value={formData.photo5} onChange={(url) => setFormData((p) => ({ ...p, photo5: url }))} folder="vidisha-applications/gallery" darkTheme={false} />
                      <ImageUploadInput label="Photo 6 (Premium)" value={formData.photo6} onChange={(url) => setFormData((p) => ({ ...p, photo6: url }))} folder="vidisha-applications/gallery" darkTheme={false} />
                    </>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* STEP 6: Manual Payment Details (Optional Ref, Never Auto-Activates) */}
          <section>
            <h2 className="font-serif text-lg font-bold text-navy-900 mb-4 pb-2 border-b border-ivory-200 flex items-center space-x-2">
              <CreditCard className="w-4 h-4 text-gold-600" />
              <span>6. Payment Instructions (Manual Verification)</span>
            </h2>
            <div className="p-4 sm:p-5 bg-ivory-100 rounded-xl border border-ivory-300 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                <div>
                  <p className="text-xs text-slate-500 font-medium">Pay to ({PAYMENT_INSTRUCTIONS.payeeName})</p>
                  <p className="font-mono font-bold text-navy-900 text-base">UPI: {PAYMENT_INSTRUCTIONS.upiId}</p>
                </div>
                <div className="sm:text-right">
                  <p className="text-xs text-slate-500">Selected Plan Amount</p>
                  <p className="text-xl font-extrabold text-navy-900">
                    ₹{selectedPrice.toLocaleString('en-IN')}{' '}
                    <span className="text-xs font-medium text-gold-700">
                      ({selectedPlan.shortName} • {formatDurationLabel(formData.subscriptionDuration)})
                    </span>
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1">Payment Method</label>
                  <select name="paymentMethod" value={formData.paymentMethod} onChange={handleChange} className={inputCls}>
                    <option value="upi">UPI (PhonePe / GPay / Paytm)</option>
                    <option value="bank_transfer">Bank Transfer (IMPS/NEFT)</option>
                    <option value="cash">Cash (In Person)</option>
                    <option value="cheque">Cheque</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1">Transaction Reference / UTR (Optional)</label>
                  <input type="text" name="paymentReference" value={formData.paymentReference} onChange={handleChange} placeholder="e.g. 435612345678 (if already paid)" className={inputCls} />
                </div>
              </div>
              <p className="text-[11px] text-slate-600">{PAYMENT_INSTRUCTIONS.note}</p>
            </div>
          </section>

          {/* Consent & Submit */}
          <div className="space-y-4">
            <label className="flex items-start space-x-3 p-4 rounded-xl bg-ivory-50 border border-ivory-300 cursor-pointer text-xs text-slate-700">
              <input type="checkbox" required name="consentTerms" checked={formData.consentTerms} onChange={handleChange} className="mt-0.5 w-4 h-4 accent-navy-900" />
              <span>
                I confirm I am authorized to list this business in Vidisha. I understand that my listing will be activated only after admin review and actual payment verification, and that subscription duration ({formatDurationLabel(formData.subscriptionDuration)}) runs in exact calendar months from the activation date. I agree to the{' '}
                <Link to="/listing-policy" target="_blank" className="text-navy-900 font-semibold underline">
                  Listing Policy
                </Link>.
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-bold text-sm shadow-sm inline-flex items-center justify-center space-x-2 disabled:opacity-60 transition-colors"
            >
              <span>
                {submitting
                  ? 'Submitting Registration...'
                  : `Submit Registration (${selectedPlan.shortName} • ${formatDurationLabel(formData.subscriptionDuration)} – ₹${selectedPrice.toLocaleString('en-IN')})`}
              </span>
              <ArrowRight className="w-4 h-4 text-gold-400" />
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default ListBusinessPage;
