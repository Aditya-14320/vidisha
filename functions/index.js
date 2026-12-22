/**
 * Firebase Cloud Functions for Vidisha City Automated SEO
 *
 * 1. onBusinessWrite: Watches Firestore `businesses/{businessId}` for publication,
 *    approval, payment, expiry, slug, or SEO content updates (ignoring view/click analytics)
 *    and triggers the GitHub Actions `seo-refresh` workflow to rebuild sitemap.xml + prerendered HTML.
 * 2. dynamicSitemap: Real-time HTTP endpoint serving a valid XML sitemap directly from Firestore.
 */

const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { onRequest, onCall, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret, defineString } = require('firebase-functions/params');
const logger = require('firebase-functions/logger');
const admin = require('firebase-admin');

if (admin.apps.length === 0) {
  admin.initializeApp();
}

const db = admin.firestore();

const GITHUB_DISPATCH_TOKEN = defineSecret('GITHUB_DISPATCH_TOKEN');
const GITHUB_REPO = defineString('GITHUB_REPO', { default: 'Aditya-14320/vidisha' });
const SITE_URL = 'https://vidishacity.in';
const STATIC_PAGE_LASTMOD = '2026-12-18';

const SEO_RELEVANT_FIELDS = [
  'name',
  'slug',
  'categoryId',
  'categoryName',
  'categorySlug',
  'subcategory',
  'description',
  'phone',
  'whatsapp',
  'address',
  'locality',
  'coordinates',
  'mapUrl',
  'logoUrl',
  'coverImageUrl',
  'gallery',
  'openingHours',
  'weeklyOff',
  'services',
  'catalog',
  'websiteUrl',
  'socialLinks',
  'priceRange',
  'rating',
  'reviewCount',
  'seoTitle',
  'seoDescription',
  'approvalStatus',
  'paymentStatus',
  'isPublished',
  'listingExpiresAt',
];

const SERVER_PLAN_CATALOG = {
  basic: {
    name: 'Basic Listing',
    photoLimit: 3,
    pricing: { 3: 1499, 6: 2499, 12: 4499 },
  },
  priority: {
    name: 'Priority Listing',
    photoLimit: 6,
    pricing: { 3: 2499, 6: 3999, 12: 6499 },
  },
};

function parseExpiryDate(raw) {
  if (!raw) return null;
  if (typeof raw.toDate === 'function') return raw.toDate();
  const s = String(raw).trim();
  if (!s) return null;
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T23:59:59.999Z` : s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function isBusinessPublished(biz, now = new Date()) {
  if (!biz) return false;
  if (biz.approvalStatus !== 'approved') return false;
  if (biz.isPublished === false) return false;
  if (biz.subscriptionStatus === 'inactive' || biz.subscriptionStatus === 'expired') return false;

  const pkg = String(biz.planId || biz.packageId || '').trim().toLowerCase();
  const isPaid = biz.paymentStatus === 'paid';

  // Legacy permanent Standard Lifetime / Complete records
  const isLegacyStd = pkg === 'complete' || pkg === 'standard_lifetime' || pkg === 'free';
  let isLegacyStdValid = false;
  if (isLegacyStd && isPaid) {
    const exp = parseExpiryDate(biz.listingExpiresAt);
    isLegacyStdValid = !exp || exp >= now;
  }
  const hasStandardLifetime = biz.hasStandardLifetime === true || isLegacyStdValid;

  // Restored Basic Listing (3/6/12 calendar months or legacy basic with no expiry)
  let hasActiveBasic = false;
  if (pkg === 'basic' && isPaid && biz.paymentStatus !== 'expired') {
    const exp = parseExpiryDate(biz.listingExpiresAt);
    hasActiveBasic = !exp || exp >= now;
  }

  // Priority / legacy Premium Listing
  const isPriorityPkg =
    pkg === 'priority' || pkg === 'premium_monthly' || pkg === 'premium_yearly' || pkg === 'premium';
  const rawPremiumExpiry = biz.listingExpiresAt || biz.premiumExpiresAt;
  let hasActivePremium = false;
  if ((isPriorityPkg || biz.premiumStatus === 'active') && biz.premiumStatus !== 'expired' && biz.paymentStatus !== 'expired') {
    const exp = parseExpiryDate(rawPremiumExpiry);
    if (exp && exp >= now && (isPaid || biz.premiumStatus === 'active' || biz.hasStandardLifetime === true)) {
      hasActivePremium = true;
    }
  }

  return hasActivePremium || hasActiveBasic || hasStandardLifetime;
}

function stableJson(val) {
  return JSON.stringify(val === undefined ? null : val);
}

function hasSeoRelevantChange(beforeData, afterData) {
  if (!beforeData && !afterData) return false;
  // Created: only trigger if already published
  if (!beforeData && afterData) {
    return isBusinessPublished(afterData);
  }
  // Deleted: only trigger if it was published
  if (beforeData && !afterData) {
    return isBusinessPublished(beforeData);
  }
  // Updated: ignore pure viewCount / clickCount / analytics writes
  const wasPublished = isBusinessPublished(beforeData);
  const isNowPublished = isBusinessPublished(afterData);
  if (wasPublished !== isNowPublished) return true;
  if (!wasPublished && !isNowPublished) return false;

  return SEO_RELEVANT_FIELDS.some(
    (field) => stableJson(beforeData[field]) !== stableJson(afterData[field])
  );
}

async function triggerGitHubSeoRefresh(reason) {
  const token = GITHUB_DISPATCH_TOKEN.value();
  const repo = GITHUB_REPO.value();

  if (!token) {
    logger.warn('GITHUB_DISPATCH_TOKEN secret not configured; skipping GitHub dispatch.');
    return;
  }

  const response = await fetch(`https://api.github.com/repos/${repo}/dispatches`, {
    method: 'POST',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'vidishacity-firebase-seo-trigger',
    },
    body: JSON.stringify({
      event_type: 'seo-refresh',
      client_payload: {
        reason,
        triggeredAt: new Date().toISOString(),
      },
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`GitHub dispatch failed (${response.status}): ${text}`);
  }

  logger.info('Triggered GitHub Actions seo-refresh workflow', { repo, reason });
}

