import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Eye,
  Phone,
  MessageSquare,
  MapPin,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Star,
  ShieldCheck,
  CreditCard,
  Receipt,
  Save,
  ExternalLink,
  Search,
  Sparkles,
  LogOut
} from 'lucide-react';
import { signInWithEmailAndPassword, signInWithPopup, signOut, onAuthStateChanged, User } from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../lib/firebase';
import {
  ActivePlanId,
  BRAND_NAME,
  BUSINESS_PLANS,
  Business,
  PAYMENT_INSTRUCTIONS,
  PaymentRecord,
  SUBSCRIPTION_DURATIONS,
  SubscriptionDurationMonths,
} from '../types';
import { StorageService } from '../services/storageService';
import { PaymentService } from '../services/paymentService';
import {
  formatDurationLabel,
  getAuthoritativePlanPrice,
  getEffectiveEntitlement,
} from '../utils/subscriptionHelpers';
import { ImageUploadInput } from '../components/common/ImageUploadInput';
import { PaymentReceiptModal } from '../components/common/PaymentReceiptModal';
import { SEOHead } from '../components/seo/SEOHead';

export const OwnerDashboardPage: React.FC = () => {
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [lookupPhone, setLookupPhone] = useState('');
  const [matchedBusinesses, setMatchedBusinesses] = useState<Business[]>([]);
  const [selectedBizId, setSelectedBizId] = useState<string>('');
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [receiptPayment, setReceiptPayment] = useState<PaymentRecord | null>(null);

  // Auth inputs
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  // Edit business form
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    description: '',
    phone: '',
    whatsapp: '',
    address: '',
    openingHours: '',
    weeklyOff: '',
    mapUrl: '',
    gallery: [] as string[],
  });

  // Payment request modal
  const [planRequestModal, setPlanRequestModal] = useState<{
    open: boolean;
    planId: ActivePlanId;
    durationMonths: SubscriptionDurationMonths;
    purpose: NonNullable<PaymentRecord['purpose']>;
  }>({ open: false, planId: 'priority', durationMonths: 3, purpose: 'renewal' });
  const [refNumber, setRefNumber] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentRecord['paymentMethod']>('upi');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const selectedBiz = matchedBusinesses.find((b) => b.id === selectedBizId) || matchedBusinesses[0] || null;
  const ent = selectedBiz ? getEffectiveEntitlement(selectedBiz) : null;

  useEffect(() => {
    if (isFirebaseConfigured && auth) {
      const unsub = onAuthStateChanged(auth, async (u) => {
        setFbUser(u);
        if (u) {
          await loadBusinessesForUser(u.uid, u.email || undefined);
        }
      });
      return () => unsub();
    }
  }, []);

  useEffect(() => {
    if (selectedBiz) {
      setEditForm({
        description: selectedBiz.description || '',
        phone: selectedBiz.phone || '',
        whatsapp: selectedBiz.whatsapp || '',
        address: selectedBiz.address || '',
        openingHours: typeof selectedBiz.openingHours === 'string' ? selectedBiz.openingHours : '',
        weeklyOff: selectedBiz.weeklyOff || '',
        mapUrl: selectedBiz.mapUrl || '',
        gallery: [...(selectedBiz.gallery || [])],
      });
      PaymentService.getPaymentsForBusiness(selectedBiz.id)
        .then(setPayments)
        .catch(() => setPayments([]));
    }
  }, [selectedBiz?.id]);

  const loadBusinessesForUser = async (uid?: string, userEmail?: string, phoneQuery?: string) => {
    setLoading(true);
    try {
      const all = await StorageService.getBusinesses();
      const cleanPhone = (phoneQuery || '').replace(/[^0-9]/g, '');
      const matches = all.filter((b) => {
        if (uid && b.ownerUid === uid) return true;
        if (userEmail && b.ownerEmail?.toLowerCase() === userEmail.toLowerCase()) return true;
        if (userEmail && b.email?.toLowerCase() === userEmail.toLowerCase()) return true;
        if (cleanPhone.length >= 10) {
          const bp = (b.phone || '').replace(/[^0-9]/g, '');
          const bw = (b.whatsapp || '').replace(/[^0-9]/g, '');
          return bp.includes(cleanPhone.slice(-10)) || bw.includes(cleanPhone.slice(-10));
        }
        return false;
      });
      setMatchedBusinesses(matches);
      if (matches.length > 0) setSelectedBizId(matches[0].id);
      if (matches.length === 0 && phoneQuery) {
        setNotice({ type: 'error', text: 'No business profile found for that phone number.' });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!auth) {
      setAuthError('Authentication is unavailable. Use phone lookup below to check status.');
      return;
    }
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: any) {
      setAuthError(err?.message || 'Sign-in failed.');
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError('');
    if (!auth) return;
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      setAuthError(err?.message || 'Google sign-in failed.');
    }
  };

  const handlePhoneLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    await loadBusinessesForUser(undefined, undefined, lookupPhone);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBiz || !ent) return;
    if (!fbUser && !StorageService.isUsingFirebase()) {
      // Allow local dev testing
    } else if (!fbUser || (selectedBiz.ownerUid && selectedBiz.ownerUid !== fbUser.uid)) {
      setNotice({
        type: 'error',
        text: 'Please sign in with the linked business owner account to save edits directly, or WhatsApp support for verification.',
      });
      return;
    }

    const maxPhotos = Math.max(3, ent.photoLimit || 3);
    const trimmedGallery = editForm.gallery.filter(Boolean).slice(0, maxPhotos);

    try {
      const updated = await StorageService.saveBusiness({
        ...selectedBiz,
        description: editForm.description,
        phone: editForm.phone,
        whatsapp: editForm.whatsapp,
        address: editForm.address,
        openingHours: editForm.openingHours,
        weeklyOff: editForm.weeklyOff,
        mapUrl: editForm.mapUrl,
        gallery: trimmedGallery,
        coverImageUrl: trimmedGallery[0] || selectedBiz.coverImageUrl,
      });
      setMatchedBusinesses((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      setEditing(false);
      setNotice({ type: 'success', text: 'Business details updated successfully.' });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Unable to save edits. Ensure your owner account is linked.' });
    }
  };

  const handleSubmitPaymentRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBiz || !refNumber.trim()) return;
    try {
      const created = await PaymentService.submitPaymentRequest({
        businessId: selectedBiz.id,
        businessName: selectedBiz.name,
        planId: planRequestModal.planId,
        durationMonths: planRequestModal.durationMonths,
        referenceNumber: refNumber.trim(),
        paymentMethod: payMethod,
        purpose: planRequestModal.purpose,
        submittedBy: fbUser?.email || selectedBiz.phone || 'business_owner',
      });
      setPayments((prev) => [created, ...prev]);
      setPlanRequestModal((p) => ({ ...p, open: false }));
      setRefNumber('');
      setNotice({
        type: 'success',
        text: `Payment reference submitted for ${created.packageName}. It will activate only after Main Admin verification.`,
      });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Failed to submit payment reference.' });
    }
  };

  const maxAllowedPhotos = ent ? Math.max(3, ent.photoLimit || 3) : 3;

  return (
    <div className="min-h-screen bg-ivory-100 py-8 sm:py-12 pb-24">
      <SEOHead title={`Business Owner Dashboard | ${BRAND_NAME}`} noIndex={true} />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-gold-700">{BRAND_NAME}</p>
            <h1 className="font-serif text-2xl sm:text-4xl font-bold text-navy-900">
              Business Owner Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Manage your listing details, plan status, expiry reminders, analytics, renewals, and receipts.
            </p>
          </div>
          {fbUser && (
            <button
              onClick={() => auth && signOut(auth).then(() => { setMatchedBusinesses([]); setFbUser(null); })}
              className="self-start inline-flex items-center space-x-1.5 px-4 py-2 rounded-lg bg-white border border-ivory-300 text-xs font-semibold text-navy-900 hover:bg-ivory-200"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out ({fbUser.email})</span>
            </button>
          )}
        </div>

        {notice && (
          <div
            className={`p-4 rounded-xl text-xs sm:text-sm font-medium border flex items-center justify-between ${
              notice.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            <span>{notice.text}</span>
            <button onClick={() => setNotice(null)} className="text-xs font-bold underline ml-3">Dismiss</button>
          </div>
        )}

        {/* Access / Sign-in & Phone Lookup Card when no business loaded */}
        {!selectedBiz && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-ivory-300 shadow-card p-6 sm:p-8 space-y-4">
              <h2 className="font-serif text-xl font-bold text-navy-900">Sign In as Business Owner</h2>
              <p className="text-xs text-slate-600">
                Sign in with the email linked to your business listing to edit photos, info, and manage renewals.
              </p>
              {authError && <p className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-lg border border-rose-200">{authError}</p>}
              <form onSubmit={handleEmailLogin} className="space-y-3">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Owner Email"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-ivory-300 bg-ivory-50 text-sm text-navy-900"
                />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-ivory-300 bg-ivory-50 text-sm text-navy-900"
                />
                <button type="submit" className="w-full py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-semibold text-sm">
                  Sign In
                </button>
              </form>
              <button
                type="button"
                onClick={handleGoogleLogin}
                className="w-full py-2.5 rounded-lg bg-ivory-100 hover:bg-ivory-200 border border-ivory-300 text-navy-900 font-semibold text-sm"
              >
                Continue with Google
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-ivory-300 shadow-card p-6 sm:p-8 space-y-4">
              <h2 className="font-serif text-xl font-bold text-navy-900">Quick Status Lookup</h2>
              <p className="text-xs text-slate-600">
                Enter your registered 10-digit business phone number to view your current plan, expiry date, analytics, and receipts.
              </p>
              <form onSubmit={handlePhoneLookup} className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    value={lookupPhone}
                    onChange={(e) => setLookupPhone(e.target.value)}
                    placeholder="Registered Phone Number"
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-ivory-300 bg-ivory-50 text-sm text-navy-900"
                  />
                </div>
                <button type="submit" disabled={loading} className="w-full py-2.5 rounded-lg bg-gold-500 hover:bg-gold-400 text-navy-950 font-bold text-sm">
                  {loading ? 'Searching...' : 'View My Business Status'}
                </button>
              </form>
              <p className="text-xs text-slate-500 pt-2">
                Haven’t registered yet?{' '}
                <Link to="/list-your-business" className="text-navy-900 font-semibold underline">
                  List your business here
                </Link>.
              </p>
            </div>
          </div>
        )}

        {/* Active Business Dashboard */}
        {selectedBiz && ent && (
          <div className="space-y-6">
            {matchedBusinesses.length > 1 && (
              <div className="bg-white rounded-xl border border-ivory-300 p-3 flex flex-wrap gap-2 items-center text-xs">
                <span className="font-semibold text-slate-500">Your Businesses:</span>
                {matchedBusinesses.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setSelectedBizId(b.id)}
                    className={`px-3 py-1.5 rounded-lg font-semibold ${
                      b.id === selectedBiz.id ? 'bg-navy-900 text-white' : 'bg-ivory-100 text-navy-900'
                    }`}
                  >
                    {b.name}
                  </button>
                ))}
              </div>
            )}

            {/* Renewal / Expiry Alert Banner */}
            {(ent.reminderUrgency === 'expired' || ent.reminderUrgency === '2_days' || ent.reminderUrgency === '7_days') && (
              <div
                className={`rounded-2xl p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  ent.reminderUrgency === 'expired' || ent.reminderUrgency === '2_days'
                    ? 'bg-rose-50 border-rose-300 text-rose-900'
                    : 'bg-amber-50 border-amber-300 text-amber-950'
                }`}
              >
                <div className="flex items-start space-x-3">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-bold">
                      {ent.reminderUrgency === 'expired'
                        ? 'Your Premium Subscription Has Expired'
                        : `Renewal Reminder: Premium Expires in ${ent.daysRemaining} Day(s)`}
                    </p>
                    <p className="text-xs mt-0.5 opacity-90">
                      {ent.hasStandardLifetime
                        ? 'Your legacy Standard Lifetime listing remains active permanently, while Priority badge & placement require renewal.'
                        : 'Your business listing is inactive (or will become inactive) until renewed by Main Admin verification.'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    onClick={() => setPlanRequestModal({ open: true, planId: 'priority', durationMonths: 3, purpose: 'renewal' })}
                    className="px-4 py-2 rounded-lg bg-gold-500 text-navy-950 text-xs font-bold"
                  >
                    Renew Priority (₹2,499 / 3M)
                  </button>
                  <button
                    onClick={() => setPlanRequestModal({ open: true, planId: 'basic', durationMonths: 3, purpose: 'renewal' })}
                    className="px-4 py-2 rounded-lg bg-navy-900 text-white text-xs font-bold"
                  >
                    Renew Basic (₹1,499 / 3M)
                  </button>
                </div>
              </div>
            )}

            {/* Business Header & Plan Summary */}
            <div className="bg-white rounded-2xl border border-ivory-300 shadow-card p-6 sm:p-7">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-ivory-200">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span
                      className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${
                        ent.isPubliclyActive
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{ent.isPubliclyActive ? 'Active Publicly' : 'Inactive'}</span>
                    </span>
                    <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-navy-900 text-gold-300">
                      {ent.canUsePremiumFeatures ? <Star className="w-3 h-3 fill-gold-400" /> : <ShieldCheck className="w-3 h-3" />}
                      <span>{ent.effectivePlanLabel}</span>
                    </span>
                    {ent.hasStandardLifetime && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-ivory-200 text-navy-900">
                        Standard Lifetime Owned
                      </span>
                    )}
                  </div>
                  <h2 className="font-serif text-2xl font-bold text-navy-900">{selectedBiz.name}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selectedBiz.categoryName} • {selectedBiz.locality}, Vidisha • Payment: <strong className="capitalize">{selectedBiz.paymentStatus.replace('_', ' ')}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {ent.isPubliclyActive && (
                    <Link
                      to={`/business/${selectedBiz.slug}`}
                      className="px-4 py-2 rounded-lg bg-ivory-100 hover:bg-ivory-200 border border-ivory-300 text-xs font-semibold text-navy-900 inline-flex items-center space-x-1.5"
                    >
                      <span>View Live Profile</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  )}
                  <button
                    onClick={() => setEditing(!editing)}
                    className="px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold"
                  >
                    {editing ? 'Cancel Edit' : 'Edit Info & Photos'}
                  </button>
                </div>
              </div>

              {/* Plan Status Details Row */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-5 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Current Plan</p>
                  <p className="font-bold text-navy-900 mt-0.5">{ent.effectivePlanLabel}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Premium Expiry Date</p>
                  <p className="font-bold text-navy-900 mt-0.5">
                    {ent.premiumExpiryDateStr || (ent.hasStandardLifetime ? 'No Expiry (Lifetime)' : '—')}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Days Remaining</p>
                  <p className="font-bold text-gold-700 mt-0.5">
                    {ent.daysRemaining !== null
                      ? ent.daysRemaining > 0
                        ? `${ent.daysRemaining} day(s)`
                        : 'Expired'
                      : ent.hasStandardLifetime
                      ? 'Permanent*'
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Photo Upload Limit</p>
                  <p className="font-bold text-navy-900 mt-0.5">
                    {(selectedBiz.gallery || []).length} / {maxAllowedPhotos} photos
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-600 mt-4 p-3 rounded-lg bg-ivory-100 border border-ivory-200">
                {ent.statusSummary}
              </p>

              {/* Action Buttons: Priority / Basic Renewal & Upgrade */}
              <div className="flex flex-wrap gap-2.5 mt-5">
                <button
                  onClick={() =>
                    setPlanRequestModal({
                      open: true,
                      planId: 'priority',
                      durationMonths: 3,
                      purpose: ent.hasActivePremium || ent.hasExpiredPremium ? 'renewal' : 'upgrade_to_premium',
                    })
                  }
                  className="px-4 py-2.5 rounded-lg bg-gold-500 hover:bg-gold-400 text-navy-950 text-xs font-bold inline-flex items-center space-x-1.5"
                >
                  <Star className="w-4 h-4 fill-navy-950" />
                  <span>{ent.hasActivePremium ? 'Renew Priority Listing' : 'Upgrade to Priority Listing'}</span>
                </button>
                <button
                  onClick={() =>
                    setPlanRequestModal({
                      open: true,
                      planId: 'basic',
                      durationMonths: 3,
                      purpose: 'renewal',
                    })
                  }
                  className="px-4 py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-bold inline-flex items-center space-x-1.5"
                >
                  <ShieldCheck className="w-4 h-4 text-gold-400" />
                  <span>Renew Basic Listing</span>
                </button>
              </div>
            </div>

            {/* Analytics Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Profile Views', value: selectedBiz.viewCount || 0, icon: Eye },
                { label: 'Call Clicks', value: selectedBiz.callClicks || 0, icon: Phone },
                { label: 'WhatsApp Clicks', value: selectedBiz.whatsappClicks || 0, icon: MessageSquare },
                { label: 'Maps Clicks', value: selectedBiz.mapsClicks || 0, icon: MapPin },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div key={stat.label} className="bg-white rounded-2xl border border-ivory-300 shadow-card p-5">
                    <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                      <span className="font-semibold">{stat.label}</span>
                      <Icon className="w-4 h-4 text-gold-600" />
                    </div>
                    <p className="text-3xl font-extrabold text-navy-900">{stat.value.toLocaleString('en-IN')}</p>
                  </div>
                );
              })}
            </div>

            {/* Edit Business Form */}
            {editing && (
              <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl border border-ivory-300 shadow-card p-6 space-y-4">
                <h3 className="font-serif text-xl font-bold text-navy-900">
                  Edit Business Information &amp; Photos (Limit: {maxAllowedPhotos})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-navy-900 mb-1">Description</label>
                    <textarea
                      rows={3}
                      value={editForm.description}
                      onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-ivory-300 bg-ivory-50 text-navy-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy-900 mb-1">Phone</label>
                    <input type="tel" value={editForm.phone} onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-ivory-300 bg-ivory-50 text-navy-900" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy-900 mb-1">WhatsApp</label>
                    <input type="tel" value={editForm.whatsapp} onChange={(e) => setEditForm((p) => ({ ...p, whatsapp: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-ivory-300 bg-ivory-50 text-navy-900" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-navy-900 mb-1">Address</label>
                    <input type="text" value={editForm.address} onChange={(e) => setEditForm((p) => ({ ...p, address: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-ivory-300 bg-ivory-50 text-navy-900" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy-900 mb-1">Opening Hours</label>
                    <input type="text" value={editForm.openingHours} onChange={(e) => setEditForm((p) => ({ ...p, openingHours: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-ivory-300 bg-ivory-50 text-navy-900" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy-900 mb-1">Weekly Off</label>
                    <input type="text" value={editForm.weeklyOff} onChange={(e) => setEditForm((p) => ({ ...p, weeklyOff: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-ivory-300 bg-ivory-50 text-navy-900" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-navy-900 mb-1">Google Maps Link</label>
                    <input type="url" value={editForm.mapUrl} onChange={(e) => setEditForm((p) => ({ ...p, mapUrl: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-ivory-300 bg-ivory-50 text-navy-900" />
                  </div>
                </div>

                <div className="pt-2">
                  <p className="text-xs font-bold text-navy-900 mb-2">
                    Photos ({maxAllowedPhotos} maximum allowed on your current plan)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {Array.from({ length: maxAllowedPhotos }).map((_, idx) => (
                      <ImageUploadInput
                        key={idx}
                        label={`Photo ${idx + 1}`}
                        value={editForm.gallery[idx] || ''}
                        onChange={(url) =>
                          setEditForm((prev) => {
                            const next = [...prev.gallery];
                            next[idx] = url;
                            return { ...prev, gallery: next };
                          })
                        }
                        folder="vidisha-businesses/gallery"
                        darkTheme={false}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-ivory-200">
                  <button type="button" onClick={() => setEditing(false)} className="px-4 py-2 rounded-lg bg-ivory-200 text-navy-900 text-xs font-semibold">
                    Cancel
                  </button>
                  <button type="submit" className="px-5 py-2 rounded-lg bg-navy-900 text-white text-xs font-bold inline-flex items-center space-x-1.5">
                    <Save className="w-4 h-4 text-gold-400" />
                    <span>Save Changes</span>
                  </button>
                </div>
              </form>
            )}

            {/* Payment History & Receipts */}
            <div className="bg-white rounded-2xl border border-ivory-300 shadow-card overflow-hidden">
              <div className="px-6 py-4 border-b border-ivory-200 flex items-center justify-between">
                <h3 className="font-serif text-lg font-bold text-navy-900 flex items-center space-x-2">
                  <CreditCard className="w-5 h-5 text-gold-600" />
                  <span>Payment History &amp; Receipts</span>
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-ivory-100 text-slate-600 uppercase tracking-wider font-semibold">
                    <tr>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Plan</th>
                      <th className="px-5 py-3">Amount</th>
                      <th className="px-5 py-3">Ref</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ivory-200">
                    {payments.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                          No payment records yet. Verified receipts will appear here after admin confirmation.
                        </td>
                      </tr>
                    ) : (
                      payments.map((p) => (
                        <tr key={p.id}>
                          <td className="px-5 py-3.5">{p.paymentDate}</td>
                          <td className="px-5 py-3.5 font-semibold text-navy-900">{p.packageName}</td>
                          <td className="px-5 py-3.5 font-bold text-navy-900">₹{p.amount.toLocaleString('en-IN')}</td>
                          <td className="px-5 py-3.5 font-mono text-slate-600">{p.referenceNumber}</td>
                          <td className="px-5 py-3.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                p.status === 'verified'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : p.status === 'rejected'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {p.status}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <button
                              onClick={() => setReceiptPayment(p)}
                              className="inline-flex items-center space-x-1 text-navy-900 hover:text-gold-700 font-semibold"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                              <span>View</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Plan Renewal / Upgrade Request Modal */}
      {planRequestModal.open && selectedBiz && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-ivory-300 space-y-4">
            <div className="flex items-center justify-between border-b border-ivory-200 pb-3">
              <h3 className="font-serif text-lg font-bold text-navy-900">
                {BUSINESS_PLANS[planRequestModal.planId].name}
              </h3>
              <button onClick={() => setPlanRequestModal((p) => ({ ...p, open: false }))} className="text-slate-400 hover:text-navy-900">✕</button>
            </div>
            <div className="bg-ivory-100 rounded-xl p-4 text-xs space-y-2">
              <div className="grid grid-cols-3 gap-1.5 mb-2">
                {SUBSCRIPTION_DURATIONS.map((opt) => (
                  <button
                    key={opt.months}
                    type="button"
                    onClick={() => setPlanRequestModal((p) => ({ ...p, durationMonths: opt.months }))}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition-colors ${
                      planRequestModal.durationMonths === opt.months
                        ? 'bg-navy-900 text-white border-navy-900'
                        : 'bg-white text-navy-900 border-ivory-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-slate-500">Pay exact amount via UPI ({PAYMENT_INSTRUCTIONS.payeeName}):</p>
              <p className="font-mono font-bold text-navy-900 text-sm">UPI: {PAYMENT_INSTRUCTIONS.upiId}</p>
              <p className="font-extrabold text-xl text-navy-900 pt-1">
                ₹{getAuthoritativePlanPrice(planRequestModal.planId, planRequestModal.durationMonths).toLocaleString('en-IN')}{' '}
                <span className="text-xs font-medium text-gold-700">
                  ({formatDurationLabel(planRequestModal.durationMonths)})
                </span>
              </p>
            </div>
            <form onSubmit={handleSubmitPaymentRequest} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-navy-900 mb-1">Payment Method</label>
                <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as any)} className="w-full px-3 py-2 rounded-lg border border-ivory-300 bg-ivory-50 text-navy-900">
                  <option value="upi">UPI</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="cash">Cash</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-navy-900 mb-1">Transaction Reference / UTR *</label>
                <input
                  type="text"
                  required
                  value={refNumber}
                  onChange={(e) => setRefNumber(e.target.value)}
                  placeholder="Enter exact UTR / Transaction ID"
                  className="w-full px-3 py-2 rounded-lg border border-ivory-300 bg-ivory-50 text-navy-900"
                />
              </div>
              <p className="text-[11px] text-slate-500">{PAYMENT_INSTRUCTIONS.note}</p>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPlanRequestModal((p) => ({ ...p, open: false }))} className="px-4 py-2 rounded-lg bg-ivory-200 text-navy-900 font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-navy-900 text-white font-bold">
                  Submit for Verification
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {receiptPayment && <PaymentReceiptModal payment={receiptPayment} onClose={() => setReceiptPayment(null)} />}
    </div>
  );
};

export default OwnerDashboardPage;
