/**
 * Production SEO, Dynamic Sitemap & Static Prerendering Script for Vidisha City
 *
 * Runs at the end of `npm run build`:
 * 1. Fetches live published data from Cloud Firestore REST API (gracefully degrades if offline).
 * 2. Strictly filters to published, approved, paid, unexpired businesses (no fake/empty indexation).
 * 3. Generates public/sitemap.xml & dist/sitemap.xml (excluding empty categories/localities and unpublished listings).
 * 4. Generates public/robots.txt & dist/robots.txt.
 * 5. Pre-renders static HTML snapshots in dist/ with full meta tags, canonicals, JSON-LD, breadcrumbs, and semantic HTML.
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

const SITE_URL = 'https://vidishacity.in';
const DIST_DIR = path.resolve(__dirname, '../dist');
const PUBLIC_DIR = path.resolve(__dirname, '../public');
const TODAY = new Date().toISOString().split('T')[0];

// Load .env if available for Firebase project ID & GSC verification
function loadEnvVars() {
  const envPath = path.resolve(__dirname, '../.env');
  const vars = { ...process.env };
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx > 0) {
        const key = trimmed.slice(0, eqIdx).trim();
        const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
        if (!vars[key]) vars[key] = val;
      }
    }
  }
  return vars;
}

const ENV = loadEnvVars();
const FIREBASE_PROJECT_ID = ENV.VITE_FIREBASE_PROJECT_ID || 'vidishahub-57555';
const GSC_VERIFICATION = ENV.VITE_GOOGLE_SITE_VERIFICATION || '';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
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

function isBusinessPublished(biz, now = new Date()) {
  if (!biz) return false;
  if (biz.approvalStatus !== 'approved') return false;
  if (biz.paymentStatus !== 'paid') return false;
  if (biz.isPublished === false) return false;
  if (biz.listingExpiresAt) {
    const exp = new Date(biz.listingExpiresAt);
    if (!Number.isNaN(exp.getTime()) && exp < now) return false;
  }
  return true;
}

// Decode Firestore REST Value format into plain JS
function decodeFirestoreValue(val) {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map(decodeFirestoreValue);
  }
  if ('mapValue' in val) {
    const out = {};
    const fields = val.mapValue.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreDoc(doc) {
  const id = doc.name ? doc.name.split('/').pop() : '';
  const obj = { id };
  const fields = doc.fields || {};
  for (const [k, v] of Object.entries(fields)) {
    obj[k] = decodeFirestoreValue(v);
  }
  return obj;
}

function fetchFirestoreCollection(collectionName) {
  return new Promise((resolve) => {
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/${collectionName}?pageSize=500`;
    const req = https.get(url, { timeout: 6000 }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        resolve([]);
        return;
      }
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(raw);
          const docs = Array.isArray(parsed.documents) ? parsed.documents.map(decodeFirestoreDoc) : [];
          resolve(docs);
        } catch {
          resolve([]);
        }
      });
    });
    req.on('error', () => resolve([]));
    req.on('timeout', () => {
      req.destroy();
      resolve([]);
    });
  });
}

// Default Category Definitions (merged with live Firestore categories)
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
];

const CATEGORY_TO_SEO_PATH = {
  'cat-restaurants': '/restaurants-in-vidisha',
  'cat-hotels': '/hotels-in-vidisha',
  'cat-doctors': '/doctors-in-vidisha',
  'cat-hospitals': '/hospitals-in-vidisha',
  'cat-coaching': '/coaching-in-vidisha',
  'cat-gyms': '/gyms-in-vidisha',
  'cat-clothing': '/clothing-shops-in-vidisha',
  'cat-electronics': '/electronics-shops-in-vidisha',
  'cat-furniture': '/furniture-shops-in-vidisha',
  'cat-grocery': '/grocery-shops-in-vidisha',
};

const CORE_LOCALITIES = [
  { name: 'Station Road', slug: 'station-road', description: 'Commercial corridor near Vidisha Railway Station with hotels, restaurants, mobile stores, and clinics.' },
  { name: 'Durga Nagar', slug: 'durga-nagar', description: 'Residential and neighborhood market area in Vidisha with grocery stores, clinics, and gyms.' },
  { name: 'Khariphatak', slug: 'khariphatak', description: 'Transit and market junction in Vidisha featuring retail shops, pharmacies, and repair services.' },
  { name: 'Madhavganj', slug: 'madhavganj', description: 'Central Vidisha business district with established retail, textile, and trade shops.' },
  { name: 'Tilak Chowk', slug: 'tilak-chowk', description: 'Historic Vidisha market square with garments, electronics, hardware, and specialty shops.' },
  { name: 'Bada Bazar', slug: 'bada-bazar', description: 'Vidisha’s iconic shopping market for sarees, jewelry, sweets, and wholesale goods.' },
  { name: 'Civil Lines', slug: 'civil-lines', description: 'Administrative and commercial zone in Vidisha hosting clinics, hotels, cafes, and gyms.' },
];

const SEO_LANDING_PAGES = [
  {
    key: 'shops',
    path: '/shops-in-vidisha',
    title: 'All Shops & Businesses in Vidisha – Verified Local Directory | Vidisha City',
    description: 'Browse all verified shops, showrooms, clinics, and local businesses in Vidisha, Madhya Pradesh with addresses, hours, and phone numbers.',
    h1: 'All Verified Shops & Businesses in Vidisha, Madhya Pradesh',
    category: 'Shops & Businesses',
    matchAllPublished: true,
  },
  {
    key: 'mobiles',
    path: '/mobile-shops-in-vidisha',
    title: 'Mobile Shops in Vidisha – Smartphones, Accessories & Repair | Vidisha City',
    description: 'Find verified mobile shops in Vidisha, MP. Compare smartphone dealers, genuine accessories, and phone repair centres with contact numbers.',
    h1: 'Mobile Shops & Smartphone Stores in Vidisha, Madhya Pradesh',
    category: 'Mobile Shops',
    categoryId: 'cat-electronics',
    matchCategoryIds: ['cat-electronics', 'cat-mobiles'],
    matchKeywords: ['mobile', 'smartphone', 'iphone', 'phone', 'telecom', 'accessories'],
  },
  {
    key: 'grocery',
    path: '/grocery-shops-in-vidisha',
    title: 'Grocery Shops in Vidisha – Kirana Stores & Supermarkets | Vidisha City',
    description: 'Discover verified grocery shops, kirana stores, and supermarkets in Vidisha, MP with addresses and contact details.',
    h1: 'Grocery Shops, Kirana Stores & Supermarkets in Vidisha',
    category: 'Grocery and Supermarkets',
    categoryId: 'cat-grocery',
    matchCategoryIds: ['cat-grocery'],
  },
  {
    key: 'medicalStores',
    path: '/medical-stores-in-vidisha',
    title: 'Medical Stores in Vidisha – Pharmacies & Chemists | Vidisha City',
    description: 'Find verified medical stores, chemist shops, and pharmacies in Vidisha, MP with addresses and phone numbers.',
    h1: 'Medical Stores, Chemists & Pharmacies in Vidisha, Madhya Pradesh',
    category: 'Medical Stores & Pharmacies',
    categoryId: 'cat-medical-stores',
    matchCategoryIds: ['cat-medical-stores', 'cat-medical', 'cat-pharmacy', 'cat-hospitals', 'cat-doctors'],
    matchKeywords: ['medical store', 'pharmacy', 'chemist', 'medicine', 'pharma'],
  },
  {
    key: 'clothing',
    path: '/clothing-shops-in-vidisha',
    title: 'Clothing Shops in Vidisha – Sarees, Menswear & Bridal Showrooms | Vidisha City',
    description: 'Explore clothing shops in Vidisha, MP. Discover saree emporiums, bridal wear, menswear, and kids fashion across Bada Bazar & Tilak Chowk.',
    h1: 'Clothing Shops, Saree Showrooms & Fashion Stores in Vidisha',
    category: 'Clothing and Fashion',
    categoryId: 'cat-clothing',
    matchCategoryIds: ['cat-clothing'],
  },
  {
    key: 'electronics',
    path: '/electronics-shops-in-vidisha',
    title: 'Electronics Shops in Vidisha – Appliances, TVs, Laptops & Inverters | Vidisha City',
    description: 'Find verified electronics shops in Vidisha, MP for LED TVs, refrigerators, ACs, laptops, and inverters.',
    h1: 'Electronics Shops & Home Appliance Showrooms in Vidisha',
    category: 'Electronics and Mobiles',
    categoryId: 'cat-electronics',
    matchCategoryIds: ['cat-electronics'],
  },
  {
    key: 'furniture',
    path: '/furniture-shops-in-vidisha',
    title: 'Furniture Shops in Vidisha – Sofas, Beds, Almirahs & Decor | Vidisha City',
    description: 'Discover verified furniture shops in Vidisha, MP for wooden beds, sofa sets, wardrobes, mattresses, and decor.',
    h1: 'Furniture Shops & Home Decor Showrooms in Vidisha',
    category: 'Furniture and Home Decor',
    categoryId: 'cat-furniture',
    matchCategoryIds: ['cat-furniture'],
  },
  {
    key: 'restaurants',
    path: '/restaurants-in-vidisha',
    title: 'Restaurants in Vidisha – Best Places to Eat, Pure Veg & Cafes | Vidisha City',
    description: 'Discover verified restaurants and cafes in Vidisha. Explore pure vegetarian thalis, family dining, cafes, and sweet shops.',
    h1: 'Restaurants and Cafes in Vidisha, Madhya Pradesh',
    category: 'Restaurants and Cafes',
    categoryId: 'cat-restaurants',
    matchCategoryIds: ['cat-restaurants'],
  },
  {
    key: 'hotels',
    path: '/hotels-in-vidisha',
    title: 'Hotels in Vidisha – Lodges, AC Rooms & Resorts | Vidisha City',
    description: 'Find verified hotels and lodges in Vidisha, MP near Vidisha Railway Station & Sanchi Road with contact details.',
    h1: 'Hotels, Lodges and Resorts in Vidisha, Madhya Pradesh',
    category: 'Hotels and Resorts',
    categoryId: 'cat-hotels',
    matchCategoryIds: ['cat-hotels'],
  },
  {
    key: 'doctors',
    path: '/doctors-in-vidisha',
    title: 'Doctors in Vidisha – Physicians, Dentists & Clinics | Vidisha City',
    description: 'Find verified doctors in Vidisha, MP including general physicians, dentists, pediatricians, and specialists.',
    h1: 'Doctors, Dentists and Specialist Clinics in Vidisha',
    category: 'Doctors and Dentists',
    categoryId: 'cat-doctors',
    matchCategoryIds: ['cat-doctors'],
  },
  {
    key: 'hospitals',
    path: '/hospitals-in-vidisha',
    title: 'Hospitals in Vidisha – Clinics, Nursing Homes & Diagnostics | Vidisha City',
    description: 'Find verified hospitals, nursing homes, maternity centres, and pathology labs in Vidisha, MP.',
    h1: 'Hospitals, Nursing Homes & Diagnostic Clinics in Vidisha',
    category: 'Hospitals and Clinics',
    categoryId: 'cat-hospitals',
    matchCategoryIds: ['cat-hospitals'],
  },
  {
    key: 'coaching',
    path: '/coaching-in-vidisha',
    title: 'Coaching in Vidisha – MPPSC, UPSC, SSC, JEE & NEET Prep | Vidisha City',
    description: 'Find verified coaching institutes in Vidisha, MP for MPPSC, SSC, Banking, IIT-JEE, NEET, and school exams.',
    h1: 'Coaching Institutes & Academic Centres in Vidisha',
    category: 'Coaching Centres',
    categoryId: 'cat-coaching',
    matchCategoryIds: ['cat-coaching'],
  },
  {
    key: 'gyms',
    path: '/gyms-in-vidisha',
    title: 'Gyms in Vidisha – Fitness Clubs, Workout & Yoga Centres | Vidisha City',
    description: 'Discover verified gyms and fitness centres in Vidisha, MP with workout equipment, trainers, and yoga sessions.',
    h1: 'Gyms, Fitness Clubs & Yoga Centres in Vidisha',
    category: 'Gyms and Fitness',
    categoryId: 'cat-gyms',
    matchCategoryIds: ['cat-gyms'],
  },
  {
    key: 'repairServices',
    path: '/repair-services-in-vidisha',
    title: 'Repair Services in Vidisha – Electricians, Plumbers, AC & Bike Repair | Vidisha City',
    description: 'Find verified repair services in Vidisha, MP including electricians, plumbers, AC technicians, and bike mechanics.',
    h1: 'Repair Services & Technicians in Vidisha, Madhya Pradesh',
    category: 'Repair Services',
    categoryId: 'cat-home-repair',
    matchCategoryIds: ['cat-home-repair', 'cat-bike-repair'],
    matchKeywords: ['repair', 'electrician', 'plumber', 'technician', 'mechanic'],
  },
];

function matchesKeywordWordBoundary(haystack, keyword) {
  const escaped = String(keyword || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&').trim();
  if (!escaped) return false;
  return new RegExp(`\\b${escaped}\\b`, 'i').test(haystack);
}

function matchSEOPageBusinesses(page, publishedBusinesses) {
  if (page.matchAllPublished) return publishedBusinesses;
  const catIds = new Set([page.categoryId, ...(page.matchCategoryIds || [])].filter(Boolean));
  const keywords = page.matchKeywords || [];

  return publishedBusinesses.filter((biz) => {
    const hay = [biz.name, biz.categoryName, biz.subcategory, biz.description, ...(biz.services || [])].join(' ');
    if (catIds.has(biz.categoryId)) {
      if (page.key === 'mobiles' && biz.categoryId === 'cat-electronics') {
        return keywords.some((kw) => matchesKeywordWordBoundary(hay, kw));
      }
      if (page.key === 'medicalStores' && (biz.categoryId === 'cat-hospitals' || biz.categoryId === 'cat-doctors')) {
        return keywords.some((kw) => matchesKeywordWordBoundary(hay, kw));
      }
      return true;
    }
    if (keywords.length > 0) {
      return keywords.some((kw) => matchesKeywordWordBoundary(hay, kw));
    }
    return false;
  });
}

function generateSitemap({ businesses, categories, localities }) {
  const urls = [];
  const seen = new Set();

  function add(loc, priority, changefreq, lastmod = TODAY) {
    if (!seen.has(loc)) {
      seen.add(loc);
      urls.push({ loc, priority, changefreq, lastmod });
    }
  }

  add(`${SITE_URL}/`, '1.0', 'daily');
  add(`${SITE_URL}/categories`, '0.8', 'weekly');
  add(`${SITE_URL}/localities`, '0.8', 'weekly');

  SEO_LANDING_PAGES.forEach((p) => {
    const matched = matchSEOPageBusinesses(p, businesses);
    if (matched.length > 0) {
      add(`${SITE_URL}${p.path}`, '0.9', 'daily');
    }
  });

  categories
    .filter((c) => c && c.isActive !== false && c.slug)
    .forEach((c) => {
      const hasBiz = businesses.some((b) => b.categoryId === c.id);
      if (hasBiz) {
        const canonicalPath = CATEGORY_TO_SEO_PATH[c.id] || `/category/${c.slug}`;
        add(`${SITE_URL}${canonicalPath}`, '0.8', 'weekly');
      }
    });

  localities
    .filter((l) => l && l.isActive !== false)
    .forEach((l) => {
      const hasBiz = businesses.some((b) => localityMatches(b.locality, l.name) || localityMatches(b.locality, l.slug));
      if (hasBiz) {
        add(`${SITE_URL}/locality/${l.slug || toSlug(l.name)}`, '0.8', 'weekly');
      }
    });

  add(`${SITE_URL}/offers`, '0.8', 'daily');
  add(`${SITE_URL}/list-your-business`, '0.7', 'monthly');
  add(`${SITE_URL}/pricing`, '0.7', 'monthly');
  add(`${SITE_URL}/advertise`, '0.7', 'monthly');

  businesses.forEach((b) => {
    const slug = (b.slug || b.id || '').trim();
    if (slug) {
      const lastmod = b.updatedAt ? String(b.updatedAt).split('T')[0] : TODAY;
      add(`${SITE_URL}/business/${slug}`, '0.8', 'weekly', lastmod);
    }
  });

  add(`${SITE_URL}/contact`, '0.4', 'monthly');
  add(`${SITE_URL}/listing-policy`, '0.4', 'monthly');
  add(`${SITE_URL}/privacy`, '0.3', 'monthly');
  add(`${SITE_URL}/terms`, '0.3', 'monthly');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
        xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9 http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd">
${urls
  .map(
    (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;

  fs.writeFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), xml, 'utf8');
  console.log(`[SEO] Generated public/sitemap.xml with ${urls.length} indexable URLs`);

  if (fs.existsSync(DIST_DIR)) {
    fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), xml, 'utf8');
    console.log(`[SEO] Synchronized dist/sitemap.xml`);
  }
}

function generateRobotsTxt() {
  const robots = `User-agent: *
Allow: /
Allow: /favicon.png
Allow: /favicon.ico
Disallow: /admin
Disallow: /admin/*
Disallow: /search

User-agent: Googlebot
Allow: /
Allow: /favicon.png
Allow: /favicon.ico
Disallow: /admin
Disallow: /admin/*
Disallow: /search

User-agent: Googlebot-Image
Allow: /
Allow: /favicon.png
Allow: /favicon.ico
Disallow: /admin
Disallow: /admin/*

# Host
Host: ${SITE_URL}

# Sitemap
Sitemap: ${SITE_URL}/sitemap.xml
`;

  fs.writeFileSync(path.join(PUBLIC_DIR, 'robots.txt'), robots, 'utf8');
  if (fs.existsSync(DIST_DIR)) {
    fs.writeFileSync(path.join(DIST_DIR, 'robots.txt'), robots, 'utf8');
  }
  console.log('[SEO] Generated robots.txt');
}

function prerenderPages({ businesses, categories, localities }) {
  const templatePath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(templatePath)) {
    console.log('[SEO] dist/index.html not found, skipping prerender. Run Vite build first.');
    return;
  }

  let rawTemplate = fs.readFileSync(templatePath, 'utf8');
  // Clean placeholder or empty verification tag unless explicitly configured
  if (GSC_VERIFICATION && GSC_VERIFICATION !== '%VITE_GOOGLE_SITE_VERIFICATION%') {
    rawTemplate = rawTemplate
      .replace('%VITE_GOOGLE_SITE_VERIFICATION%', escapeHtml(GSC_VERIFICATION))
      .replace(/<meta\s+name="google-site-verification"\s+content=""\s*\/?>/gi, `<meta name="google-site-verification" content="${escapeHtml(GSC_VERIFICATION)}" />`);
  } else {
    rawTemplate = rawTemplate.replace(
      /\s*<meta\s+name="google-site-verification"\s+content="(?:%VITE_GOOGLE_SITE_VERIFICATION%)?"\s*\/?>/gi,
      ''
    );
  }
  fs.writeFileSync(templatePath, rawTemplate, 'utf8');

  const baseTemplate = rawTemplate
    .replace(/<script type="application\/ld\+json" id="seo-prerender-data">[\s\S]*?<\/script>/gi, '')
    .replace(/<div id="root">[\s\S]*?<\/div>/i, '<div id="root"></div>');

  let renderedCount = 0;

  function renderPage({ relativePath, canonicalPath, title, description, h1, bodyContent, structuredData, noIndex = false }) {
    const cleanRel = relativePath === '/' ? '/' : relativePath.replace(/^\/+/, '');
    const targetDir = cleanRel === '/' ? DIST_DIR : path.join(DIST_DIR, cleanRel);
    fs.mkdirSync(targetDir, { recursive: true });
    const targetFile = cleanRel === '/' ? path.join(DIST_DIR, 'index.html') : path.join(targetDir, 'index.html');

    const effectiveCanonicalPath = canonicalPath || (relativePath === '/' ? '' : relativePath);
    const canonicalUrl = `${SITE_URL}${effectiveCanonicalPath === '/' ? '/' : effectiveCanonicalPath}`;
    const robotsValue = noIndex
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

    let html = baseTemplate;
    html = html.replace(/<title>.*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
    html = html.replace(
      /<meta\s+name="description"\s+content=".*?"\s*\/?>/i,
      `<meta name="description" content="${escapeHtml(description)}" />`
    );
    html = html.replace(
      /<meta\s+name="robots"\s+content=".*?"\s*\/?>/i,
      `<meta name="robots" content="${robotsValue}" />`
    );

    if (html.includes('<link rel="canonical"')) {
      html = html.replace(
        /<link\s+rel="canonical"\s+href=".*?"\s*\/?>/i,
        `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`
      );
    } else {
      html = html.replace('</head>', `  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />\n</head>`);
    }

    html = html.replace(/<meta\s+property="og:title"\s+content=".*?"\s*\/?>/i, `<meta property="og:title" content="${escapeHtml(title)}" />`);
    html = html.replace(/<meta\s+property="og:description"\s+content=".*?"\s*\/?>/i, `<meta property="og:description" content="${escapeHtml(description)}" />`);
    html = html.replace(/<meta\s+property="og:url"\s+content=".*?"\s*\/?>/i, `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`);
    html = html.replace(/<meta\s+name="twitter:title"\s+content=".*?"\s*\/?>/i, `<meta name="twitter:title" content="${escapeHtml(title)}" />`);
    html = html.replace(/<meta\s+name="twitter:description"\s+content=".*?"\s*\/?>/i, `<meta name="twitter:description" content="${escapeHtml(description)}" />`);

    if (structuredData) {
      const script = `<script type="application/ld+json" id="seo-prerender-data">\n${JSON.stringify(structuredData, null, 2)}\n</script>`;
      html = html.replace('</head>', `${script}\n</head>`);
    }

    const prerenderMarkup = `
      <div id="prerender-seo-content" style="display:contents">
        <header style="max-width:1200px;margin:20px auto;padding:10px 20px;">
          <h1 style="font-size:28px;color:#d4a831;margin-bottom:10px;">${escapeHtml(h1 || title)}</h1>
          <p style="font-size:15px;color:#d4d4d8;line-height:1.6;">${escapeHtml(description)}</p>
        </header>
        <main style="max-width:1200px;margin:20px auto;padding:10px 20px;">
          ${bodyContent || ''}
        </main>
      </div>
    `;

    html = html.replace('<div id="root"></div>', `<div id="root">${prerenderMarkup}</div>`);
    fs.writeFileSync(targetFile, html, 'utf8');
    renderedCount++;
  }

  // 1. Homepage
  renderPage({
    relativePath: '/',
    canonicalPath: '/',
    title: 'Vidisha City – Discover Local Businesses in Vidisha, Madhya Pradesh',
    description: 'Discover verified local shops, businesses, restaurants, doctors, and services across Vidisha, Madhya Pradesh.',
    h1: 'Discover Local Businesses in Vidisha, Madhya Pradesh',
    bodyContent: `
      <section>
        <h2>Popular Searches in Vidisha</h2>
        <ul>
          ${SEO_LANDING_PAGES.map((p) => `<li><a href="${p.path}">${escapeHtml(p.h1)}</a></li>`).join('')}
        </ul>
      </section>
      <section>
        <h2>Browse by Vidisha Locality</h2>
        <ul>
          ${localities.map((l) => `<li><a href="/locality/${l.slug}">${escapeHtml(l.name)}, Vidisha</a></li>`).join('')}
        </ul>
      </section>
      <section>
        <h2>Business Categories in Vidisha</h2>
        <ul>
          ${categories.filter((c) => c.isActive !== false).map((c) => `<li><a href="${CATEGORY_TO_SEO_PATH[c.id] || `/category/${c.slug}`}">${escapeHtml(c.name)} in Vidisha</a></li>`).join('')}
        </ul>
      </section>
    `,
  });

  // 2. SEO High-Intent Landing Pages
  SEO_LANDING_PAGES.forEach((page) => {
    const matchingBiz = matchSEOPageBusinesses(page, businesses);
    renderPage({
      relativePath: page.path,
      title: page.title,
      description: page.description,
      h1: page.h1,
      noIndex: matchingBiz.length === 0,
      structuredData: {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: page.h1,
        itemListElement: matchingBiz.map((b, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: b.name,
          url: `${SITE_URL}/business/${b.slug || b.id}`,
        })),
      },
      bodyContent: `
        <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/categories">Categories</a> / ${escapeHtml(page.category)}</nav>
        <article>
          <h2>Verified ${escapeHtml(page.category)} in Vidisha</h2>
          <ul>
            ${matchingBiz.map((b) => `<li><a href="/business/${b.slug || b.id}">${escapeHtml(b.name)}</a> – ${escapeHtml(b.address)}, ${escapeHtml(b.locality)}</li>`).join('')}
          </ul>
          <h3>Explore Localities in Vidisha</h3>
          <ul>
            ${CORE_LOCALITIES.map((l) => `<li><a href="/locality/${l.slug}">${escapeHtml(l.name)}</a></li>`).join('')}
          </ul>
        </article>
      `,
    });
  });

  // 3. Categories Index & Localities Index
  renderPage({
    relativePath: '/categories',
    title: 'All Business Categories in Vidisha | Vidisha City Directory',
    description: 'Browse all local business categories in Vidisha, MP. From restaurants, hotels, and doctors to mobile shops, grocery stores, and repair services.',
    h1: 'All Business & Service Categories in Vidisha',
    bodyContent: `<ul>${categories.filter((c) => c.isActive !== false).map((c) => `<li><a href="${CATEGORY_TO_SEO_PATH[c.id] || `/category/${c.slug}`}">${escapeHtml(c.name)}</a></li>`).join('')}</ul>`,
  });

  renderPage({
    relativePath: '/localities',
    title: 'Vidisha Localities & Market Areas – Local Business Directory | Vidisha City',
    description: 'Explore shops and businesses by locality in Vidisha including Station Road, Durga Nagar, Khariphatak, Madhavganj, Tilak Chowk, Bada Bazar, and Civil Lines.',
    h1: 'Explore Businesses by Locality in Vidisha',
    bodyContent: `<ul>${localities.map((l) => `<li><a href="/locality/${l.slug}">${escapeHtml(l.name)}, Vidisha</a></li>`).join('')}</ul>`,
  });

  // 4. Individual Category Pages
  categories
    .filter((c) => c && c.isActive !== false && c.slug)
    .forEach((cat) => {
      const matchingBiz = businesses.filter((b) => b.categoryId === cat.id);
      const canonicalPath = CATEGORY_TO_SEO_PATH[cat.id] || `/category/${cat.slug}`;
      renderPage({
        relativePath: `/category/${cat.slug}`,
        canonicalPath,
        title: cat.seoTitle || `${cat.name} in Vidisha – Verified Listings & Contacts | Vidisha City`,
        description: cat.seoDescription || `Find verified ${cat.name.toLowerCase()} in Vidisha, Madhya Pradesh. View addresses, phone numbers, and directions.`,
        h1: cat.h1 || `${cat.name} in Vidisha, Madhya Pradesh`,
        noIndex: matchingBiz.length === 0,
        bodyContent: `
          <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/categories">Categories</a> / ${escapeHtml(cat.name)}</nav>
          <p>${escapeHtml(cat.seoIntro || cat.description || '')}</p>
          <ul>${matchingBiz.map((b) => `<li><a href="/business/${b.slug || b.id}">${escapeHtml(b.name)}</a> – ${escapeHtml(b.locality)}</li>`).join('')}</ul>
        `,
      });
    });

  // 5. Locality Pages
  localities
    .filter((l) => l && l.isActive !== false)
    .forEach((loc) => {
      const slug = loc.slug || toSlug(loc.name);
      const matchingBiz = businesses.filter((b) => localityMatches(b.locality, loc.name) || localityMatches(b.locality, slug));
      renderPage({
        relativePath: `/locality/${slug}`,
        title: loc.seoTitle || `${loc.name} Vidisha – Verified Shops & Businesses | Vidisha City`,
        description: loc.seoDescription || loc.description || `Discover verified shops and businesses in ${loc.name}, Vidisha, Madhya Pradesh.`,
        h1: loc.h1 || `Shops & Businesses in ${loc.name}, Vidisha`,
        noIndex: matchingBiz.length === 0,
        bodyContent: `
          <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/localities">Localities</a> / ${escapeHtml(loc.name)}</nav>
          <p>${escapeHtml(loc.seoIntro || loc.description || '')}</p>
          <ul>${matchingBiz.map((b) => `<li><a href="/business/${b.slug || b.id}">${escapeHtml(b.name)}</a> – ${escapeHtml(b.categoryName)}</li>`).join('')}</ul>
        `,
      });
    });

  // 6. Individual Published Business Pages
  businesses.forEach((biz) => {
    const slug = (biz.slug || biz.id || '').trim();
    if (!slug) return;
    const bizUrl = `${SITE_URL}/business/${slug}`;
    const locSlug = toSlug(biz.locality || 'vidisha');
    const catPath = CATEGORY_TO_SEO_PATH[biz.categoryId] || `/category/${biz.categorySlug || 'categories'}`;

    const schema = {
      '@context': 'https://schema.org',
      '@type': 'LocalBusiness',
      name: biz.name,
      description: biz.description,
      url: bizUrl,
      telephone: biz.phone || biz.whatsapp || undefined,
      image: biz.coverImageUrl || (biz.gallery && biz.gallery[0]) || `${SITE_URL}/logo.png`,
      address: {
        '@type': 'PostalAddress',
        streetAddress: biz.address || 'Vidisha',
        addressLocality: biz.locality || 'Vidisha',
        addressRegion: 'Madhya Pradesh',
        postalCode: '464001',
        addressCountry: 'IN',
      },
      ...(biz.mapUrl ? { hasMap: biz.mapUrl } : {}),
    };

    renderPage({
      relativePath: `/business/${slug}`,
      title: biz.seoTitle || `${biz.name} – ${biz.categoryName} in ${biz.locality || 'Vidisha'} | Vidisha City`,
      description: biz.seoDescription || `${biz.name} located in ${biz.locality || 'Vidisha'}, Madhya Pradesh. ${String(biz.description || '').slice(0, 140)}`,
      h1: `${biz.name} – ${biz.categoryName} in Vidisha`,
      structuredData: schema,
      bodyContent: `
        <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="${catPath}">${escapeHtml(biz.categoryName)}</a> / <a href="/locality/${locSlug}">${escapeHtml(biz.locality || 'Vidisha')}</a> / ${escapeHtml(biz.name)}</nav>
        <article>
          <p>${escapeHtml(biz.description || '')}</p>
          <p><strong>Address:</strong> ${escapeHtml(biz.address || '')}, ${escapeHtml(biz.locality || 'Vidisha')}, Madhya Pradesh</p>
          ${biz.phone ? `<p><strong>Phone:</strong> ${escapeHtml(biz.phone)}</p>` : ''}
          ${typeof biz.openingHours === 'string' ? `<p><strong>Hours:</strong> ${escapeHtml(biz.openingHours)}</p>` : ''}
          ${Array.isArray(biz.services) && biz.services.length ? `<p><strong>Services:</strong> ${escapeHtml(biz.services.join(', '))}</p>` : ''}
        </article>
      `,
    });
  });

  console.log(`[SEO] Pre-rendered ${renderedCount} static HTML snapshots in dist/!`);
}

async function run() {
  console.log(`[SEO] Fetching published directory data from Firestore (${FIREBASE_PROJECT_ID})...`);
  const [rawBusinesses, rawCategories, rawLocalities] = await Promise.all([
    fetchFirestoreCollection('businesses'),
    fetchFirestoreCollection('categories'),
    fetchFirestoreCollection('localities'),
  ]);

  const now = new Date();
  const publishedBusinesses = rawBusinesses.filter((b) => isBusinessPublished(b, now));

  // Merge default categories with live Firestore categories
  const catMap = new Map();
  DEFAULT_CATEGORIES.forEach((c) => catMap.set(c.id, c));
  rawCategories.forEach((c) => {
    catMap.set(c.id, { ...catMap.get(c.id), ...c });
  });
  const categories = Array.from(catMap.values());

  // Merge core localities with live Firestore localities
  const locMap = new Map();
  CORE_LOCALITIES.forEach((l) => locMap.set(l.slug, l));
  rawLocalities.forEach((l) => {
    const slug = l.slug || toSlug(l.name);
    if (slug && l.name) {
      locMap.set(slug, { ...locMap.get(slug), ...l, slug });
    }
  });
  const localities = Array.from(locMap.values());

  console.log(`[SEO] Found ${publishedBusinesses.length} published businesses, ${categories.length} categories, ${localities.length} localities.`);

  generateSitemap({ businesses: publishedBusinesses, categories, localities });
  generateRobotsTxt();
  prerenderPages({ businesses: publishedBusinesses, categories, localities });
  console.log('[SEO] Automated SEO Build Generation Finished Successfully.');
}

run().catch((err) => {
  console.error('[SEO] Fatal error during SEO generation:', err);
  process.exit(1);
});
