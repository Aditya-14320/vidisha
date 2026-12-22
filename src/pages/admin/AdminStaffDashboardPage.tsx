import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Building2,
  Clock,
  CheckCircle2,
  XCircle,
  Edit2,
  Phone,
  MapPin,
  Tag,
  Image as ImageIcon,
  Save,
  AlertCircle,
  X,
  ClipboardList,
  RefreshCw
} from 'lucide-react';
import {
  ACTIVE_PLAN_LIST,
  Business,
  Category,
  CorePlanId,
  OFFICIAL_PLAN_PRICING,
  SUBSCRIPTION_DURATIONS,
  SubscriptionDurationMonths,
} from '../../types';
import { StorageService, DEFAULT_VIDISHA_LOCALITIES } from '../../services/storageService';
import { CategoryService } from '../../services/categoryService';
import { StaffService } from '../../services/staffService';
import { useAuth } from '../../context/AuthContext';
import { ImageUploadInput } from '../../components/common/ImageUploadInput';
import { formatDurationLabel } from '../../utils/subscriptionHelpers';

interface AdminStaffDashboardPageProps {
  mode: 'status' | 'add' | 'listings';
}

const StatusBadge: React.FC<{ status: Business['approvalStatus'] }> = ({ status }) => {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
        <CheckCircle2 className="w-3 h-3" />
        <span>Approved</span>
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-100 text-red-800 border border-red-200">
        <XCircle className="w-3 h-3" />
        <span>Rejected</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
      <Clock className="w-3 h-3" />
      <span>Pending</span>
    </span>
  );
};

