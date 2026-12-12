import React, { useState, useEffect } from 'react';
import {
  Globe,
  Download,
  Copy,
  Check,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Search,
  FileCode
} from 'lucide-react';
import { Business, Category, LocalityConfig } from '../../types';
import { StorageService } from '../../services/storageService';
import { SitemapService } from '../../services/sitemapService';
import {
  isBusinessPublished,
  localityMatches,
  getBusinessCanonicalPath,
  getCategoryCanonicalPath,
  getLocalityCanonicalPath
} from '../../utils/seoHelpers';

export const AdminSEOPage: React.FC = () => {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [localities, setLocalities] = useState<LocalityConfig[]>([]);
  const [sitemapXml, setSitemapXml] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [loading, setLoading] = useState(true);

  const gscCode = import.meta.env.VITE_GOOGLE_SITE_VERIFICATION || '1uj3V43DXGK6AFCuyLmE1QuBtgxGrIZdH3Gs-ljkIN0';
  const isGscConfigured = Boolean(gscCode && gscCode !== '%VITE_GOOGLE_SITE_VERIFICATION%');

  useEffect(() => {
    async function loadAudit() {
      setLoading(true);
      try {
        const [bizList, catList, locList] = await Promise.all([
          StorageService.getBusinesses(),
          StorageService.getCategories(),
          StorageService.getLocalityConfigs(),
        ]);
        setBusinesses(bizList);
        setCategories(catList);
        setLocalities(locList);
        setSitemapXml(SitemapService.generateSitemapXml(bizList, catList, locList));
      } finally {
        setLoading(false);
      }
    }
    loadAudit();
  }, []);

  const publishedBusinesses = businesses.filter((b) => isBusinessPublished(b));
  const unpublishedBusinesses = businesses.filter((b) => !isBusinessPublished(b));

  const indexableCategories = categories.filter(
    (c) => c.isActive !== false && publishedBusinesses.some((b) => b.categoryId === c.id)
  );
  const emptyCategories = categories.filter(
    (c) => c.isActive !== false && !publishedBusinesses.some((b) => b.categoryId === c.id)
  );

  const indexableLocalities = localities.filter(
    (l) =>
      l.isActive !== false &&
      publishedBusinesses.some((b) => localityMatches(b.locality, l.name) || localityMatches(b.locality, l.slug))
  );

  const urlCount = SitemapService.generateUrlList(businesses, categories, localities).length;

  const handleCopySitemapUrl = () => {
    navigator.clipboard.writeText('https://vidishacity.in/sitemap.xml');
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center space-x-2">
            <Globe className="w-6 h-6 text-blue-600" />
            <span>SEO & Google Indexing Control</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitor indexable pages, inspect empty-page protection, export dynamic XML sitemaps, and verify Google Search Console.
          </p>
        </div>

        <button
          onClick={() => SitemapService.downloadSitemapXml(businesses, categories, localities)}
          className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm flex items-center space-x-1.5 self-start sm:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>Download Live sitemap.xml ({urlCount} URLs)</span>
        </button>
      </div>

      {/* Audit Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
            Indexable Businesses
          </div>
          <div className="text-2xl font-black text-emerald-700">{publishedBusinesses.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {unpublishedBusinesses.length} excluded (unpublished, pending, unpaid, or expired)
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
            Indexable Categories
          </div>
          <div className="text-2xl font-black text-blue-700">{indexableCategories.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {emptyCategories.length} empty categories auto-set to <code className="text-amber-700">noindex</code>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
            Indexable Localities
          </div>
          <div className="text-2xl font-black text-purple-700">{indexableLocalities.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">
            Of {localities.length} configured Vidisha areas
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
            Google Verification
          </div>
          <div className="flex items-center space-x-1.5 mt-1">
            {isGscConfigured ? (
              <>
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span className="text-sm font-bold text-emerald-700">Meta Tag Active</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-5 h-5 text-amber-500" />
                <span className="text-sm font-bold text-amber-700">Env Not Set</span>
              </>
            )}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Set <code className="font-mono">VITE_GOOGLE_SITE_VERIFICATION</code>
          </div>
        </div>
      </div>

      {/* Google Search Console Workflow Checklist */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center space-x-2">
            <Search className="w-5 h-5 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">
              Google Search Console & Indexing Checklist
            </h2>
          </div>

          <a
            href="https://search.google.com/search-console"
            target="_blank"
            rel="noreferrer"
            className="text-xs font-bold text-blue-600 hover:underline inline-flex items-center space-x-1"
          >
            <span>Open Google Search Console</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <ol className="space-y-3 text-xs text-slate-700 list-decimal pl-5">
          <li>
            <strong>Verify Website Ownership:</strong> Add <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono">https://vidishacity.in</code> in Google Search Console via DNS TXT record or set <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono">VITE_GOOGLE_SITE_VERIFICATION</code> in <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono">.env</code> and rebuild.
          </li>
          <li>
            <strong>Submit XML Sitemap:</strong> Submit your live sitemap URL in Search Console → Sitemaps:
            <div className="mt-1.5 inline-flex items-center space-x-2 bg-slate-100 px-3 py-1.5 rounded-xl">
              <code className="font-mono text-slate-900">https://vidishacity.in/sitemap.xml</code>
              <button
                type="button"
                onClick={handleCopySitemapUrl}
                className="text-blue-600 hover:text-blue-800 font-bold inline-flex items-center space-x-1"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </li>
          <li>
            <strong>Inspect Key URLs:</strong> Use Search Console’s URL Inspection tool on <code className="font-mono">/</code>, <code className="font-mono">/shops-in-vidisha</code>, <code className="font-mono">/locality/station-road</code>, and newly published <code className="font-mono">/business/:slug</code> pages to request indexing.
          </li>
          <li>
            <strong>Monitor & Fix Indexing Issues:</strong> Review Page Indexing & Enhancements (LocalBusiness / BreadcrumbList) weekly. Empty categories and unpublished listings automatically output <code className="font-mono">noindex, nofollow</code> and are omitted from <code className="font-mono">sitemap.xml</code>.
          </li>
        </ol>
      </div>

      {/* Live Indexable URLs Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Indexable Pages Breakdown</h3>
          {loading ? (
            <p className="text-xs text-slate-400">Auditing URLs...</p>
          ) : (
            <div className="space-y-3 text-xs max-h-72 overflow-y-auto pr-1">
              <div>
                <div className="font-bold text-slate-500 uppercase text-[10px] mb-1">
                  Published Business URLs ({publishedBusinesses.length})
                </div>
                {publishedBusinesses.length === 0 ? (
                  <p className="text-slate-400 italic">No published businesses yet.</p>
                ) : (
                  <ul className="space-y-1">
                    {publishedBusinesses.map((b) => (
                      <li key={b.id} className="flex items-center justify-between py-1 border-b border-slate-100">
                        <span className="font-medium text-slate-800 truncate">{b.name}</span>
                        <a
                          href={getBusinessCanonicalPath(b)}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-[11px] text-blue-600 hover:underline shrink-0 ml-2"
                        >
                          {getBusinessCanonicalPath(b)}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <div className="font-bold text-slate-500 uppercase text-[10px] mb-1">
                  Non-Empty Category URLs ({indexableCategories.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {indexableCategories.map((c) => (
                    <a
                      key={c.id}
                      href={getCategoryCanonicalPath(c)}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-mono text-[11px] hover:underline"
                    >
                      {getCategoryCanonicalPath(c)}
                    </a>
                  ))}
                </div>
              </div>

              <div>
                <div className="font-bold text-slate-500 uppercase text-[10px] mb-1">
                  Non-Empty Locality URLs ({indexableLocalities.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {indexableLocalities.map((l) => (
                    <a
                      key={l.slug}
                      href={getLocalityCanonicalPath(l.slug)}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 font-mono text-[11px] hover:underline"
                    >
                      {getLocalityCanonicalPath(l.slug)}
                    </a>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Live XML Preview */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <FileCode className="w-4 h-4 text-blue-600" />
              <span>Generated sitemap.xml Preview</span>
            </h3>
            <span className="text-[11px] font-bold text-slate-500">{urlCount} URLs</span>
          </div>
          <textarea
            readOnly
            rows={12}
            value={sitemapXml}
            className="w-full font-mono text-[11px] leading-relaxed p-3 rounded-2xl border border-slate-300 bg-slate-900 text-slate-100"
          />
        </div>
      </div>
    </div>
  );
};
