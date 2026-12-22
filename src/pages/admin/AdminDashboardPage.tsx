import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  FileCheck,
  CreditCard,
  AlertTriangle,
  ArrowRight,
  Clock,
  Sparkles,
  History as HistoryIcon,
  ShieldCheck,
  Star,
  Eye,
  Phone,
  MessageSquare,
  MapPin,
  TrendingUp,
  Users,
  CheckCircle2,
  XCircle
} from 'lucide-react';
import { StorageService } from '../../services/storageService';
import { PaymentService } from '../../services/paymentService';
import { BannerService } from '../../services/bannerService';
import { StaffService } from '../../services/staffService';
import { useAuth } from '../../context/AuthContext';
import { BRAND_NAME, Business, ListingApplication } from '../../types';
import { getEffectiveEntitlement } from '../../utils/subscriptionHelpers';

export const AdminDashboardPage: React.FC = () => {
  const { currentUser } = useAuth();
  const [stats, setStats] = useState({
    totalBusinesses: 0,
    activeStandard: 0,
    activePremium: 0,
    monthlyRegistrations: 0,
    monthlyRevenue: 0,
    totalRevenue: 0,
    pendingPayments: 0,
    activeBanners: 0,
    totalViews: 0,
    callClicks: 0,
    whatsappClicks: 0,
    mapsClicks: 0,
  });
  const [pendingApps, setPendingApps] = useState<ListingApplication[]>([]);
  const [staffSubmissions, setStaffSubmissions] = useState<Business[]>([]);
  const [expiringListings, setExpiringListings] = useState<Business[]>([]);
  const [expiredListings, setExpiredListings] = useState<Business[]>([]);
  const [activityMessage, setActivityMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadStats = async () => {
    try {
      setLoading(true);
      const now = new Date();
      const currentMonthPrefix = now.toISOString().slice(0, 7); // YYYY-MM

      const [businesses, apps, payments, expiring, expired, banners] = await Promise.all([
        StorageService.getBusinesses(),
        StorageService.getApplications(),
        StorageService.getPayments(),
        PaymentService.getExpiringBusinesses(7, now),
        PaymentService.getExpiredBusinesses(now),
        BannerService.getBanners().catch(() => []),
      ]);

      let activeStandard = 0;
      let activePremium = 0;
      let monthlyRegistrations = 0;
      let totalViews = 0;
      let callClicks = 0;
      let whatsappClicks = 0;
      let mapsClicks = 0;

      for (const b of businesses) {
        const ent = getEffectiveEntitlement(b, now);
        if (ent.effectiveTier === 'premium') activePremium++;
        else if (ent.effectiveTier === 'standard') activeStandard++;
        if ((b.createdAt || '').startsWith(currentMonthPrefix)) monthlyRegistrations++;
        totalViews += b.viewCount || 0;
        callClicks += b.callClicks || 0;
        whatsappClicks += b.whatsappClicks || 0;
        mapsClicks += b.mapsClicks || 0;
      }

      const staffAdded = businesses
        .filter((b) => b.createdByRole === 'staff')
        .sort(
          (a, b) =>
            new Date(b.updatedAt || b.createdAt).getTime() -
            new Date(a.updatedAt || a.createdAt).getTime()
        );

      const verifiedPayments = payments.filter((p) => p.status === 'verified');
      const totalRevenue = verifiedPayments.reduce((s, p) => s + (p.amount || 0), 0);
      const monthlyRevenue = verifiedPayments
        .filter((p) => (p.paymentDate || p.createdAt || '').startsWith(currentMonthPrefix))
        .reduce((s, p) => s + (p.amount || 0), 0);

      setStats({
        totalBusinesses: businesses.length,
        activeStandard,
        activePremium,
        monthlyRegistrations,
        monthlyRevenue,
        totalRevenue,
        pendingPayments: payments.filter((p) => p.status === 'pending').length,
        activeBanners: banners.filter((b) => b.status === 'active').length,
        totalViews,
        callClicks,
        whatsappClicks,
        mapsClicks,
      });
      setPendingApps(apps.filter((a) => a.status === 'pending'));
      setStaffSubmissions(staffAdded);
      setExpiringListings(expiring);
      setExpiredListings(expired);
    } catch (err) {
      console.error('Failed to load admin stats', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const handleQuickReview = async (biz: Business, action: 'approve' | 'reject') => {
    if (!currentUser) return;
    if (action === 'approve') {
      const ok = window.confirm(
        `Approve "${biz.name}"?\n\nThis approves the listing details. Payment verification and subscription activation are performed separately in Payments & Receipts.`
      );
      if (!ok) return;
      await StaffService.reviewSubmission(currentUser, {
        businessId: biz.id,
        action: 'approve',
      });
      setActivityMessage(`Approved "${biz.name}". Verify payment in Payments & Receipts to activate its subscription.`);
      await loadStats();
    } else {
      const reason = window.prompt(`Reason for rejecting "${biz.name}":`, 'Incomplete or unverified details');
      if (reason === null) return;
      await StaffService.reviewSubmission(currentUser, {
        businessId: biz.id,
        action: 'reject',
        reason,
      });
      setActivityMessage(`Rejected "${biz.name}".`);
      await loadStats();
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 bg-slate-200 rounded animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 bg-white rounded-2xl border border-slate-200 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const statCards = [
    { label: 'Total Businesses', value: stats.totalBusinesses, sub: 'All records retained', icon: Building2, color: 'text-navy-900 bg-slate-100', link: '/admin/businesses' },
    { label: 'Active Priority', value: stats.activePremium, sub: '3M / 6M / 1Y Paid Placement', icon: Star, color: 'text-amber-700 bg-amber-50', link: '/admin/businesses' },
    { label: 'Active Basic', value: stats.activeStandard, sub: '3M / 6M / 1Y & Legacy', icon: ShieldCheck, color: 'text-emerald-700 bg-emerald-50', link: '/admin/businesses' },
    { label: 'Monthly Registrations', value: stats.monthlyRegistrations, sub: 'New this month', icon: TrendingUp, color: 'text-blue-700 bg-blue-50', link: '/admin/applications' },
    { label: 'Monthly Revenue', value: `₹${stats.monthlyRevenue.toLocaleString('en-IN')}`, sub: `Total: ₹${stats.totalRevenue.toLocaleString('en-IN')}`, icon: CreditCard, color: 'text-emerald-700 bg-emerald-100', link: '/admin/payments' },
    { label: 'Pending Payments', value: stats.pendingPayments, sub: 'Need manual verification', icon: FileCheck, color: 'text-amber-700 bg-amber-50', link: '/admin/payments', highlight: stats.pendingPayments > 0 },
    { label: 'Expiring ≤ 7 Days', value: expiringListings.length, sub: 'Reminder window active', icon: Clock, color: 'text-rose-700 bg-rose-50', link: '/admin/payments', highlight: expiringListings.length > 0 },
    { label: 'Expired Subscriptions', value: expiredListings.length, sub: 'Ready for renewal', icon: AlertTriangle, color: 'text-slate-700 bg-slate-100', link: '/admin/businesses' },
  ];

  const engagementCards = [
    { label: 'Business Profile Views', value: stats.totalViews, icon: Eye },
    { label: 'Call Clicks', value: stats.callClicks, icon: Phone },
    { label: 'WhatsApp Clicks', value: stats.whatsappClicks, icon: MessageSquare },
    { label: 'Google Maps Clicks', value: stats.mapsClicks, icon: MapPin },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            {BRAND_NAME} — Admin Overview
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live status of businesses, Basic &amp; Priority subscriptions, payments, reminders, staff submissions, and local engagement.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/admin/payments" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold text-xs hover:bg-blue-700 shadow-sm inline-flex items-center space-x-1.5">
            <CreditCard className="w-3.5 h-3.5" />
            <span>Payments &amp; Receipts</span>
          </Link>
          <Link to="/admin/applications" className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50">
            Applications ({pendingApps.length})
          </Link>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((s) => {
          const Icon = s.icon;
          return (
            <Link
              key={s.label}
              to={s.link}
              className={`p-5 rounded-2xl bg-white border transition-all hover:shadow-md ${
                s.highlight ? 'border-amber-400 ring-2 ring-amber-400/20' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-500">{s.label}</span>
                <div className={`p-2 rounded-xl ${s.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-slate-900">{s.value}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">{s.sub}</p>
            </Link>
          );
        })}
      </div>

      {/* Engagement Analytics */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <h2 className="text-sm font-bold text-slate-900 mb-4">Customer Engagement Analytics</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {engagementCards.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.label} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                  <span>{c.label}</span>
                  <Icon className="w-4 h-4 text-blue-600" />
                </div>
                <p className="text-2xl font-black text-slate-900">{c.value.toLocaleString('en-IN')}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Staff Submissions & Activity Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <Users className="w-4 h-4 text-blue-600" />
              <span>Staff Submissions &amp; Activity</span>
              {staffSubmissions.filter((b) => b.approvalStatus === 'pending').length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                  {staffSubmissions.filter((b) => b.approvalStatus === 'pending').length} Pending Approval
                </span>
              )}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Tracks every business entered by Staff Admins with creator name, timestamps, and approval status.
            </p>
          </div>
          <div className="flex items-center space-x-3 text-xs font-bold">
            <Link to="/admin/staff" className="text-blue-600 hover:underline">
              Manage Staff
            </Link>
            <Link to="/admin/businesses" className="text-slate-600 hover:underline inline-flex items-center space-x-1">
              <span>All Listings</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {activityMessage && (
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
            {activityMessage}
          </div>
        )}

        {staffSubmissions.length === 0 ? (
          <div className="text-xs text-slate-400 py-4 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
            No Staff Admin submissions yet. Create a staff account in Staff Admins to delegate business entries.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2 pr-3">Business</th>
                  <th className="py-2 pr-3">Added By</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Created / Updated</th>
                  <th className="py-2 text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staffSubmissions.slice(0, 10).map((biz) => (
                  <tr key={biz.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 pr-3">
                      <div className="font-bold text-slate-900">{biz.name}</div>
                      <div className="text-[11px] text-slate-500">{biz.categoryName} • {biz.locality}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-slate-800">{biz.createdByName || 'Staff'}</div>
                      <div className="text-[10px] text-slate-400 font-mono truncate max-w-[120px]">{biz.createdByUid}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          biz.approvalStatus === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : biz.approvalStatus === 'rejected'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {biz.approvalStatus}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-[11px] text-slate-500 whitespace-nowrap">
                      <div>In: {new Date(biz.createdAt).toLocaleString()}</div>
                      {biz.updatedAt && (
                        <div className="text-slate-400">Upd: {new Date(biz.updatedAt).toLocaleString()}</div>
                      )}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      {biz.approvalStatus === 'pending' ? (
                        <div className="inline-flex items-center space-x-1.5">
                          <button
                            onClick={() => handleQuickReview(biz, 'approve')}
                            className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Approve</span>
                          </button>
                          <button
                            onClick={() => handleQuickReview(biz, 'reject')}
                            className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold text-[11px]"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>Reject</span>
                          </button>
                        </div>
                      ) : (
                        <Link to="/admin/businesses" className="text-blue-600 font-bold hover:underline">
                          Manage
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pending Applications Alert */}
      {pendingApps.length > 0 && (
        <div className="bg-amber-50 rounded-2xl p-5 border border-amber-200">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-amber-950 flex items-center space-x-2">
              <FileCheck className="w-4 h-4 text-amber-600" />
              <span>{pendingApps.length} Pending Registration(s)</span>
            </h3>
            <Link to="/admin/applications" className="text-xs font-bold text-amber-900 hover:underline inline-flex items-center space-x-1">
              <span>Review All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="space-y-2">
            {pendingApps.slice(0, 3).map((app) => (
              <div key={app.id} className="bg-white p-3 rounded-xl border border-amber-200 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-slate-900">{app.businessName}</span>
                  <span className="text-slate-500 ml-2">{app.locality}</span>
                </div>
                <Link to="/admin/applications" className="px-3 py-1 bg-blue-600 text-white rounded-lg font-bold">
                  Review
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Expiring Soon Alert (7-day & 2-day reminder window) */}
      {expiringListings.length > 0 && (
        <div className="bg-rose-50 rounded-2xl p-5 border border-rose-200">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-rose-950 flex items-center space-x-2">
              <Clock className="w-4 h-4 text-rose-600" />
              <span>Premium Expiring Within 7 Days ({expiringListings.length})</span>
            </h3>
            <Link to="/admin/payments" className="text-xs font-bold text-rose-900 hover:underline inline-flex items-center space-x-1">
              <span>Manage Renewals</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {expiringListings.map((biz) => {
              const ent = getEffectiveEntitlement(biz);
              return (
                <div key={biz.id} className="bg-white p-3 rounded-xl border border-rose-200 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-900">{biz.name}</p>
                    <p className="text-[11px] text-slate-500">
                      Expires {ent.premiumExpiryDateStr} ({ent.daysRemaining}d left) • {ent.hasStandardLifetime ? 'Will downgrade to Standard' : 'Will become Inactive'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick Navigation */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Link to="/admin/banners" className="bg-white rounded-2xl p-5 border border-slate-200 hover:border-blue-400 transition-all">
          <Sparkles className="w-5 h-5 text-amber-600 mb-2" />
          <h3 className="font-bold text-sm text-slate-900">Advertising &amp; Banners</h3>
          <p className="text-xs text-slate-500 mt-1">{stats.activeBanners} active banner(s) across homepage &amp; categories.</p>
        </Link>
        <Link to="/admin/businesses" className="bg-white rounded-2xl p-5 border border-slate-200 hover:border-blue-400 transition-all">
          <Building2 className="w-5 h-5 text-blue-600 mb-2" />
          <h3 className="font-bold text-sm text-slate-900">Plans &amp; Business Directory</h3>
          <p className="text-xs text-slate-500 mt-1">Manage approvals, Basic &amp; Priority plans, and calendar-month expiry dates.</p>
        </Link>
        <Link to="/admin/audit" className="bg-white rounded-2xl p-5 border border-slate-200 hover:border-blue-400 transition-all">
          <HistoryIcon className="w-5 h-5 text-slate-700 mb-2" />
          <h3 className="font-bold text-sm text-slate-900">Audit Trail</h3>
          <p className="text-xs text-slate-500 mt-1">Track every approval, payment verification, rejection, and plan change.</p>
        </Link>
      </div>
    </div>
  );
};