export const AdminStaffDashboardPage: React.FC<AdminStaffDashboardPageProps> = ({ mode }) => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const [myListings, setMyListings] = useState<Business[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [localities, setLocalities] = useState<string[]>(DEFAULT_VIDISHA_LOCALITIES);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Add / Edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Partial<Business>>({
    name: '',
    categoryId: '',
    categoryName: '',
    categorySlug: '',
    description: '',
    phone: '',
    whatsapp: '',
    email: '',
    address: '',
    locality: 'Station Road',
    mapUrl: '',
    openingHours: '09:00 AM - 08:30 PM',
    weeklyOff: 'None',
    websiteUrl: '',
    coverImageUrl: '',
    logoUrl: '',
  });
  const [servicesInput, setServicesInput] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState<CorePlanId>('basic');
  const [selectedDuration, setSelectedDuration] = useState<SubscriptionDurationMonths>(3);
  const [pricing, setPricing] = useState<Record<CorePlanId, Record<SubscriptionDurationMonths, number>>>({
    basic: { ...OFFICIAL_PLAN_PRICING.basic },
    priority: { ...OFFICIAL_PLAN_PRICING.priority },
  });
  const [photo1, setPhoto1] = useState('');
  const [photo2, setPhoto2] = useState('');
  const [photo3, setPhoto3] = useState('');
  const [photo4, setPhoto4] = useState('');
  const [photo5, setPhoto5] = useState('');
  const [photo6, setPhoto6] = useState('');

  const resetForm = useCallback((cats: Category[]) => {
    const firstCat = cats[0] || { id: 'cat-restaurants', name: 'Restaurants and Cafes', slug: 'restaurants-and-cafes' };
    setEditingId(null);
    setForm({
      name: '',
      categoryId: firstCat.id,
      categoryName: firstCat.name,
      categorySlug: firstCat.slug,
      description: '',
      phone: '',
      whatsapp: '',
      email: '',
      address: '',
      locality: 'Station Road',
      mapUrl: '',
      openingHours: '09:00 AM - 08:30 PM',
      weeklyOff: 'None',
      websiteUrl: '',
      coverImageUrl: '',
      logoUrl: '',
    });
    setServicesInput('');
    setSelectedPlanId('basic');
    setSelectedDuration(3);
    setPhoto1('');
    setPhoto2('');
    setPhoto3('');
    setPhoto4('');
    setPhoto5('');
    setPhoto6('');
  }, []);

  const loadData = useCallback(async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const [listings, cats, locs, livePricing] = await Promise.all([
        StaffService.getMyListings(currentUser),
        CategoryService.getAllForAdmin(),
        StorageService.getLocalities(),
        StorageService.getPlanPricing().catch(() => null),
      ]);
      setMyListings(listings);
      setCategories(cats);
      setLocalities(locs);
      if (livePricing) setPricing(livePricing);
      if (!form.categoryId && cats.length > 0) {
        setForm((prev) => ({
          ...prev,
          categoryId: cats[0].id,
          categoryName: cats[0].name,
          categorySlug: cats[0].slug,
        }));
      }
    } catch (err: any) {
      setMessage({ text: err?.message || 'Failed to load your listings.', type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (mode === 'add' && categories.length > 0 && !showEditModal) {
      resetForm(categories);
    }
  }, [mode, categories, resetForm, showEditModal]);

  const handleOpenEdit = (biz: Business) => {
    setEditingId(biz.id);
    setForm({
      name: biz.name,
      categoryId: biz.categoryId,
      categoryName: biz.categoryName,
      categorySlug: biz.categorySlug,
      description: biz.description,
      phone: biz.phone,
      whatsapp: biz.whatsapp,
      email: biz.email || '',
      address: biz.address,
      locality: biz.locality,
      mapUrl: biz.mapUrl || '',
      openingHours: typeof biz.openingHours === 'string' ? biz.openingHours : '09:00 AM - 08:30 PM',
      weeklyOff: biz.weeklyOff || 'None',
      websiteUrl: biz.websiteUrl || '',
      coverImageUrl: biz.coverImageUrl || '',
      logoUrl: biz.logoUrl || '',
    });
    setServicesInput((biz.services || []).join(', '));
    setPhoto1(biz.gallery?.[0] || '');
    setPhoto2(biz.gallery?.[1] || '');
    setPhoto3(biz.gallery?.[2] || '');
    setPhoto4(biz.gallery?.[3] || '');
    setPhoto5(biz.gallery?.[4] || '');
    setPhoto6(biz.gallery?.[5] || '');
    setShowEditModal(true);
    setMessage(null);
  };

  const handleSubmitBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setSaving(true);
    setMessage(null);

    try {
      const cat = categories.find((c) => c.id === form.categoryId);
      const services = servicesInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const gallery = [photo1, photo2, photo3, photo4, photo5, photo6]
        .map((p) => p.trim())
        .filter(Boolean);

      const saved = await StaffService.submitBusinessForStaff(
        currentUser,
        {
          ...form,
          ...(!editingId
            ? {
                planId: selectedPlanId,
                packageId: selectedPlanId,
                subscriptionDuration: selectedDuration,
              }
            : {}),
          categoryName: cat?.name || form.categoryName || '',
          categorySlug: cat?.slug || form.categorySlug || '',
          services,
          gallery,
          coverImageUrl: form.coverImageUrl || gallery[0] || '',
        },
        editingId || undefined
      );

      if (editingId) {
        setMessage({
          text: `Updated "${saved.name}". Approval status remains "${saved.approvalStatus.toUpperCase()}" (only Main Admin can change status).`,
          type: 'success',
        });
        setShowEditModal(false);
        setEditingId(null);
      } else {
        setMessage({
          text: `Submitted "${saved.name}" with status PENDING. It will appear publicly only after Main Admin approval.`,
          type: 'success',
        });
        resetForm(categories);
      }

      await loadData();
      if (mode === 'add' && !editingId) {
        navigate('/admin/my-listings');
      }
    } catch (err: any) {
      setMessage({ text: err?.message || 'Failed to save business listing.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const pendingCount = myListings.filter((b) => b.approvalStatus === 'pending').length;
  const approvedCount = myListings.filter((b) => b.approvalStatus === 'approved').length;
  const rejectedCount = myListings.filter((b) => b.approvalStatus === 'rejected').length;

  const filteredListings = myListings.filter((b) =>
    statusFilter === 'all' ? true : b.approvalStatus === statusFilter
  );

  const renderBusinessForm = (isModal = false) => (
    <form onSubmit={handleSubmitBusiness} className="space-y-5 text-xs">
      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-start space-x-2">
        <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold">Owner Approval Required</p>
          <p className="mt-0.5">
            {editingId
              ? 'You can update business details and photos below. Approval status, publishing, and pricing are strictly controlled by the Main Admin.'
              : 'Every new listing you submit is automatically saved as PENDING and hidden from the public website until the Main Admin approves it.'}
          </p>
        </div>
      </div>

      {/* 1. General Details */}
      <div className="space-y-3">
        <h4 className="font-bold text-blue-900 uppercase tracking-wider text-[11px] flex items-center space-x-1.5">
          <Building2 className="w-3.5 h-3.5 text-blue-600" />
          <span>1. Business Details</span>
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">Business Name *</label>
            <input
              type="text"
              required
              value={form.name || ''}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Shree Ram Sweet House"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus-ring bg-white"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Category *</label>
            <select
              required
              value={form.categoryId || ''}
              onChange={(e) => {
                const sel = categories.find((c) => c.id === e.target.value);
                setForm({
                  ...form,
                  categoryId: e.target.value,
                  categoryName: sel?.name || '',
                  categorySlug: sel?.slug || '',
                });
              }}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus-ring bg-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Locality *</label>
            <select
              required
              value={form.locality || 'Station Road'}
              onChange={(e) => setForm({ ...form, locality: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus-ring bg-white"
            >
              {localities.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">Full Address *</label>
            <input
              type="text"
              required
              value={form.address || ''}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Shop No., Market, Landmark, Vidisha"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus-ring bg-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">Google Maps Link (Optional)</label>
            <input
              type="url"
              value={form.mapUrl || ''}
              onChange={(e) => setForm({ ...form, mapUrl: e.target.value })}
              placeholder="https://maps.app.goo.gl/..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus-ring bg-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">Description *</label>
            <textarea
              rows={3}
              required
              value={form.description || ''}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe the business, specialties, and services..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus-ring bg-white"
            />
          </div>
        </div>
      </div>

      {/* 2. Contact Information */}
      <div className="space-y-3 pt-3 border-t border-slate-100">
        <h4 className="font-bold text-blue-900 uppercase tracking-wider text-[11px] flex items-center space-x-1.5">
          <Phone className="w-3.5 h-3.5 text-blue-600" />
          <span>2. Contact Information</span>
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Phone Number *</label>
            <input
              type="text"
              required
              value={form.phone || ''}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+91 98XXXXXXXX"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus-ring bg-white"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">WhatsApp Number</label>
            <input
              type="text"
              value={form.whatsapp || ''}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              placeholder="9198XXXXXXXX"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus-ring bg-white"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Email (Optional)</label>
            <input
              type="email"
              value={form.email || ''}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="business@example.com"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus-ring bg-white"
            />
          </div>
        </div>
      </div>

      {/* 3. Opening Hours & Services */}
      <div className="space-y-3 pt-3 border-t border-slate-100">
        <h4 className="font-bold text-blue-900 uppercase tracking-wider text-[11px] flex items-center space-x-1.5">
          <Tag className="w-3.5 h-3.5 text-blue-600" />
          <span>3. Opening Hours &amp; Services</span>
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Opening Hours</label>
            <input
              type="text"
              value={typeof form.openingHours === 'string' ? form.openingHours : '09:00 AM - 08:30 PM'}
              onChange={(e) => setForm({ ...form, openingHours: e.target.value })}
              placeholder="09:00 AM - 09:00 PM"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus-ring bg-white"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Weekly Off</label>
            <input
              type="text"
              value={form.weeklyOff || 'None'}
              onChange={(e) => setForm({ ...form, weeklyOff: e.target.value })}
              placeholder="Sunday or None"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus-ring bg-white"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">Services (Comma separated)</label>
            <input
              type="text"
              value={servicesInput}
              onChange={(e) => setServicesInput(e.target.value)}
              placeholder="e.g. Home Delivery, AC Dining, Takeaway"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus-ring bg-white"
            />
          </div>
        </div>
      </div>

      {/* 4. Requested Listing Package (Read-only prices; activation strictly Main Admin) */}
      {!editingId && (
        <div className="space-y-3 pt-3 border-t border-slate-100">
          <h4 className="font-bold text-blue-900 uppercase tracking-wider text-[11px] flex items-center space-x-1.5">
            <Tag className="w-3.5 h-3.5 text-blue-600" />
            <span>4. Requested Package &amp; Duration (Submitted as Pending)</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ACTIVE_PLAN_LIST.map((pl) => {
              const active = selectedPlanId === pl.id;
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => setSelectedPlanId(pl.id)}
                  className={`p-3 rounded-xl border-2 text-left transition-all ${
                    active
                      ? pl.id === 'priority'
                        ? 'border-amber-500 bg-amber-50'
                        : 'border-blue-600 bg-blue-50'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="font-bold text-slate-900 text-xs">{pl.name}</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Up to {pl.photoLimit} photos • {pl.id === 'priority' ? 'Priority Paid Placement' : 'Standard Verified'}
                  </div>
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {SUBSCRIPTION_DURATIONS.map((opt) => {
              const active = selectedDuration === opt.months;
              return (
                <button
                  key={opt.months}
                  type="button"
                  onClick={() => setSelectedDuration(opt.months)}
                  className={`p-2.5 rounded-xl border text-center transition-all ${
                    active
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="text-[11px] font-bold">{opt.label}</div>
                  <div className="text-xs font-extrabold mt-0.5">
                    ₹{pricing[selectedPlanId][opt.months].toLocaleString('en-IN')}
                  </div>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500">
            Selected: <strong>{selectedPlanId === 'priority' ? 'Priority Listing' : 'Basic Listing'}</strong> •{' '}
            <strong>{formatDurationLabel(selectedDuration)}</strong> (Official Price:{' '}
            <strong>₹{pricing[selectedPlanId][selectedDuration].toLocaleString('en-IN')}</strong>). Payment verification, activation, and expiry are controlled exclusively by Main Admin.
          </p>
        </div>
      )}

      {/* 5. Business Photos */}
      <div className="space-y-3 pt-3 border-t border-slate-100">
        <h4 className="font-bold text-blue-900 uppercase tracking-wider text-[11px] flex items-center space-x-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
          <span>{editingId ? '4' : '5'}. Business Photos</span>
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <ImageUploadInput
            label="Cover Photo"
            value={form.coverImageUrl || ''}
            onChange={(url) => setForm({ ...form, coverImageUrl: url })}
            folder="vidisha-businesses/covers"
            recommendedSize="1200x800 px"
          />
          <ImageUploadInput
            label="Business Logo (Optional)"
            value={form.logoUrl || ''}
            onChange={(url) => setForm({ ...form, logoUrl: url })}
            folder="vidisha-businesses/logos"
            recommendedSize="400x400 px"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-1">
          <ImageUploadInput label="Photo 1" value={photo1} onChange={setPhoto1} folder="vidisha-businesses/gallery" />
          <ImageUploadInput label="Photo 2" value={photo2} onChange={setPhoto2} folder="vidisha-businesses/gallery" />
          <ImageUploadInput label="Photo 3" value={photo3} onChange={setPhoto3} folder="vidisha-businesses/gallery" />
          <ImageUploadInput label="Photo 4" value={photo4} onChange={setPhoto4} folder="vidisha-businesses/gallery" />
          <ImageUploadInput label="Photo 5" value={photo5} onChange={setPhoto5} folder="vidisha-businesses/gallery" />
          <ImageUploadInput label="Photo 6" value={photo6} onChange={setPhoto6} folder="vidisha-businesses/gallery" />
        </div>
      </div>

      <div className="flex justify-end space-x-2.5 pt-4 border-t border-slate-100">
        {isModal && (
          <button
            type="button"
            onClick={() => {
              setShowEditModal(false);
              setEditingId(null);
            }}
            className="px-4 py-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-100"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold shadow-md flex items-center space-x-1.5"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Submitting...' : editingId ? 'Save Changes' : 'Submit for Approval'}</span>
        </button>
      </div>
    </form>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            {mode === 'add'
              ? 'Add New Business'
              : mode === 'listings'
              ? `My Listings (${myListings.length})`
              : 'Submission Status'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Signed in as <span className="font-bold text-slate-700">{currentUser?.name || currentUser?.email}</span> • Staff Admin (Business Entry Operator)
          </p>
        </div>

        <div className="flex items-center space-x-2">
          {mode !== 'add' && (
            <button
              onClick={() => navigate('/admin/staff-add')}
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm flex items-center space-x-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add Business</span>
            </button>
          )}
          <button
            onClick={loadData}
            className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center space-x-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}
        >
          <div className="flex items-center space-x-2">
            {message.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
          <button onClick={() => setMessage(null)} className="text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ADD BUSINESS MODE */}
      {mode === 'add' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-8 shadow-sm max-w-4xl">
          {renderBusinessForm(false)}
        </div>
      )}

      {/* STATUS & MY LISTINGS MODES */}
      {(mode === 'status' || mode === 'listings') && (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white border border-slate-200">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                <span className="font-semibold">Total Added</span>
                <ClipboardList className="w-4 h-4 text-blue-600" />
              </div>
              <p className="text-2xl font-black text-slate-900">{myListings.length}</p>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
              <div className="flex items-center justify-between text-xs text-amber-800 mb-2">
                <span className="font-semibold">Pending Review</span>
                <Clock className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-2xl font-black text-amber-900">{pendingCount}</p>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
              <div className="flex items-center justify-between text-xs text-emerald-800 mb-2">
                <span className="font-semibold">Approved</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-black text-emerald-900">{approvedCount}</p>
            </div>
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200">
              <div className="flex items-center justify-between text-xs text-red-800 mb-2">
                <span className="font-semibold">Rejected</span>
                <XCircle className="w-4 h-4 text-red-600" />
              </div>
              <p className="text-2xl font-black text-red-900">{rejectedCount}</p>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-1.5 rounded-xl capitalize transition-all ${
                  statusFilter === st
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {/* Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3.5">Business</th>
                    <th className="px-4 py-3.5">Category &amp; Locality</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Submitted / Updated</th>
                    <th className="px-4 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        Loading your submissions...
                      </td>
                    </tr>
                  ) : filteredListings.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                        No listings found. Click &ldquo;Add Business&rdquo; to submit your first listing.
                      </td>
                    </tr>
                  ) : (
                    filteredListings.map((biz) => (
                      <tr key={biz.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{biz.name}</div>
                          <div className="text-[11px] text-slate-500">{biz.phone}</div>
                          {biz.approvalStatus === 'rejected' && biz.rejectionReason && (
                            <div className="mt-1 text-[11px] text-red-700 bg-red-50 border border-red-100 px-2 py-1 rounded-lg">
                              Reason: {biz.rejectionReason}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-700">{biz.categoryName}</div>
                          <div className="text-[11px] text-slate-400 flex items-center space-x-1">
                            <MapPin className="w-3 h-3" />
                            <span>{biz.locality}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={biz.approvalStatus} />
                        </td>
                        <td className="px-4 py-3 text-[11px] text-slate-500 whitespace-nowrap">
                          <div>Added: {new Date(biz.createdAt).toLocaleDateString()}</div>
                          {biz.updatedAt && (
                            <div className="text-slate-400">
                              Updated: {new Date(biz.updatedAt).toLocaleDateString()}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => handleOpenEdit(biz)}
                            className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 font-bold text-xs transition-colors"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Edit Modal */}
      {showEditModal && editingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl relative border border-slate-200 max-h-[92vh] overflow-y-auto">
            <button
              onClick={() => {
                setShowEditModal(false);
                setEditingId(null);
              }}
              className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="mb-4 pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">Edit Listing: {form.name}</h3>
            </div>
            {renderBusinessForm(true)}
          </div>
        </div>
      )}
    </div>
  );
};