exports.onBusinessWrite = onDocumentWritten(
  {
    document: 'businesses/{businessId}',
    region: 'asia-south1',
    secrets: [GITHUB_DISPATCH_TOKEN],
  },
  async (event) => {
    const beforeData = event.data?.before?.exists ? event.data.before.data() : null;
    const afterData = event.data?.after?.exists ? event.data.after.data() : null;

    if (!hasSeoRelevantChange(beforeData, afterData)) {
      logger.debug('Skipping SEO rebuild for non-SEO or unpublished business write', {
        businessId: event.params.businessId,
      });
      return;
    }

    await triggerGitHubSeoRefresh(`business:${event.params.businessId}`);
  }
);

exports.onCategoryWrite = onDocumentWritten(
  {
    document: 'categories/{categoryId}',
    region: 'asia-south1',
    secrets: [GITHUB_DISPATCH_TOKEN],
  },
  async (event) => {
    await triggerGitHubSeoRefresh(`category:${event.params.categoryId}`);
  }
);

exports.onLocalityWrite = onDocumentWritten(
  {
    document: 'localities/{localityId}',
    region: 'asia-south1',
    secrets: [GITHUB_DISPATCH_TOKEN],
  },
  async (event) => {
    await triggerGitHubSeoRefresh(`locality:${event.params.localityId}`);
  }
);

function toIsoDate(value) {
  if (!value) return undefined;
  const parsed = typeof value.toDate === 'function' ? value.toDate() : new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString().split('T')[0];
}

function getLatestDate(values, fallback) {
  let latest = '';
  for (const v of values) {
    const iso = toIsoDate(v);
    if (iso && iso > latest) latest = iso;
  }
  return latest || fallback;
}

