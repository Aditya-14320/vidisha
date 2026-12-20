/**
 * Firebase Cloud Functions for Vidisha City Automated SEO
 *
 * 1. onBusinessWrite: Watches Firestore `businesses/{businessId}` for publication,
 *    approval, payment, expiry, slug, or SEO content updates (ignoring view/click analytics)
 *    and triggers the GitHub Actions `seo-refresh` workflow to rebuild sitemap.xml + prerendered HTML.
 * 2. dynamicSitemap: Real-time HTTP endpoint serving a valid XML sitemap directly from Firestore.
 */

const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { onRequest } = require('firebase-functions/v2/https');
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
  standard_lifetime: { price: 499, validityDays: null, photoLimit: 3 },
  premium_monthly: { price: 349, validityDays: 30, photoLimit: 6 },
  premium_yearly: { price: 2499, validityDays: 365, photoLimit: 6 },
};

function isBusinessPublished(biz, now = new Date()) {
  if (!biz) return false;
  if (biz.approvalStatus !== 'approved') return false;
  if (biz.isPublished === false) return false;

  const pkg = String(biz.packageId || '').trim().toLowerCase();
  const isPaid = biz.paymentStatus === 'paid';
  const isLegacyStd = pkg === 'complete' || pkg === 'basic';
  let isLegacyStdValid = false;
  if (isLegacyStd && isPaid) {
    if (!biz.listingExpiresAt) {
      isLegacyStdValid = true;
    } else {
      const raw = biz.listingExpiresAt;
      const d = typeof raw.toDate === 'function'
        ? raw.toDate()
        : new Date(typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T23:59:59.999Z` : raw);
      isLegacyStdValid = Number.isNaN(d.getTime()) || d >= now;
    }
  }
  const hasStandardLifetime =
    biz.hasStandardLifetime === true ||
    (pkg === 'standard_lifetime' && isPaid) ||
    isLegacyStdValid;

  const rawPremiumExpiry =
    biz.premiumExpiresAt ||
    ((pkg === 'premium_monthly' || pkg === 'premium_yearly' || pkg === 'priority' || pkg === 'premium')
      ? biz.listingExpiresAt
      : null);

  let hasActivePremium = false;
  if (rawPremiumExpiry && biz.premiumStatus !== 'expired' && biz.paymentStatus !== 'expired') {
    const expStr = typeof rawPremiumExpiry === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawPremiumExpiry)
      ? `${rawPremiumExpiry}T23:59:59.999Z`
      : rawPremiumExpiry;
    const exp =
      typeof expStr.toDate === 'function' ? expStr.toDate() : new Date(expStr);
    if (!Number.isNaN(exp.getTime()) && exp >= now && (isPaid || biz.premiumStatus === 'active' || biz.hasStandardLifetime === true)) {
      hasActivePremium = true;
    }
  }

  return hasActivePremium || hasStandardLifetime;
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
