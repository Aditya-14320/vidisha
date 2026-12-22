import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  UserPlus,
  Shield,
  ShieldCheck,
  Power,
  Trash2,
  CheckCircle2,
  AlertCircle,
  X,
  RefreshCw,
  KeyRound,
  Mail,
  User,
  Lock
} from 'lucide-react';
import { AdminUserRecord, Business } from '../../types';
import { StaffService } from '../../services/staffService';
import { StorageService } from '../../services/storageService';
import { useAuth, isMainAdminRole } from '../../context/AuthContext';

export const AdminStaffPage: React.FC = () => {
  const { currentUser } = useAuth();
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [syncingClaims, setSyncingClaims] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Create form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const loadData = useCallback(async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const [users, bizList] = await Promise.all([
        StaffService.listAdminUsers(currentUser),
        StorageService.getBusinesses(),
      ]);
      setAdminUsers(users);
      setBusinesses(bizList);
    } catch (err: any) {
      setMessage({ text: err?.message || 'Failed to load admin accounts.', type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setCreating(true);
    setMessage(null);
    try {
      const created = await StaffService.createStaffAdmin(currentUser, {
        name: name.trim(),
        email: email.trim(),
        password,
      });
      setMessage({
        text: `Staff Admin "${created.name}" (${created.email}) created successfully. They can now sign in at /admin.`,
        type: 'success',
      });
      setShowCreateModal(false);
      setName('');
      setEmail('');
      setPassword('');
      await loadData();
    } catch (err: any) {
      setMessage({ text: err?.message || 'Failed to create staff admin.', type: 'error' });
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async (user: AdminUserRecord) => {
    if (!currentUser) return;
    const nextActive = !user.isActive;
    const verb = nextActive ? 'activate' : 'deactivate';
    if (!window.confirm(`Are you sure you want to ${verb} "${user.name || user.email}"?`)) return;
    try {
      await StaffService.setStaffStatus(currentUser, user.uid, nextActive);
      setMessage({
        text: `"${user.name || user.email}" is now ${nextActive ? 'Active' : 'Deactivated'}.`,
        type: 'success',
      });
      await loadData();
    } catch (err: any) {
      setMessage({ text: err?.message || `Failed to ${verb} account.`, type: 'error' });
    }
  };

  const handleRemove = async (user: AdminUserRecord) => {
    if (!currentUser) return;
    if (
      !window.confirm(
        `Remove Staff Admin "${user.name || user.email}" permanently?\n\nTheir login will be deleted, while their submitted business listings will remain safe in the directory.`
      )
    ) {
      return;
    }
    try {
      await StaffService.removeStaffAdmin(currentUser, user.uid);
      setMessage({
        text: `Removed Staff Admin "${user.name || user.email}". Existing business listings were preserved.`,
        type: 'success',
      });
      await loadData();
    } catch (err: any) {
      setMessage({ text: err?.message || 'Failed to remove staff account.', type: 'error' });
    }
  };

  const handleSyncMyClaims = async () => {
    if (!currentUser) return;
    setSyncingClaims(true);
    setMessage(null);
    try {
      const res = await StaffService.syncAdminClaims(currentUser, currentUser.uid);
      setMessage({
        text: `Synced Firebase custom claims for your account (role: ${res.role}). Sign out and back in to refresh your ID token.`,
        type: 'success',
      });
    } catch (err: any) {
      setMessage({
        text: err?.message || 'Could not sync custom claims. Ensure Firebase Cloud Functions are deployed.',
        type: 'error',
      });
    } finally {
      setSyncingClaims(false);
    }
  };

  const getCountsForUser = (uid: string) => {
    const created = businesses.filter((b) => b.createdByUid === uid);
    return {
      total: created.length,
      pending: created.filter((b) => b.approvalStatus === 'pending').length,
      approved: created.filter((b) => b.approvalStatus === 'approved').length,
      rejected: created.filter((b) => b.approvalStatus === 'rejected').length,
    };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center space-x-2">
            <Users className="w-6 h-6 text-blue-600" />
            <span>Staff Admin Management</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Create, activate, deactivate, or remove Business Entry Operator (Staff Admin) accounts. Protected by Firebase Auth custom claims and Firestore Security Rules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleSyncMyClaims}
            disabled={syncingClaims}
            className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center space-x-1.5"
            title="Ensure your Main Admin account has explicit custom claims set in Firebase Auth"
          >
            <KeyRound className="w-3.5 h-3.5 text-amber-600" />
            <span>{syncingClaims ? 'Syncing...' : 'Sync Owner Claims'}</span>
          </button>
          <button
            onClick={loadData}
            className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center space-x-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md flex items-center space-x-1.5"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Staff Admin</span>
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

      {/* Accounts Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-bold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5">Account</th>
                <th className="px-4 py-3.5">Role</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Submissions</th>
                <th className="px-4 py-3.5">Created</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Loading admin accounts...
                  </td>
                </tr>
              ) : adminUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No admin records found yet. Click &ldquo;Add Staff Admin&rdquo; to create a worker login.
                  </td>
                </tr>
              ) : (
                adminUsers.map((user) => {
                  const isOwner = isMainAdminRole(user.role);
                  const active = isOwner ? user.isActive !== false : user.isActive === true;
                  const counts = getCountsForUser(user.uid);
                  return (
                    <tr key={user.uid} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{user.name || 'Unnamed User'}</div>
                        <div className="text-[11px] text-slate-500">{user.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        {isOwner ? (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200 uppercase">
                            <ShieldCheck className="w-3 h-3" />
                            <span>Main Admin</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800 border border-sky-200 uppercase">
                            <Shield className="w-3 h-3" />
                            <span>Staff Admin</span>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            active
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {active ? 'Active' : 'Deactivated'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[11px]">
                        <span className="font-bold text-slate-800">{counts.total} total</span>
                        {counts.pending > 0 && (
                          <span className="ml-1.5 text-amber-700 font-bold">({counts.pending} pending)</span>
                        )}
                        <div className="text-slate-400">
                          {counts.approved} approved • {counts.rejected} rejected
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[11px] text-slate-500 whitespace-nowrap">
                        {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {isOwner || user.uid === currentUser?.uid ? (
                          <span className="text-[11px] text-slate-400 font-semibold italic">
                            Protected Owner
                          </span>
                        ) : (
                          <div className="flex items-center justify-end space-x-1.5">
                            <button
                              onClick={() => handleToggleStatus(user)}
                              className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                                active
                                  ? 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
                                  : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
                              }`}
                            >
                              <Power className="w-3 h-3" />
                              <span>{active ? 'Deactivate' : 'Activate'}</span>
                            </button>
                            <button
                              onClick={() => handleRemove(user)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                              title="Remove staff account"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Staff Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl relative border border-slate-200">
            <button
              onClick={() => setShowCreateModal(false)}
              className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-slate-900 mb-1">Create Staff Admin Account</h3>
            <p className="text-xs text-slate-500 mb-5">
              This worker can add and edit only their own business listings. All submissions stay PENDING until you approve them.
            </p>

            <form onSubmit={handleCreateStaff} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Full Name *</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rahul Sharma"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 focus-ring"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Login Email *</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="staff@vidishacity.in"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 focus-ring"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Temporary Password * (min 8 chars)</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 focus-ring"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                <span className="font-bold text-slate-800">Permissions granted:</span> Add business, upload photos, view &amp; edit own listings only.
                <br />
                <span className="font-bold text-slate-800">Blocked:</span> Delete, approve/publish, other listings, payments, receipts, pricing, SEO, settings, admin management.
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold shadow-md"
                >
                  {creating ? 'Creating...' : 'Create Staff Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
