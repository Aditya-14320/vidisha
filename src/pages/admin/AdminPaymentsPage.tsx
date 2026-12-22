import React, { useState, useEffect } from 'react';
import {
  Plus,
  Download,
  CheckCircle2,
  Clock,
  XCircle,
  X,
  Receipt
} from 'lucide-react';
import {
  ACTIVE_PLAN_LIST,
  ActivePlanId,
  BUSINESS_PLANS,
  Business,
  CorePlanId,
  OFFICIAL_PLAN_PRICING,
  PaymentRecord,
  SUBSCRIPTION_DURATIONS,
  SubscriptionDurationMonths,
} from '../../types';
import { PaymentService } from '../../services/paymentService';
import { StorageService } from '../../services/storageService';
import { useAuth } from '../../context/AuthContext';
import {
  computePlanPeriod,
  formatDurationLabel,
  generateReceiptNumber,
  getAuthoritativePlanPrice,
} from '../../utils/subscriptionHelpers';
import { PaymentReceiptModal } from '../../components/common/PaymentReceiptModal';

export const AdminPaymentsPage: React.FC = () => {
  const { currentUser } = useAuth();
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [pricing, setPricing] = useState<Record<CorePlanId, Record<SubscriptionDurationMonths, number>>>({
    basic: { ...OFFICIAL_PLAN_PRICING.basic },
    priority: { ...OFFICIAL_PLAN_PRICING.priority },
  });
  const [editingPricing, setEditingPricing] = useState(false);
  const [pricingDraft, setPricingDraft] = useState<Record<CorePlanId, Record<SubscriptionDurationMonths, number>>>({
    basic: { ...OFFICIAL_PLAN_PRICING.basic },
    priority: { ...OFFICIAL_PLAN_PRICING.priority },
  });
  const [savingPricing, setSavingPricing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [receiptPayment, setReceiptPayment] = useState<PaymentRecord | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Manual verified payment form
  const [businessId, setBusinessId] = useState('');
  const [planId, setPlanId] = useState<ActivePlanId>('priority');
  const [durationMonths, setDurationMonths] = useState<SubscriptionDurationMonths>(3);
  const [paymentMethod, setPaymentMethod] = useState<PaymentRecord['paymentMethod']>('upi');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [receiptNotes, setReceiptNotes] = useState('');

  const selectedPlan = BUSINESS_PLANS[planId];
  const selectedPrice = getAuthoritativePlanPrice(planId, durationMonths, pricing);

  const loadData = async () => {
    setLoading(true);
    const [pays, bizList, livePricing] = await Promise.all([
      PaymentService.getPayments(),
      StorageService.getBusinesses(),
      StorageService.getPlanPricing(),
    ]);
    setPayments(pays);
    setBusinesses(bizList);
    setPricing(livePricing);
    setPricingDraft(livePricing);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPricing(true);
    try {
      const saved = await StorageService.savePlanPricing(pricingDraft, currentUser?.email || 'main_admin');
      setPricing(saved);
      setEditingPricing(false);
      setMessage('Official package pricing updated successfully.');
    } catch (err: any) {
      setMessage(`Failed to update pricing: ${err?.message || 'Permission denied'}`);
    } finally {
      setSavingPricing(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessId || !referenceNumber.trim()) {
      setMessage('Please select a business and provide a valid transaction reference.');
      return;
    }

    const biz = businesses.find((b) => b.id === businessId);
    if (!biz) return;

    const now = new Date();
    const period = computePlanPeriod(planId, biz, now, durationMonths);

    const created = await PaymentService.recordPayment({
      businessId: biz.id,
      businessName: biz.name,
      amount: selectedPrice,
      currency: 'INR',
      packageId: planId,
      packageName: `${selectedPlan.name} (${period.validityLabel})`,
      planId,
      planName: selectedPlan.name,
      planPrice: selectedPrice,
      subscriptionDuration: durationMonths,
      activatedAt: now.toISOString(),
      listingExpiresAt: period.periodEnd,
      validityLabel: period.validityLabel,
      paymentMethod,
      referenceNumber: referenceNumber.trim(),
      paymentDate: now.toISOString().split('T')[0],
      periodMonths: durationMonths,
      periodDays: period.periodDays,
      periodStart: period.periodStart,
      periodEnd: period.periodEnd,
      status: 'verified',
      purpose: 'new_listing',
      recordedBy: currentUser?.email || 'admin',
      verifiedBy: currentUser?.email || 'admin',
      verifiedAt: now.toISOString(),
      receiptNotes: receiptNotes.trim() || undefined,
    });

    setMessage(`Verified payment of ₹${created.amount.toLocaleString('en-IN')} recorded for "${biz.name}" — ${period.validityLabel}, expires ${period.periodEnd} (Receipt ${created.receiptNumber}).`);
    setShowModal(false);
    setReferenceNumber('');
    setReceiptNotes('');
    await loadData();
  };

  const handleVerifyPending = async (payment: PaymentRecord) => {
    if (!window.confirm(`Confirm you have actually received ₹${payment.amount} (Ref: ${payment.referenceNumber}) for "${payment.businessName}"?`)) return;
    const res = await PaymentService.verifyAndActivatePayment(payment.id, currentUser?.email || 'admin');
    if (res.success) {
      setMessage(`Payment verified & plan activated for "${payment.businessName}". Receipt: ${res.payment?.receiptNumber}`);
      await loadData();
    } else {
      setMessage(res.error || 'Failed to verify payment.');
    }
  };

  const handleRejectPending = async (payment: PaymentRecord) => {
    const reason = window.prompt(`Reason for rejecting payment ref "${payment.referenceNumber}":`, 'Transaction not received / invalid reference');
    if (reason === null) return;
    const res = await PaymentService.rejectPayment(payment.id, reason, currentUser?.email || 'admin');
    if (res.success) {
      setMessage(`Payment rejected for "${payment.businessName}". Listing was NOT activated.`);
      await loadData();
    } else {
      setMessage(res.error || 'Failed to reject payment.');
    }
  };

  const handleExportCSV = () => {
    const csvData = PaymentService.exportToCSV(payments);
    const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `vidishacity_payments_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const totalCollected = payments.filter((p) => p.status === 'verified').reduce((sum, p) => sum + (p.amount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Payments, Verification &amp; Receipts</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Verify actual UPI/bank transactions before activating Basic Listing (₹{pricing.basic[3]}/₹{pricing.basic[6]}/₹{pricing.basic[12]}) or Priority Listing (₹{pricing.priority[3]}/₹{pricing.priority[6]}/₹{pricing.priority[12]}).
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button onClick={handleExportCSV} className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs inline-flex items-center space-x-1">
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
          <button onClick={() => setShowModal(true)} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs inline-flex items-center space-x-1">
            <Plus className="w-4 h-4" />
            <span>Record Verified Payment</span>
          </button>
        </div>
      </div>

      {message && (
        <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-semibold flex items-center justify-between">
          <span>{message}</span>
          <button onClick={() => setMessage(null)}><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <span className="text-xs text-slate-500 font-semibold">Total Verified Revenue</span>
          <p className="text-2xl font-black text-emerald-700 mt-1">₹{totalCollected.toLocaleString('en-IN')}</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <span className="text-xs text-slate-500 font-semibold">Verified Receipts</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{payments.filter((p) => p.status === 'verified').length}</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <span className="text-xs text-slate-500 font-semibold">Awaiting Verification</span>
          <p className="text-2xl font-black text-amber-600 mt-1">{payments.filter((p) => p.status === 'pending').length}</p>
        </div>
      </div>

      {/* Main Admin Official Pricing Control */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Official Package Pricing (Owner Only)</h2>
            <p className="text-[11px] text-slate-500">Calendar-month pricing saved in Firestore appSettings/pricing.</p>
          </div>
          {!editingPricing && (
            <button
              onClick={() => {
                setPricingDraft({ basic: { ...pricing.basic }, priority: { ...pricing.priority } });
                setEditingPricing(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
            >
              Edit Prices
            </button>
          )}
        </div>

        {editingPricing ? (
          <form onSubmit={handleSavePricing} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(['priority', 'basic'] as const).map((pKey) => (
                <div key={pKey} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                    {pKey === 'priority' ? 'Priority Listing' : 'Basic Listing'}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {([3, 6, 12] as const).map((m) => (
                      <div key={m}>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                          {formatDurationLabel(m)} (₹)
                        </label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={pricingDraft[pKey][m]}
                          onChange={(e) =>
                            setPricingDraft((prev) => ({
                              ...prev,
                              [pKey]: { ...prev[pKey], [m]: Number(e.target.value) },
                            }))
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingPricing(false)} className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-bold">
                Cancel
              </button>
              <button type="submit" disabled={savingPricing} className="px-4 py-1.5 rounded-lg bg-blue-600 text-white font-bold disabled:opacity-50">
                {savingPricing ? 'Saving...' : 'Save Official Prices'}
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
              <span className="font-bold text-amber-950">Priority Listing:</span>{' '}
              <span className="text-amber-900 font-semibold">
                3M ₹{pricing.priority[3].toLocaleString('en-IN')} • 6M ₹{pricing.priority[6].toLocaleString('en-IN')} • 1Y ₹{pricing.priority[12].toLocaleString('en-IN')}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="font-bold text-slate-900">Basic Listing:</span>{' '}
              <span className="text-slate-700 font-semibold">
                3M ₹{pricing.basic[3].toLocaleString('en-IN')} • 6M ₹{pricing.basic[6].toLocaleString('en-IN')} • 1Y ₹{pricing.basic[12].toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-bold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5">Receipt</th>
                <th className="px-4 py-3.5">Business</th>
                <th className="px-4 py-3.5">Plan</th>
                <th className="px-4 py-3.5">Amount</th>
                <th className="px-4 py-3.5">Method &amp; Ref</th>
                <th className="px-4 py-3.5">Validity</th>
                <th className="px-4 py-3.5 text-center">Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-400">Loading payments...</td></tr>
              ) : payments.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-400">No payments recorded yet.</td></tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                      {p.receiptNumber || generateReceiptNumber(p.id, p.paymentDate)}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">{p.businessName}</td>
                    <td className="px-4 py-3 text-blue-700 font-semibold">{p.packageName}</td>
                    <td className="px-4 py-3 font-black text-slate-900">₹{p.amount.toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3">
                      <span className="uppercase font-semibold text-slate-700">{p.paymentMethod}</span>
                      <p className="font-mono text-[11px] text-slate-500">{p.referenceNumber}</p>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-600">
                      {p.periodEnd === 'Lifetime' ? 'Lifetime' : `${p.periodStart} → ${p.periodEnd}`}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          p.status === 'verified'
                            ? 'bg-emerald-100 text-emerald-800'
                            : p.status === 'rejected'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {p.status === 'verified' ? <CheckCircle2 className="w-3 h-3" /> : p.status === 'rejected' ? <XCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                        <span>{p.status}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      {p.status === 'pending' && (
                        <>
                          <button onClick={() => handleVerifyPending(p)} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[11px] hover:bg-emerald-700">
                            Verify &amp; Activate
                          </button>
                          <button onClick={() => handleRejectPending(p)} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[11px]">
                            Reject
                          </button>
                        </>
                      )}
                      <button onClick={() => setReceiptPayment(p)} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-bold text-[11px] inline-flex items-center space-x-1">
                        <Receipt className="w-3 h-3" />
                        <span>Receipt</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 admin-modal">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-black text-slate-900">Record Verified Payment</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleRecordPayment} className="space-y-4 text-xs admin-form">
              <div>
                <label className="block font-bold mb-1">Business *</label>
                <select required value={businessId} onChange={(e) => setBusinessId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                  <option value="">Select business...</option>
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>{b.name} ({b.locality})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Plan *</label>
                  <select value={planId} onChange={(e) => setPlanId(e.target.value as ActivePlanId)} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                    {ACTIVE_PLAN_LIST.map((pl) => (
                      <option key={pl.id} value={pl.id}>
                        {pl.name} ({pl.photoLimit} photos)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Duration *</label>
                  <select value={durationMonths} onChange={(e) => setDurationMonths(Number(e.target.value) as SubscriptionDurationMonths)} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                    {SUBSCRIPTION_DURATIONS.map((opt) => (
                      <option key={opt.months} value={opt.months}>
                        {opt.label} — ₹{pricing[planId][opt.months].toLocaleString('en-IN')}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex justify-between items-center">
                <div>
                  <span className="text-slate-600 font-semibold block">Authoritative Amount</span>
                  <span className="text-[10px] text-slate-500">
                    Exact calendar-month expiry from activation date: {computePlanPeriod(planId, businesses.find((b) => b.id === businessId), new Date(), durationMonths).periodEnd}
                  </span>
                </div>
                <span className="text-lg font-black text-slate-900">₹{selectedPrice.toLocaleString('en-IN')}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Payment Method</label>
                  <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as any)} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                    <option value="upi">UPI</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cash">Cash</option>
                    <option value="cheque">Cheque</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Transaction Ref / UTR *</label>
                  <input type="text" required value={referenceNumber} onChange={(e) => setReferenceNumber(e.target.value)} placeholder="UTR / Receipt Ref" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Notes (Optional)</label>
                <input type="text" value={receiptNotes} onChange={(e) => setReceiptNotes(e.target.value)} placeholder="Optional accounting note" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold">Verify &amp; Activate Plan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {receiptPayment && <PaymentReceiptModal payment={receiptPayment} onClose={() => setReceiptPayment(null)} />}
    </div>
  );
};
