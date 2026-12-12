import React, { useState, useEffect } from 'react';
import {
  MapPin,
  Plus,
  Edit2,
  Trash2,
  Power,
  X,
  ExternalLink,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { LocalityConfig, Business } from '../../types';
import { StorageService } from '../../services/storageService';
import { isBusinessPublished, localityMatches, toSlug } from '../../utils/seoHelpers';

export const AdminLocalitiesPage: React.FC = () => {
  const [localities, setLocalities] = useState<LocalityConfig[]>([]);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingLoc, setEditingLoc] = useState<LocalityConfig | null>(null);
  const [landmarksInput, setLandmarksInput] = useState('');
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [locConfigs, bizList] = await Promise.all([
        StorageService.getLocalityConfigs(),
        StorageService.getBusinesses(),
      ]);
      setLocalities(locConfigs);
      setBusinesses(bizList);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getPublishedCount = (loc: LocalityConfig) =>
    businesses.filter(
      (b) =>
        isBusinessPublished(b) &&
        (localityMatches(b.locality, loc.name) || localityMatches(b.locality, loc.slug))
    ).length;

  const getTotalCount = (loc: LocalityConfig) =>
    businesses.filter(
      (b) => localityMatches(b.locality, loc.name) || localityMatches(b.locality, loc.slug)
    ).length;

  const handleOpenAdd = () => {
    setIsNew(true);
    setEditingLoc({
      id: '',
      name: '',
      slug: '',
      h1: '',
      seoTitle: '',
      seoDescription: '',
      description: '',
      seoIntro: '',
      landmarks: [],
      pincode: '464001',
      isActive: true,
      isCore: false,
    });
    setLandmarksInput('');
  };

  const handleOpenEdit = (loc: LocalityConfig) => {
    setIsNew(false);
    setEditingLoc({ ...loc });
    setLandmarksInput((loc.landmarks || []).join(', '));
  };

  const handleToggleActive = async (loc: LocalityConfig) => {
    await StorageService.saveLocalityConfig({
      ...loc,
      isActive: loc.isActive === false,
    });
    setMessage({
      text: `Locality "${loc.name}" ${loc.isActive === false ? 'activated' : 'deactivated'}.`,
      type: 'success',
    });
    loadData();
  };

  const handleDelete = async (loc: LocalityConfig) => {
    if (loc.isCore) {
      setMessage({ text: `"${loc.name}" is a core Vidisha locality and cannot be deleted.`, type: 'error' });
      return;
    }
    const linked = getTotalCount(loc);
    if (linked > 0) {
      setMessage({
        text: `Cannot delete "${loc.name}": ${linked} businesses are assigned to this locality.`,
        type: 'error',
      });
      return;
    }
    if (!window.confirm(`Delete locality "${loc.name}"?`)) return;
    await StorageService.deleteLocalityConfig(loc.slug);
    setMessage({ text: `Locality "${loc.name}" removed.`, type: 'success' });
    loadData();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLoc || !editingLoc.name.trim()) return;

    setSaving(true);
    try {
      const slug = editingLoc.slug?.trim() || toSlug(editingLoc.name);
      const landmarks = landmarksInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await StorageService.saveLocalityConfig({
        ...editingLoc,
        id: editingLoc.id || `loc-${slug}`,
        slug,
        landmarks,
      });

      setMessage({ text: `Locality "${editingLoc.name}" saved successfully.`, type: 'success' });
      setEditingLoc(null);
      setIsNew(false);
      await loadData();
    } catch (err: any) {
      setMessage({ text: err?.message || 'Failed to save locality.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center space-x-2">
            <MapPin className="w-6 h-6 text-blue-600" />
            <span>Localities & Area SEO ({localities.length})</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage Vidisha neighborhoods, SEO titles, meta descriptions, introductions, and landmarks.
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm flex items-center space-x-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Locality</span>
        </button>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-xl text-xs font-semibold flex items-center justify-between ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-red-50 text-red-800 border border-red-200'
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
          <button onClick={() => setMessage(null)} className="text-slate-500 hover:text-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-bold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5">Locality</th>
                <th className="px-4 py-3.5">URL Slug</th>
                <th className="px-4 py-3.5 text-center">Published Businesses</th>
                <th className="px-4 py-3.5 text-center">Indexability</th>
                <th className="px-4 py-3.5 text-center">Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Loading Vidisha localities...
                  </td>
                </tr>
              ) : (
                localities.map((loc) => {
                  const pubCount = getPublishedCount(loc);
                  return (
                    <tr key={loc.slug} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-slate-900">{loc.name}</span>
                          {loc.isCore && (
                            <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold">
                              Core SEO
                            </span>
                          )}
                          <a
                            href={`/locality/${loc.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-slate-400 hover:text-blue-600"
                            title="View public locality page"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate max-w-xs">
                          {loc.seoTitle || `Shops & Businesses in ${loc.name}, Vidisha`}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-500">/locality/{loc.slug}</td>
                      <td className="px-4 py-3 text-center font-bold text-slate-800">{pubCount}</td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            pubCount > 0 && loc.isActive !== false
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {pubCount > 0 && loc.isActive !== false ? 'Indexable' : 'NoIndex (Empty)'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          onClick={() => handleToggleActive(loc)}
                          className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            loc.isActive !== false
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <Power className="w-3 h-3" />
                          <span>{loc.isActive !== false ? 'Active' : 'Inactive'}</span>
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            onClick={() => handleOpenEdit(loc)}
                            className="p-1.5 text-slate-600 hover:text-blue-600 rounded-lg hover:bg-slate-100"
                            title="Edit locality & SEO"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          {!loc.isCore && (
                            <button
                              onClick={() => handleDelete(loc)}
                              className="p-1.5 text-slate-600 hover:text-red-600 rounded-lg hover:bg-slate-100"
                              title="Delete locality"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editingLoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl relative border border-slate-200 max-h-[90vh] overflow-y-auto admin-modal text-slate-900">
            <button
              onClick={() => setEditingLoc(null)}
              className="absolute top-4 right-4 p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-slate-900 mb-4">
              {isNew ? 'Add New Locality' : `Edit Locality: ${editingLoc.name}`}
            </h3>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Locality Name *</label>
                  <input
                    type="text"
                    required
                    value={editingLoc.name}
                    onChange={(e) => setEditingLoc({ ...editingLoc, name: e.target.value })}
                    placeholder="e.g. Shastri Nagar"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus-ring"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">PIN Code</label>
                  <input
                    type="text"
                    value={editingLoc.pincode || '464001'}
                    onChange={(e) => setEditingLoc({ ...editingLoc, pincode: e.target.value })}
                    placeholder="464001"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus-ring"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">URL Slug</label>
                <input
                  type="text"
                  value={editingLoc.slug}
                  onChange={(e) => setEditingLoc({ ...editingLoc, slug: e.target.value })}
                  placeholder={toSlug(editingLoc.name) || 'shastri-nagar'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus-ring font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Page H1 Heading</label>
                <input
                  type="text"
                  value={editingLoc.h1 || ''}
                  onChange={(e) => setEditingLoc({ ...editingLoc, h1: e.target.value })}
                  placeholder={`Shops & Businesses in ${editingLoc.name || 'Locality'}, Vidisha`}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus-ring"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1 flex justify-between">
                  <span>SEO Title</span>
                  <span className="font-normal text-slate-400">{(editingLoc.seoTitle || '').length}/65 chars</span>
                </label>
                <input
                  type="text"
                  value={editingLoc.seoTitle || ''}
                  onChange={(e) => setEditingLoc({ ...editingLoc, seoTitle: e.target.value })}
                  placeholder={`${editingLoc.name || 'Locality'} Vidisha – Shops & Services | Vidisha City`}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus-ring"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1 flex justify-between">
                  <span>SEO Meta Description</span>
                  <span className="font-normal text-slate-400">
                    {(editingLoc.seoDescription || '').length}/160 chars
                  </span>
                </label>
                <textarea
                  rows={2}
                  value={editingLoc.seoDescription || ''}
                  onChange={(e) => setEditingLoc({ ...editingLoc, seoDescription: e.target.value })}
                  placeholder="Genuine meta description summarizing businesses in this Vidisha area..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus-ring"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Introduction / Overview</label>
                <textarea
                  rows={3}
                  value={editingLoc.seoIntro || editingLoc.description || ''}
                  onChange={(e) =>
                    setEditingLoc({ ...editingLoc, seoIntro: e.target.value, description: e.target.value })
                  }
                  placeholder="Describe the commercial character and services available in this locality..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus-ring"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Key Landmarks (Comma separated)</label>
                <input
                  type="text"
                  value={landmarksInput}
                  onChange={(e) => setLandmarksInput(e.target.value)}
                  placeholder="e.g. Railway Station, Overbridge Chowk"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus-ring"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingLoc(null)}
                  className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Locality'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