function toSlug(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const LOCALITY_ALIASES = {
  kharipathak: 'khariphatak',
  'khari phatak': 'khariphatak',
  'khari pathak': 'khariphatak',
  ahmadpur: 'ahmedpur road',
  'ahmadpur road': 'ahmedpur road',
  'bada bazaar': 'bada bazar',
  'bara bazar': 'bada bazar',
  'tilak chawk': 'tilak chowk',
};

function normalizeLocality(val) {
  const cleaned = String(val || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return LOCALITY_ALIASES[cleaned] || cleaned;
}

function localityMatches(bizLocality, target) {
  if (!bizLocality || !target) return false;
  const a = normalizeLocality(bizLocality);
  const b = normalizeLocality(target);
  return a === b || toSlug(a) === toSlug(b) || a.includes(b) || b.includes(a);
}

const CATEGORY_TO_SEO_PATH = {
  'cat-restaurants': '/restaurants-in-vidisha',
  'cat-cafes': '/cafes-in-vidisha',
  'cat-hotels': '/hotels-in-vidisha',
  'cat-doctors': '/doctors-in-vidisha',
  'cat-hospitals': '/hospitals-in-vidisha',
  'cat-coaching': '/coaching-in-vidisha',
  'cat-gyms': '/gyms-in-vidisha',
  'cat-clothing': '/clothing-shops-in-vidisha',
  'cat-electronics': '/electronics-shops-in-vidisha',
  'cat-furniture': '/furniture-shops-in-vidisha',
  'cat-grocery': '/grocery-shops-in-vidisha',
  'cat-pet-shops': '/pet-shops-in-vidisha',
  'cat-real-estate': '/real-estate-in-vidisha',
  'cat-lawyers': '/lawyers-in-vidisha',
};

const DEFAULT_CATEGORIES = [
  { id: 'cat-restaurants', slug: 'restaurants-and-cafes', name: 'Restaurants and Cafes', isActive: true },
  { id: 'cat-hotels', slug: 'hotels-and-resorts', name: 'Hotels and Resorts', isActive: true },
  { id: 'cat-clothing', slug: 'clothing-and-fashion', name: 'Clothing and Fashion', isActive: true },
  { id: 'cat-electronics', slug: 'electronics-and-mobiles', name: 'Electronics and Mobiles', isActive: true },
  { id: 'cat-salons', slug: 'salons-and-beauty', name: 'Salons and Beauty', isActive: true },
  { id: 'cat-hospitals', slug: 'hospitals-and-clinics', name: 'Hospitals and Clinics', isActive: true },
  { id: 'cat-doctors', slug: 'doctors-and-dentists', name: 'Doctors and Dentists', isActive: true },
  { id: 'cat-coaching', slug: 'coaching-centres', name: 'Coaching Centres', isActive: true },
  { id: 'cat-schools', slug: 'schools-and-education', name: 'Schools and Education', isActive: true },
  { id: 'cat-gyms', slug: 'gyms-and-fitness', name: 'Gyms and Fitness', isActive: true },
  { id: 'cat-bakeries', slug: 'bakeries-and-sweets', name: 'Bakeries and Sweets', isActive: true },
  { id: 'cat-gift-shops', slug: 'gift-shops', name: 'Gift Shops', isActive: true },
  { id: 'cat-pet-shops', slug: 'pet-shops-and-services', name: 'Pet Shops and Services', isActive: true },
  { id: 'cat-home-repair', slug: 'home-repair-services', name: 'Home Repair Services', isActive: true },
  { id: 'cat-real-estate', slug: 'real-estate', name: 'Real Estate', isActive: true },
  { id: 'cat-automobile', slug: 'automobile-dealers', name: 'Automobile Dealers', isActive: true },
  { id: 'cat-bike-repair', slug: 'bike-repair-and-service', name: 'Bike Repair and Service', isActive: true },
  { id: 'cat-photography', slug: 'photography-and-events', name: 'Photography and Events', isActive: true },
  { id: 'cat-furniture', slug: 'furniture-and-home-decor', name: 'Furniture and Home Decor', isActive: true },
  { id: 'cat-grocery', slug: 'grocery-and-supermarkets', name: 'Grocery and Supermarkets', isActive: true },
  { id: 'cat-lawyers', slug: 'lawyers-and-advocates', name: 'Lawyers and Advocates', isActive: true },
];

const CORE_LOCALITIES = [
  { name: 'Station Road', slug: 'station-road', isActive: true },
  { name: 'Durga Nagar', slug: 'durga-nagar', isActive: true },
  { name: 'Khariphatak', slug: 'khariphatak', isActive: true },
  { name: 'Madhavganj', slug: 'madhavganj', isActive: true },
  { name: 'Tilak Chowk', slug: 'tilak-chowk', isActive: true },
  { name: 'Bada Bazar', slug: 'bada-bazar', isActive: true },
  { name: 'Civil Lines', slug: 'civil-lines', isActive: true },
];

const SEO_LANDING_MATCHERS = [
  { key: 'shops', path: '/shops-in-vidisha', matchAllPublished: true },
  {
    key: 'mobiles',
    path: '/mobile-shops-in-vidisha',
    catIds: ['cat-electronics', 'cat-mobiles'],
    keywords: ['mobile', 'smartphone', 'iphone', 'telecom', 'mobile accessories', 'mobile repair', 'phone repair'],
  },
  { key: 'grocery', path: '/grocery-shops-in-vidisha', catIds: ['cat-grocery'] },
  {
    key: 'medicalStores',
    path: '/medical-stores-in-vidisha',
    catIds: ['cat-medical-stores', 'cat-medical', 'cat-pharmacy', 'cat-hospitals', 'cat-doctors'],
    keywords: ['medical store', 'pharmacy', 'chemist', 'medicine', 'pharma'],
  },
  { key: 'clothing', path: '/clothing-shops-in-vidisha', catIds: ['cat-clothing'] },
  { key: 'electronics', path: '/electronics-shops-in-vidisha', catIds: ['cat-electronics'] },
  { key: 'furniture', path: '/furniture-shops-in-vidisha', catIds: ['cat-furniture'] },
  { key: 'restaurants', path: '/restaurants-in-vidisha', catIds: ['cat-restaurants'] },
  { key: 'hotels', path: '/hotels-in-vidisha', catIds: ['cat-hotels'] },
  { key: 'doctors', path: '/doctors-in-vidisha', catIds: ['cat-doctors'] },
  { key: 'hospitals', path: '/hospitals-in-vidisha', catIds: ['cat-hospitals'] },
  { key: 'coaching', path: '/coaching-in-vidisha', catIds: ['cat-coaching'] },
  { key: 'gyms', path: '/gyms-in-vidisha', catIds: ['cat-gyms'] },
  {
    key: 'repairServices',
    path: '/repair-services-in-vidisha',
    catIds: ['cat-home-repair', 'cat-bike-repair'],
    keywords: ['repair', 'electrician', 'plumber', 'technician', 'mechanic'],
  },
  {
    key: 'petShops',
    path: '/pet-shops-in-vidisha',
    catIds: ['cat-pet-shops'],
    keywords: ['pet', 'pet shop', 'dog food', 'cat food', 'aquarium', 'puppy', 'pet accessories', 'pet care'],
  },
  {
    key: 'cafes',
    path: '/cafes-in-vidisha',
    catIds: ['cat-cafes', 'cat-restaurants'],
    keywords: ['cafe', 'coffee', 'bistro', 'espresso', 'rooftop cafe', 'tea', 'lounge', 'pizza', 'shakes'],
  },
  {
    key: 'realEstate',
    path: '/real-estate-in-vidisha',
    catIds: ['cat-real-estate'],
    keywords: ['real estate', 'property', 'property dealer', 'plot', 'flat', 'housing', 'broker', 'builder', 'colonizer'],
  },
  {
    key: 'lawyers',
    path: '/lawyers-in-vidisha',
    catIds: ['cat-lawyers'],
    keywords: ['lawyer', 'advocate', 'legal', 'notary', 'district court', 'law firm', 'tax advocate', 'vakil'],
  },
];

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function matchesKeywordWordBoundary(haystack, keyword) {
  const escaped = String(keyword || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&').trim();
  if (!escaped) return false;
  return new RegExp(`\\b${escaped}\\b`, 'i').test(haystack);
}

function matchPage(page, businesses) {
  if (page.matchAllPublished) return businesses;
  const catSet = new Set(page.catIds || []);
  const keywords = page.keywords || [];
  return businesses.filter((b) => {
    const hay = [b.name, b.categoryName, b.subcategory, b.description, ...(b.services || [])].join(' ');
    if (catSet.has(b.categoryId)) {
      if (page.key === 'mobiles' && b.categoryId === 'cat-electronics') {
        return keywords.some((kw) => matchesKeywordWordBoundary(hay, kw));
      }
      if (page.key === 'cafes' && b.categoryId === 'cat-restaurants') {
        return keywords.some((kw) => matchesKeywordWordBoundary(hay, kw));
      }
      if (page.key === 'medicalStores' && (b.categoryId === 'cat-hospitals' || b.categoryId === 'cat-doctors')) {
        return keywords.some((kw) => matchesKeywordWordBoundary(hay, kw));
      }
      return true;
    }
    return keywords.some((kw) => matchesKeywordWordBoundary(hay, kw));
  });
}

exports.dynamicSitemap = onRequest({ region: 'asia-south1' }, async (req, res) => {
  try {
    const now = new Date();
    const [bizSnap, catSnap, locSnap] = await Promise.all([
      db.collection('businesses').get(),
      db.collection('categories').get(),
      db.collection('localities').get(),
    ]);

    const publishedBusinesses = bizSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((b) => isBusinessPublished(b, now));

    const catMap = new Map();
    DEFAULT_CATEGORIES.forEach((c) => catMap.set(c.id, c));
    catSnap.docs.forEach((d) => {
      const data = { id: d.id, ...d.data() };
      catMap.set(data.id, { ...catMap.get(data.id), ...data });
    });
    const categories = Array.from(catMap.values());

    const locMap = new Map();
    CORE_LOCALITIES.forEach((l) => locMap.set(l.slug, l));
    locSnap.docs.forEach((d) => {
      const data = { id: d.id, ...d.data() };
      const slug = data.slug || toSlug(data.name);
      if (slug && data.name) {
        locMap.set(slug, { ...locMap.get(slug), ...data, slug });
      }
    });
    const localities = Array.from(locMap.values());

    const latestSiteDate = getLatestDate(
      publishedBusinesses.map((b) => b.updatedAt || b.lastVerifiedAt || b.createdAt),
      STATIC_PAGE_LASTMOD
    );

    const urls = [];
    const seen = new Set();
    const add = (loc, priority, changefreq, lastmod = latestSiteDate) => {
      if (!seen.has(loc)) {
        seen.add(loc);
        urls.push({ loc, priority, changefreq, lastmod });
      }
    };

    add(`${SITE_URL}/`, '1.0', 'daily', latestSiteDate);
    add(`${SITE_URL}/categories`, '0.8', 'weekly', latestSiteDate);
    add(`${SITE_URL}/localities`, '0.8', 'weekly', latestSiteDate);

    SEO_LANDING_MATCHERS.forEach((page) => {
      const matched = matchPage(page, publishedBusinesses);
      if (matched.length > 0) {
        add(
          `${SITE_URL}${page.path}`,
          '0.9',
          'daily',
          getLatestDate(matched.map((b) => b.updatedAt || b.lastVerifiedAt || b.createdAt), latestSiteDate)
        );
      }
    });

    categories
      .filter((c) => c.isActive !== false && c.slug)
      .forEach((c) => {
        const matched = publishedBusinesses.filter((b) => b.categoryId === c.id);
        if (matched.length > 0) {
          add(
            `${SITE_URL}${CATEGORY_TO_SEO_PATH[c.id] || `/category/${c.slug}`}`,
            '0.8',
            'weekly',
            getLatestDate([c.updatedAt, ...matched.map((b) => b.updatedAt || b.lastVerifiedAt || b.createdAt)], latestSiteDate)
          );
        }
      });

    localities
      .filter((l) => l.isActive !== false)
      .forEach((l) => {
        const matched = publishedBusinesses.filter(
          (b) => localityMatches(b.locality, l.name) || localityMatches(b.locality, l.slug)
        );
        if (matched.length > 0) {
          add(
            `${SITE_URL}/locality/${l.slug || toSlug(l.name)}`,
            '0.8',
            'weekly',
            getLatestDate([l.updatedAt, ...matched.map((b) => b.updatedAt || b.lastVerifiedAt || b.createdAt)], latestSiteDate)
          );
        }
      });

    add(`${SITE_URL}/offers`, '0.8', 'daily', latestSiteDate);
    add(`${SITE_URL}/list-your-business`, '0.7', 'monthly', STATIC_PAGE_LASTMOD);
    add(`${SITE_URL}/pricing`, '0.7', 'monthly', STATIC_PAGE_LASTMOD);
    add(`${SITE_URL}/advertise`, '0.7', 'monthly', STATIC_PAGE_LASTMOD);

    publishedBusinesses.forEach((b) => {
      const slug = String(b.slug || b.id || '').trim();
      if (slug) {
        add(
          `${SITE_URL}/business/${slug}`,
          '0.8',
          'weekly',
          toIsoDate(b.updatedAt || b.lastVerifiedAt || b.createdAt) || latestSiteDate
        );
      }
    });

    add(`${SITE_URL}/contact`, '0.4', 'monthly', STATIC_PAGE_LASTMOD);
    add(`${SITE_URL}/listing-policy`, '0.4', 'monthly', STATIC_PAGE_LASTMOD);
    add(`${SITE_URL}/privacy`, '0.3', 'monthly', STATIC_PAGE_LASTMOD);
    add(`${SITE_URL}/terms`, '0.3', 'monthly', STATIC_PAGE_LASTMOD);

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
        xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9 http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd">
${urls
  .map(
    (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;

    res.set('Content-Type', 'application/xml; charset=utf-8');
    res.set('Cache-Control', 'public, max-age=300, s-maxage=600');
    res.status(200).send(xml);
  } catch (err) {
    logger.error('Failed to generate dynamic sitemap', err);
    res.status(500).send('Failed to generate sitemap');
  }
});

// =====================================================================
// TWO-LEVEL ADMIN SYSTEM (Main Admin & Staff Admin)
// Enforced server-side via Firebase Auth custom claims + Firestore role doc
// =====================================================================

const MAIN_ADMIN_ROLES = new Set(['main_admin', 'admin', 'superadmin']);

async function getAdminProfileFromServer(authContext) {
  if (!authContext || !authContext.uid) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }

  const uid = authContext.uid;
  const token = authContext.token || {};
  const snap = await db.collection('adminUsers').doc(uid).get();
  const data = snap.exists ? snap.data() : null;

  const tokenIsMainAdmin =
    token.role === 'main_admin' ||
    token.role === 'superadmin' ||
    (token.admin === true && token.role !== 'staff' && token.role !== 'disabled');

  const docIsMainAdmin =
    Boolean(data) &&
    MAIN_ADMIN_ROLES.has(data.role) &&
    data.isActive !== false;

  if (tokenIsMainAdmin || docIsMainAdmin) {
    return {
      uid,
      email: token.email || data?.email || '',
      name: data?.name || token.name || token.email || 'Main Admin',
      role: 'main_admin',
      isActive: true,
    };
  }

  const docIsActiveStaff =
    Boolean(data) &&
    data.role === 'staff' &&
    data.isActive === true;

  const tokenIsStaff =
    token.role === 'staff' &&
    token.staff === true &&
    (!data || data.isActive === true);

  if (docIsActiveStaff || tokenIsStaff) {
    return {
      uid,
      email: token.email || data?.email || '',
      name: data?.name || token.name || token.email || 'Staff Admin',
      role: 'staff',
      isActive: true,
    };
  }

  throw new HttpsError('permission-denied', 'Account does not have active admin permissions.');
}

async function verifyMainAdmin(request) {
  const profile = await getAdminProfileFromServer(request.auth);
  if (profile.role !== 'main_admin') {
    throw new HttpsError('permission-denied', 'Only Main Admin can perform this action.');
  }
  return profile;
}

async function writeServerAuditLog({ action, actor, targetType, targetId, targetName, details }) {
  const id = `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  await db.collection('auditLogs').doc(id).set({
    id,
    action,
    performedBy: actor.name || actor.email || actor.uid,
    performedByUid: actor.uid,
    performedByRole: actor.role,
    targetType,
    targetId,
    targetName: targetName || targetId,
    details: details || {},
    timestamp: new Date().toISOString(),
  });
}

function sanitizeBusinessProfileFields(input) {
  const allowedStringFields = [
    'name',
    'slug',
    'categoryId',
    'categoryName',
    'categorySlug',
    'subcategory',
    'description',
    'phone',
    'whatsapp',
    'email',
    'address',
    'locality',
    'mapUrl',
    'logoUrl',
    'coverImageUrl',
    'weeklyOff',
    'websiteUrl',
    'priceRange',
  ];

  const clean = {};
  for (const field of allowedStringFields) {
    if (typeof input[field] === 'string') {
      clean[field] = input[field].trim();
    }
  }

  if (typeof input.openingHours === 'string') {
    clean.openingHours = input.openingHours.trim();
  } else if (input.openingHours && typeof input.openingHours === 'object' && !Array.isArray(input.openingHours)) {
    clean.openingHours = input.openingHours;
  }

  if (Array.isArray(input.services)) {
    clean.services = input.services
      .map((s) => String(s || '').trim())
      .filter(Boolean)
      .slice(0, 50);
  }

  if (Array.isArray(input.gallery)) {
    clean.gallery = input.gallery
      .map((url) => String(url || '').trim())
      .filter((url) => /^https?:\/\//i.test(url))
      .slice(0, 6);
  }

  if (Array.isArray(input.catalog)) {
    clean.catalog = input.catalog
      .filter((item) => item && typeof item.name === 'string' && item.name.trim())
      .slice(0, 100)
      .map((item) => {
        const entry = { name: item.name.trim() };
        if (item.price !== undefined && item.price !== null && !Number.isNaN(Number(item.price))) {
          entry.price = Number(item.price);
        }
        if (typeof item.description === 'string' && item.description.trim()) {
          entry.description = item.description.trim();
        }
        return entry;
      });
  }

  if (input.coordinates && typeof input.coordinates === 'object') {
    const lat = Number(input.coordinates.lat);
    const lng = Number(input.coordinates.lng);
    if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
      clean.coordinates = { lat, lng };
    }
  }

  if (input.socialLinks && typeof input.socialLinks === 'object') {
    clean.socialLinks = {};
    for (const key of ['facebook', 'instagram', 'youtube']) {
      if (typeof input.socialLinks[key] === 'string' && input.socialLinks[key].trim()) {
        clean.socialLinks[key] = input.socialLinks[key].trim();
      }
    }
  }

  if (clean.mapUrl && !/^https?:\/\//i.test(clean.mapUrl)) {
    clean.mapUrl = `https://${clean.mapUrl}`;
  }

  if (!clean.slug && clean.name) {
    clean.slug = toSlug(clean.name);
  }

  if (!clean.coverImageUrl && Array.isArray(clean.gallery) && clean.gallery.length > 0) {
    clean.coverImageUrl = clean.gallery[0];
  }

  return clean;
}

exports.listStaffAdmins = onCall({ region: 'asia-south1', cors: true }, async (request) => {
  await verifyMainAdmin(request);
  const snap = await db.collection('adminUsers').get();
  const users = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
  users.sort((a, b) => {
    const aMain = MAIN_ADMIN_ROLES.has(a.role) ? 0 : 1;
    const bMain = MAIN_ADMIN_ROLES.has(b.role) ? 0 : 1;
    if (aMain !== bMain) return aMain - bMain;
    return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  });
  return { users };
});

exports.createStaffAdmin = onCall({ region: 'asia-south1', cors: true }, async (request) => {
  const actor = await verifyMainAdmin(request);
  const name = String(request.data?.name || '').trim();
  const email = String(request.data?.email || '').trim().toLowerCase();
  const password = String(request.data?.password || '');

  if (name.length < 2) {
    throw new HttpsError('invalid-argument', 'Staff name must be at least 2 characters.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpsError('invalid-argument', 'Please provide a valid email address.');
  }
  if (password.length < 8) {
    throw new HttpsError('invalid-argument', 'Password must be at least 8 characters long.');
  }

  let userRecord;
  try {
    userRecord = await admin.auth().createUser({
      email,
      password,
      displayName: name,
      disabled: false,
    });
  } catch (err) {
    if (err?.code === 'auth/email-already-exists') {
      throw new HttpsError('already-exists', 'An account with this email already exists.');
    }
    logger.error('Failed to create staff Firebase Auth user', err);
    throw new HttpsError('internal', err?.message || 'Failed to create staff account.');
  }

  await admin.auth().setCustomUserClaims(userRecord.uid, {
    admin: false,
    staff: true,
    role: 'staff',
  });

  const now = new Date().toISOString();
  const staffDoc = {
    uid: userRecord.uid,
    email,
    name,
    role: 'staff',
    isActive: true,
    createdAt: now,
    updatedAt: now,
    createdByUid: actor.uid,
    createdByName: actor.name,
  };

  await db.collection('adminUsers').doc(userRecord.uid).set(staffDoc);

  await writeServerAuditLog({
    action: 'STAFF_CREATED',
    actor,
    targetType: 'staff',
    targetId: userRecord.uid,
    targetName: `${name} (${email})`,
    details: { email, role: 'staff' },
  });

  return { user: staffDoc };
});

exports.setStaffAdminStatus = onCall({ region: 'asia-south1', cors: true }, async (request) => {
  const actor = await verifyMainAdmin(request);
  const targetUid = String(request.data?.uid || '').trim();
  const isActive = Boolean(request.data?.isActive);

  if (!targetUid) {
    throw new HttpsError('invalid-argument', 'Target staff UID is required.');
  }
  if (targetUid === actor.uid) {
    throw new HttpsError('failed-precondition', 'You cannot deactivate your own Main Admin account.');
  }

  const targetRef = db.collection('adminUsers').doc(targetUid);
  const targetSnap = await targetRef.get();
  if (!targetSnap.exists) {
    throw new HttpsError('not-found', 'Staff account not found.');
  }
  const targetData = targetSnap.data();
  if (MAIN_ADMIN_ROLES.has(targetData.role)) {
    throw new HttpsError('permission-denied', 'Cannot modify status of a Main Admin account via staff controls.');
  }

  await admin.auth().updateUser(targetUid, { disabled: !isActive });
  await admin.auth().setCustomUserClaims(targetUid, {
    admin: false,
    staff: isActive,
    role: isActive ? 'staff' : 'disabled',
  });
  if (!isActive) {
    await admin.auth().revokeRefreshTokens(targetUid);
  }

  const now = new Date().toISOString();
  await targetRef.update({
    isActive,
    updatedAt: now,
    updatedByUid: actor.uid,
    updatedByName: actor.name,
  });

  await writeServerAuditLog({
    action: isActive ? 'STAFF_ACTIVATED' : 'STAFF_DEACTIVATED',
    actor,
    targetType: 'staff',
    targetId: targetUid,
    targetName: `${targetData.name || targetData.email}`,
    details: { isActive },
  });

  return { uid: targetUid, isActive, updatedAt: now };
});

exports.removeStaffAdmin = onCall({ region: 'asia-south1', cors: true }, async (request) => {
  const actor = await verifyMainAdmin(request);
  const targetUid = String(request.data?.uid || '').trim();

  if (!targetUid) {
    throw new HttpsError('invalid-argument', 'Target staff UID is required.');
  }
  if (targetUid === actor.uid) {
    throw new HttpsError('failed-precondition', 'You cannot remove your own Main Admin account.');
  }

  const targetRef = db.collection('adminUsers').doc(targetUid);
  const targetSnap = await targetRef.get();
  if (!targetSnap.exists) {
    throw new HttpsError('not-found', 'Staff account not found.');
  }
  const targetData = targetSnap.data();
  if (MAIN_ADMIN_ROLES.has(targetData.role)) {
    throw new HttpsError('permission-denied', 'Cannot remove a Main Admin account.');
  }

  try {
    await admin.auth().revokeRefreshTokens(targetUid);
    await admin.auth().deleteUser(targetUid);
  } catch (err) {
    if (err?.code !== 'auth/user-not-found') {
      logger.error('Failed to delete staff auth user', err);
      throw new HttpsError('internal', err?.message || 'Failed to delete staff authentication account.');
    }
  }

  await targetRef.delete();

  await writeServerAuditLog({
    action: 'STAFF_REMOVED',
    actor,
    targetType: 'staff',
    targetId: targetUid,
    targetName: `${targetData.name || targetData.email}`,
    details: { email: targetData.email },
  });

  return { removed: true, uid: targetUid };
});

exports.syncAdminClaims = onCall({ region: 'asia-south1', cors: true }, async (request) => {
  const actor = await verifyMainAdmin(request);
  const targetUid = String(request.data?.uid || actor.uid).trim();

  const targetSnap = await db.collection('adminUsers').doc(targetUid).get();
  if (!targetSnap.exists) {
    // Allow legacy Main Admin with custom claim already set
    if (targetUid === actor.uid) {
      await admin.auth().setCustomUserClaims(actor.uid, {
        admin: true,
        staff: false,
        role: 'main_admin',
      });
      return { uid: actor.uid, role: 'main_admin', synced: true };
    }
    throw new HttpsError('not-found', 'Admin user document not found.');
  }

  const data = targetSnap.data();
  if (MAIN_ADMIN_ROLES.has(data.role) && data.isActive !== false) {
    await admin.auth().setCustomUserClaims(targetUid, {
      admin: true,
      staff: false,
      role: 'main_admin',
    });
    return { uid: targetUid, role: 'main_admin', synced: true };
  }

  if (data.role === 'staff') {
    const active = data.isActive === true;
    await admin.auth().setCustomUserClaims(targetUid, {
      admin: false,
      staff: active,
      role: active ? 'staff' : 'disabled',
    });
    return { uid: targetUid, role: active ? 'staff' : 'disabled', synced: true };
  }

  throw new HttpsError('failed-precondition', 'Unsupported admin role record.');
});

exports.submitBusinessByStaff = onCall({ region: 'asia-south1', cors: true }, async (request) => {
  const actor = await getAdminProfileFromServer(request.auth);
  const payload = request.data?.business;
  const businessId = String(request.data?.businessId || payload?.id || '').trim();

  if (!payload || typeof payload !== 'object') {
    throw new HttpsError('invalid-argument', 'Business payload is required.');
  }

  const cleanFields = sanitizeBusinessProfileFields(payload);
  if (!cleanFields.name || !cleanFields.categoryId || !cleanFields.phone || !cleanFields.address) {
    throw new HttpsError('invalid-argument', 'Name, category, phone, and address are required.');
  }

  const now = new Date().toISOString();
  const isEditing = Boolean(businessId) && (await db.collection('businesses').doc(businessId).get()).exists;

  if (isEditing) {
    const ref = db.collection('businesses').doc(businessId);
    const existingSnap = await ref.get();
    const existing = existingSnap.data();

    if (actor.role === 'staff' && existing.createdByUid !== actor.uid) {
      throw new HttpsError('permission-denied', 'Staff Admin can only edit listings they created.');
    }

    const updatePayload = {
      ...cleanFields,
      updatedAt: now,
    };

    await ref.set(updatePayload, { merge: true });

    await writeServerAuditLog({
      action: actor.role === 'staff' ? 'STAFF_BUSINESS_UPDATED' : 'BUSINESS_UPDATED',
      actor,
      targetType: 'business',
      targetId: businessId,
      targetName: cleanFields.name,
      details: { updatedByRole: actor.role },
    });

    return { business: { id: businessId, ...existing, ...updatePayload }, created: false };
  }

  // Resolve requested package & duration authoritatively (never trust client price)
  const rawPlan = String(payload.planId || payload.packageId || 'basic').trim().toLowerCase();
  const planId = rawPlan === 'priority' || rawPlan === 'premium' || rawPlan === 'premium_monthly' || rawPlan === 'premium_yearly'
    ? 'priority'
    : 'basic';
  const rawDur = Number(payload.subscriptionDuration);
  const subscriptionDuration = rawDur === 6 || rawDur === 12 ? rawDur : 3;

  let planPrice = SERVER_PLAN_CATALOG[planId].pricing[subscriptionDuration];
  try {
    const priceSnap = await db.collection('appSettings').doc('pricing').get();
    if (priceSnap.exists) {
      const override = Number(priceSnap.data()?.[planId]?.[subscriptionDuration]);
      if (Number.isFinite(override) && override > 0) {
        planPrice = Math.round(override);
      }
    }
  } catch (err) {
    logger.warn('Could not read custom pricing; using default catalog', err);
  }

  const newId = businessId || `biz-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const newBusiness = {
    ...cleanFields,
    id: newId,
    slug: cleanFields.slug || toSlug(cleanFields.name),
    priceRange: cleanFields.priceRange || '₹₹',
    gallery: cleanFields.gallery || [],
    services: cleanFields.services || [],
    catalog: cleanFields.catalog || [],
    approvalStatus: 'pending',
    paymentStatus: 'unpaid',
    subscriptionStatus: 'pending',
    isPublished: false,
    packageId: planId,
    planId,
    planName: SERVER_PLAN_CATALOG[planId].name,
    planPrice,
    subscriptionDuration,
    hasStandardLifetime: false,
    premiumStatus: 'none',
    premiumPlan: null,
    isTop10: false,
    isSponsored: false,
    viewCount: 0,
    clickCount: 0,
    createdByUid: actor.uid,
    createdByName: actor.name,
    createdByRole: actor.role,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection('businesses').doc(newId).set(newBusiness);

  await writeServerAuditLog({
    action: actor.role === 'staff' ? 'STAFF_BUSINESS_CREATED' : 'BUSINESS_CREATED',
    actor,
    targetType: 'business',
    targetId: newId,
    targetName: newBusiness.name,
    details: { approvalStatus: newBusiness.approvalStatus, locality: newBusiness.locality },
  });

  return { business: newBusiness, created: true };
});

exports.reviewStaffBusiness = onCall({ region: 'asia-south1', cors: true }, async (request) => {
  const actor = await verifyMainAdmin(request);
  const businessId = String(request.data?.businessId || '').trim();
  const action = String(request.data?.action || '').trim();
  const reason = String(request.data?.reason || '').trim();
  const activateStandardLifetime = Boolean(request.data?.activateStandardLifetime);

  if (!businessId) {
    throw new HttpsError('invalid-argument', 'businessId is required.');
  }
  if (action !== 'approve' && action !== 'reject') {
    throw new HttpsError('invalid-argument', 'Action must be "approve" or "reject".');
  }

  const ref = db.collection('businesses').doc(businessId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Business listing not found.');
  }
  const existing = snap.data();
  const now = new Date().toISOString();

  let updatePayload;
  if (action === 'approve') {
    updatePayload = {
      approvalStatus: 'approved',
      isPublished: true,
      approvedByUid: actor.uid,
      approvedByName: actor.name,
      approvedAt: now,
      rejectionReason: admin.firestore.FieldValue.delete(),
      rejectedByUid: admin.firestore.FieldValue.delete(),
      rejectedByName: admin.firestore.FieldValue.delete(),
      rejectedAt: admin.firestore.FieldValue.delete(),
      updatedAt: now,
    };
    if (activateStandardLifetime) {
      updatePayload.paymentStatus = 'paid';
      updatePayload.packageId = 'standard_lifetime';
      updatePayload.hasStandardLifetime = true;
      updatePayload.standardActivatedAt = existing.standardActivatedAt || now;
      updatePayload.listingStartAt = existing.listingStartAt || now;
    }
  } else {
    updatePayload = {
      approvalStatus: 'rejected',
      isPublished: false,
      rejectedByUid: actor.uid,
      rejectedByName: actor.name,
      rejectedAt: now,
      rejectionReason: reason || 'Rejected by Main Admin during review.',
      updatedAt: now,
    };
  }

  await ref.update(updatePayload);

  await writeServerAuditLog({
    action: action === 'approve' ? 'BUSINESS_APPROVED' : 'BUSINESS_REJECTED',
    actor,
    targetType: 'business',
    targetId: businessId,
    targetName: existing.name || businessId,
    details: {
      previousStatus: existing.approvalStatus,
      newStatus: action === 'approve' ? 'approved' : 'rejected',
      createdByName: existing.createdByName || null,
      activateStandardLifetime: action === 'approve' ? activateStandardLifetime : false,
      reason: action === 'reject' ? (reason || 'Rejected by Main Admin during review.') : undefined,
    },
  });

  const updatedSnap = await ref.get();
  return { business: { id: updatedSnap.id, ...updatedSnap.data() } };
});
