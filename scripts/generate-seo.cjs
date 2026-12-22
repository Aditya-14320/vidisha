/**
 * Production SEO, Dynamic Sitemap & Static Prerendering Script for VIDISHACITY BUSINESS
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
  if (biz.isPublished === false) return false;
  if (biz.subscriptionStatus === 'inactive' || biz.subscriptionStatus === 'expired') return false;

  const pkg = String(biz.planId || biz.packageId || '').trim().toLowerCase();
  const isPaid = biz.paymentStatus === 'paid';
  const parseExp = (raw) => {
    if (!raw) return null;
    const s = String(raw).trim();
    if (!s) return null;
    const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T23:59:59.999Z` : s);
    return Number.isNaN(d.getTime()) ? null : d;
  };

  // Legacy permanent Standard Lifetime / Complete records
  const isLegacyStd = pkg === 'complete' || pkg === 'standard_lifetime' || pkg === 'free';
  let isLegacyStdValid = false;
  if (isLegacyStd && isPaid) {
    const d = parseExp(biz.listingExpiresAt);
    isLegacyStdValid = !d || d >= now;
  }
  const hasStandardLifetime = biz.hasStandardLifetime === true || isLegacyStdValid;

  // Restored Basic Listing (3/6/12 calendar months or legacy basic with no expiry)
  let hasActiveBasic = false;
  if (pkg === 'basic' && isPaid && biz.paymentStatus !== 'expired') {
    const d = parseExp(biz.listingExpiresAt);
    hasActiveBasic = !d || d >= now;
  }

  // Priority / legacy Premium Listing
  const isPriorityPkg =
    pkg === 'priority' || pkg === 'premium_monthly' || pkg === 'premium_yearly' || pkg === 'premium';
  const rawPremiumExpiry = biz.listingExpiresAt || biz.premiumExpiresAt;
  let hasActivePremium = false;
  if ((isPriorityPkg || biz.premiumStatus === 'active') && biz.premiumStatus !== 'expired' && biz.paymentStatus !== 'expired') {
    const exp = parseExp(rawPremiumExpiry);
    if (exp && exp >= now && (isPaid || biz.premiumStatus === 'active' || biz.hasStandardLifetime === true)) {
      hasActivePremium = true;
    }
  }

  return hasActivePremium || hasActiveBasic || hasStandardLifetime;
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

function fetchFirestorePage(collectionName, pageToken) {
  return new Promise((resolve) => {
    const tokenParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/${collectionName}?pageSize=500${tokenParam}`;
    const req = https.get(url, { timeout: 8000 }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        resolve({ docs: [], nextPageToken: null, error: `HTTP ${res.statusCode}` });
        return;
      }
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(raw);
          const docs = Array.isArray(parsed.documents) ? parsed.documents.map(decodeFirestoreDoc) : [];
          resolve({ docs, nextPageToken: parsed.nextPageToken || null, error: null });
        } catch (err) {
          resolve({ docs: [], nextPageToken: null, error: err?.message || 'JSON parse error' });
        }
      });
    });
    req.on('error', (err) => resolve({ docs: [], nextPageToken: null, error: err?.message || 'Network error' }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ docs: [], nextPageToken: null, error: 'Timeout' });
    });
  });
}

function runApprovedBusinessesQuery() {
  return new Promise((resolve) => {
    const body = JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'businesses' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'approvalStatus' },
            op: 'EQUAL',
            value: { stringValue: 'approved' },
          },
        },
      },
    });
    const req = https.request(
      {
        hostname: 'firestore.googleapis.com',
        path: `/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents:runQuery`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
        },
        timeout: 10000,
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          resolve({ docs: [], error: `HTTP ${res.statusCode}` });
          return;
        }
        let raw = '';
        res.on('data', (chunk) => { raw += chunk; });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(raw);
            const docs = Array.isArray(parsed)
              ? parsed.filter((row) => row && row.document).map((row) => decodeFirestoreDoc(row.document))
              : [];
            resolve({ docs, error: null });
          } catch (err) {
            resolve({ docs: [], error: err?.message || 'JSON parse error' });
          }
        });
      }
    );
    req.on('error', (err) => resolve({ docs: [], error: err?.message || 'Network error' }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ docs: [], error: 'Timeout' });
    });
    req.write(body);
    req.end();
  });
}

async function fetchFirestoreCollection(collectionName) {
  if (collectionName === 'businesses') {
    return runApprovedBusinessesQuery();
  }
  const allDocs = [];
  let pageToken = null;
  let error = null;
  do {
    const res = await fetchFirestorePage(collectionName, pageToken);
    if (res.error) {
      error = res.error;
      break;
    }
    allDocs.push(...res.docs);
    pageToken = res.nextPageToken;
  } while (pageToken);
  return { docs: allDocs, error };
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
  { id: 'cat-lawyers', slug: 'lawyers-and-advocates', name: 'Lawyers and Advocates', isActive: true },
];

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

const CORE_LOCALITIES = [
  {
    id: 'loc-station-road',
    name: 'Station Road',
    slug: 'station-road',
    h1: 'Shops & Businesses in Station Road, Vidisha',
    seoTitle: 'Station Road Vidisha – Shops, Restaurants, Hotels & Services | VIDISHACITY BUSINESS',
    seoDescription: 'Explore verified shops, family restaurants, hotels, clinics, mobile stores, and coaching centres on Station Road, Vidisha (MP 464001) with addresses and phone numbers.',
    description: 'Vidisha’s primary commercial thoroughfare near the Railway Junction, hosting hotels, family restaurants, electronics showrooms, clinics, and coaching centres.',
    seoIntro: 'Station Road is one of Vidisha’s busiest commercial corridors connecting Vidisha Railway Station to the heart of the city. Visitors and residents frequent Station Road for family dining, traveler accommodations, mobile and electronics showrooms, medical consultations, and student services.',
    landmarks: ['Vidisha Railway Station', 'Overbridge Chowk', 'Main Bus Stand Road'],
    pincode: '464001',
    isActive: true,
  },
  {
    id: 'loc-durga-nagar',
    name: 'Durga Nagar',
    slug: 'durga-nagar',
    h1: 'Shops & Businesses in Durga Nagar, Vidisha',
    seoTitle: 'Durga Nagar Vidisha – Local Shops, Clinics & Services | VIDISHACITY BUSINESS',
    seoDescription: 'Find verified local shops, grocery stores, medical clinics, fitness gyms, and daily services in Durga Nagar, Vidisha, Madhya Pradesh.',
    description: 'A growing residential and neighborhood market area in Vidisha offering daily groceries, pharmacies, clinics, fitness centres, and household services.',
    seoIntro: 'Durga Nagar serves a large residential community in Vidisha with convenient neighborhood shopping and essential services. From daily grocery needs and pharmacies to fitness gyms, salons, and home repair technicians, Durga Nagar businesses cater to everyday family requirements.',
    landmarks: ['Durga Nagar Chauraha', 'Durga Temple Area', 'Residential Sectors'],
    pincode: '464001',
    isActive: true,
  },
  {
    id: 'loc-khariphatak',
    name: 'Khariphatak',
    slug: 'khariphatak',
    h1: 'Shops & Businesses in Khariphatak, Vidisha',
    seoTitle: 'Khariphatak Vidisha – Shops, Markets & Local Services | VIDISHACITY BUSINESS',
    seoDescription: 'Discover verified shops, eateries, medical stores, hardware, and local businesses in Khariphatak, Vidisha, MP with contact details and directions.',
    description: 'A well-connected commercial and transit hub in Vidisha known for retail shops, eateries, clinics, and essential trade services.',
    seoIntro: 'Khariphatak is a vital transit and market junction in Vidisha connecting major residential neighborhoods and highway routes. Local shoppers visit Khariphatak for retail stores, food outlets, pharmacies, repair workshops, and neighborhood services.',
    landmarks: ['Khariphatak Crossing', 'Khariphatak Road', 'Railway Crossing Market'],
    pincode: '464001',
    isActive: true,
  },
  {
    id: 'loc-madhavganj',
    name: 'Madhavganj',
    slug: 'madhavganj',
    h1: 'Shops & Businesses in Madhavganj, Vidisha',
    seoTitle: 'Madhavganj Vidisha – Shops, Markets, Clothing & Services | VIDISHACITY BUSINESS',
    seoDescription: 'Browse verified businesses, retail shops, clothing stores, electronics dealers, and services in Madhavganj, Vidisha, Madhya Pradesh.',
    description: 'A central Vidisha business district known for established retail stores, textile traders, pharmacies, and neighborhood markets.',
    seoIntro: 'Madhavganj sits at the center of Vidisha’s traditional trade and retail activity. Known for established merchants, clothing and footwear stores, general merchandise, and accessible services, Madhavganj connects shoppers across old and new Vidisha.',
    landmarks: ['Madhavganj Chauraha', 'Central Market Lanes'],
    pincode: '464001',
    isActive: true,
  },
  {
    id: 'loc-tilak-chowk',
    name: 'Tilak Chowk',
    slug: 'tilak-chowk',
    h1: 'Shops & Businesses in Tilak Chowk, Vidisha',
    seoTitle: 'Tilak Chowk Vidisha – Shops, Hardware, Retail & Services | VIDISHACITY BUSINESS',
    seoDescription: 'Find verified shops, retail showrooms, hardware, mobile dealers, and local businesses at Tilak Chowk, Vidisha (MP 464001).',
    description: 'A prominent landmark square and retail market in Vidisha featuring established merchants, hardware, clothing, and specialty stores.',
    seoIntro: 'Tilak Chowk is one of Vidisha’s historic market squares, bustling with retail shoppers throughout the day. The area houses longtime family-run shops, garment merchants, electronics outlets, sweets, and trade suppliers.',
    landmarks: ['Tilak Chowk Square', 'Main Bazaar Link Road'],
    pincode: '464001',
    isActive: true,
  },
  {
    id: 'loc-bada-bazar',
    name: 'Bada Bazar',
    slug: 'bada-bazar',
    h1: 'Shops & Businesses in Bada Bazar, Vidisha',
    seoTitle: 'Bada Bazar Vidisha – Clothing, Jewelry, Sweets & Wholesale Shops | VIDISHACITY BUSINESS',
    seoDescription: 'Explore Bada Bazar, Vidisha’s historic shopping market for sarees, bridal wear, jewelry, sweets, groceries, and household goods with verified business contacts.',
    description: 'Vidisha’s iconic traditional shopping hub famous for Chanderi sarees, bridal wear, jewelry, festive sweets, and wholesale markets.',
    seoIntro: 'Bada Bazar is the historic commercial heart of Vidisha. Known across the district for wedding shopping, Chanderi and traditional sarees, gold and silver jewelers, festive mithai, and household wholesale markets, Bada Bazar attracts shoppers from across Vidisha district.',
    landmarks: ['Bada Bazar Main Market', 'Sarafa Market', 'Kapda Market'],
    pincode: '464001',
    isActive: true,
  },
  {
    id: 'loc-civil-lines',
    name: 'Civil Lines',
    slug: 'civil-lines',
    h1: 'Shops & Businesses in Civil Lines, Vidisha',
    seoTitle: 'Civil Lines Vidisha – Clinics, Hotels, Cafes, Gyms & Services | VIDISHACITY BUSINESS',
    seoDescription: 'Discover verified doctors, hotels, cafes, fitness gyms, coaching centres, and businesses in Civil Lines, Vidisha, Madhya Pradesh.',
    description: 'A well-planned administrative and commercial locality in Vidisha featuring hotels, healthcare clinics, cafes, gyms, and professional services.',
    seoIntro: 'Civil Lines is Vidisha’s prominent administrative and upscale residential-commercial zone located close to district offices and major roads. It is preferred for comfortable hotels, modern cafes, medical clinics, fitness studios, and professional offices.',
    landmarks: ['Collectorate Area', 'District Court Road', 'Civil Lines Main Road'],
    pincode: '464001',
    isActive: true,
  },
];

const SUPPLEMENTAL_LOCALITY_INFO = {
  sherpura: {
    description: 'A residential and local service neighborhood in Vidisha with grocery stores, clinics, and neighborhood shops.',
    landmarks: ['Sherpura Main Road'],
  },
  'sanchi-road': {
    description: 'Major highway corridor connecting Vidisha toward UNESCO World Heritage Sanchi Stupa, hosting hotels, showrooms, and dining.',
    landmarks: ['Sanchi Stupa Highway', 'Bypass Junction'],
  },
  'ahmedpur-road': {
    description: 'Growing commercial and residential stretch in Vidisha with cafes, fitness centres, and retail outlets.',
    landmarks: ['Ahmedpur Chauraha'],
  },
  'neem-tal': {
    description: 'Central Vidisha locality near historic landmarks, schools, and local service establishments.',
    landmarks: ['Neem Tal Park Area'],
  },
  'venkatesh-market': {
    description: 'Focused retail and shopping complex area in Vidisha offering electronics, garments, and specialty stores.',
    landmarks: ['Venkatesh Shopping Complex'],
  },
  'collectorate-circle': {
    description: 'Administrative center of Vidisha surrounded by hotels, stationery, legal services, and restaurants.',
    landmarks: ['District Collectorate Office'],
  },
  'shastri-nagar': {
    description: 'Prominent medical and residential hub in Vidisha known for specialist clinics, diagnostic labs, and pharmacies.',
    landmarks: ['Shastri Nagar Medical Hub'],
  },
  'mukharji-nagar': {
    description: 'Education and coaching hub in Vidisha featuring competitive exam institutes, study libraries, and clinics.',
    landmarks: ['Mukharji Nagar Coaching Zone'],
  },
};

const SEO_LANDING_PAGES = [
  {
    key: 'shops',
    path: '/shops-in-vidisha',
    title: 'All Shops & Businesses in Vidisha – Verified Local Directory | VIDISHACITY BUSINESS',
    description: 'Browse all verified shops, showrooms, service providers, clinics, and local businesses in Vidisha, Madhya Pradesh with addresses, hours, and phone numbers.',
    h1: 'All Verified Shops & Businesses in Vidisha, Madhya Pradesh',
    category: 'Shops & Businesses',
    matchAllPublished: true,
    overview: 'VIDISHACITY BUSINESS connects residents and visitors directly with genuine shops and businesses operating across Vidisha, Madhya Pradesh. From traditional market lanes in Bada Bazar, Madhavganj, and Tilak Chowk to modern showrooms and clinics on Station Road and Civil Lines, every published listing includes verified contact details, physical address, and business hours.',
    faqs: [
      { question: 'How can I find shops near my area in Vidisha?', answer: 'Use the locality filter or visit our dedicated locality pages for Station Road, Durga Nagar, Khariphatak, Madhavganj, Tilak Chowk, Bada Bazar, and Civil Lines.' },
      { question: 'How do I add my shop to VIDISHACITY BUSINESS?', answer: 'Business owners in Vidisha can submit their establishment details through the List Your Business page for administrative verification.' },
    ],
  },
  {
    key: 'mobiles',
    path: '/mobile-shops-in-vidisha',
    title: 'Mobile Shops in Vidisha – Smartphones, Accessories & Repair | VIDISHACITY BUSINESS',
    description: 'Find verified mobile shops in Vidisha, MP. Compare smartphone dealers, genuine mobile accessories, screen replacement, and repair shops with addresses and contact numbers.',
    h1: 'Mobile Shops & Smartphone Stores in Vidisha, Madhya Pradesh',
    category: 'Mobile Shops',
    categoryId: 'cat-electronics',
    matchCategoryIds: ['cat-electronics', 'cat-mobiles'],
    matchKeywords: ['mobile', 'smartphone', 'iphone', 'telecom', 'mobile accessories', 'mobile repair', 'phone repair'],
    overview: 'Whether you are buying a new Android or iOS smartphone, looking for genuine chargers and tempered glass, or needing quick mobile screen and battery repair, Vidisha’s mobile dealers offer multi-brand options with local warranty support.',
    faqs: [
      { question: 'Where are the main mobile markets in Vidisha?', answer: 'Station Road, Tilak Chowk, and Madhavganj are the primary hubs for smartphone stores, accessories, and mobile servicing in Vidisha.' },
      { question: 'Do mobile shops in Vidisha offer EMI and exchange?', answer: 'Many authorized smartphone dealers in Vidisha support zero-down-payment EMI schemes and old-phone exchange; contact the store directly for current eligibility.' },
    ],
  },
  {
    key: 'grocery',
    path: '/grocery-shops-in-vidisha',
    title: 'Grocery Shops in Vidisha – Kirana Stores & Supermarkets | VIDISHACITY BUSINESS',
    description: 'Discover verified grocery shops, kirana stores, and supermarkets in Vidisha, MP. Find daily essentials, grains, pulses, spices, and home delivery contacts.',
    h1: 'Grocery Shops, Kirana Stores & Supermarkets in Vidisha',
    category: 'Grocery and Supermarkets',
    categoryId: 'cat-grocery',
    matchCategoryIds: ['cat-grocery'],
    matchKeywords: ['grocery', 'kirana', 'supermarket', 'mart', 'grains', 'provisions', 'ration', 'dairy'],
    overview: 'Vidisha’s grocery ecosystem blends traditional wholesale grain and kirana stores with self-service supermarkets. Shoppers can source Sharbati wheat, pulses, spices, edible oils, packaged foods, and household cleaning supplies across every major locality.',
    faqs: [
      { question: 'Do grocery stores in Vidisha take orders on WhatsApp?', answer: 'Yes, many local kirana stores and supermarkets in Vidisha accept grocery lists via phone call or WhatsApp.' },
      { question: 'Where can I buy wholesale groceries and grains in Vidisha?', answer: 'Bada Bazar and Madhavganj feature established wholesale and semi-wholesale kirana merchants.' },
    ],
  },
  {
    key: 'medicalStores',
    path: '/medical-stores-in-vidisha',
    title: 'Medical Stores in Vidisha – Pharmacies & Chemists | VIDISHACITY BUSINESS',
    description: 'Find verified medical stores, chemist shops, and 24-hour pharmacies in Vidisha, MP with addresses, phone numbers, and nearby clinic locations.',
    h1: 'Medical Stores, Chemists & Pharmacies in Vidisha, Madhya Pradesh',
    category: 'Medical Stores & Pharmacies',
    categoryId: 'cat-medical-stores',
    matchCategoryIds: ['cat-medical-stores', 'cat-medical', 'cat-pharmacy', 'cat-hospitals', 'cat-doctors'],
    matchKeywords: ['medical store', 'pharmacy', 'chemist', 'medicine', 'pharma', 'drug', 'surgical', 'apollo', 'medplus'],
    overview: 'Access to genuine medicines and healthcare essentials is critical for families in Vidisha. Local medical stores supply prescription medicines, generic alternatives, baby care, orthopedic supports, and home health monitoring devices.',
    faqs: [
      { question: 'How can I check if a medicine is in stock at a Vidisha medical store?', answer: 'You can call or send a WhatsApp inquiry directly to the verified pharmacy numbers listed on VIDISHACITY BUSINESS.' },
      { question: 'Where are medical stores located in Vidisha?', answer: 'Chemists operate across Station Road, Civil Lines, Madhavganj, Durga Nagar, Khariphatak, and near hospitals.' },
    ],
  },
  {
    key: 'clothing',
    path: '/clothing-shops-in-vidisha',
    title: 'Clothing Shops in Vidisha – Sarees, Menswear & Bridal Showrooms | VIDISHACITY BUSINESS',
    description: 'Explore clothing shops in Vidisha, MP. Discover saree emporiums, bridal lehengas, menswear showrooms, kids wear, and tailoring boutiques in Bada Bazar & Tilak Chowk.',
    h1: 'Clothing Shops, Saree Showrooms & Fashion Stores in Vidisha',
    category: 'Clothing and Fashion',
    categoryId: 'cat-clothing',
    matchCategoryIds: ['cat-clothing'],
    matchKeywords: ['clothing', 'saree', 'garment', 'fashion', 'bridal', 'kurta', 'menswear', 'kids wear', 'boutique', 'textile'],
    overview: 'Vidisha is a regional destination for textile and wedding apparel shopping, especially renowned for Chanderi and Maheshwari sarees, bridal lehengas, suiting-shirting, and readymade family fashion.',
    faqs: [
      { question: 'Which market in Vidisha is best for sarees and wedding clothes?', answer: 'Bada Bazar and Tilak Chowk are the primary markets in Vidisha for sarees, bridal wear, and wedding textiles.' },
      { question: 'Can I find branded readymade garments in Vidisha?', answer: 'Yes, multi-brand family garment showrooms on Station Road, Madhavganj, and Bada Bazar stock branded menswear, womenswear, and kids clothing.' },
    ],
  },
  {
    key: 'electronics',
    path: '/electronics-shops-in-vidisha',
    title: 'Electronics Shops in Vidisha – Appliances, TVs, Laptops & Inverters | VIDISHACITY BUSINESS',
    description: 'Find verified electronics shops in Vidisha, MP. Compare LED TVs, refrigerators, air conditioners, laptops, inverters, and home appliances with contact numbers.',
    h1: 'Electronics Shops & Home Appliance Showrooms in Vidisha',
    category: 'Electronics and Mobiles',
    categoryId: 'cat-electronics',
    matchCategoryIds: ['cat-electronics'],
    matchKeywords: ['electronics', 'led tv', 'refrigerator', 'washing machine', 'air conditioner', 'laptop', 'inverter'],
    overview: 'Electronics showrooms in Vidisha supply home appliances, personal computing, power backup solutions, and kitchen electronics with manufacturer warranty and local installation support.',
    faqs: [
      { question: 'Do electronics stores in Vidisha provide home delivery and installation?', answer: 'Yes, most appliance showrooms in Vidisha arrange local delivery and coordinate brand technician installation for ACs, TVs, and washing machines.' },
      { question: 'Where can I buy inverters and batteries in Vidisha?', answer: 'Station Road and Madhavganj have dedicated power-backup and electronics dealers stocking inverters and batteries.' },
    ],
  },
  {
    key: 'furniture',
    path: '/furniture-shops-in-vidisha',
    title: 'Furniture Shops in Vidisha – Sofas, Beds, Almirahs & Decor | VIDISHACITY BUSINESS',
    description: 'Discover verified furniture shops in Vidisha, MP. Explore wooden beds, sofa sets, steel almirahs, office furniture, mattresses, and home decor showrooms.',
    h1: 'Furniture Shops & Home Decor Showrooms in Vidisha',
    category: 'Furniture and Home Decor',
    categoryId: 'cat-furniture',
    matchCategoryIds: ['cat-furniture'],
    matchKeywords: ['furniture', 'sofa', 'bed', 'almirah', 'wardrobe', 'mattress', 'dining table', 'office chair', 'wood', 'decor'],
    overview: 'Whether furnishing a new home, upgrading a bedroom, or setting up an office in Vidisha, local furniture showrooms and workshops offer both ready-made and custom-crafted wooden and steel furniture.',
    faqs: [
      { question: 'Can I order custom-sized beds or sofas in Vidisha?', answer: 'Yes, many furniture showrooms and timber workshops in Vidisha accept custom dimensions and fabric/finish selections.' },
      { question: 'Do furniture shops in Vidisha deliver locally?', answer: 'Most showrooms arrange tempo or loader delivery across Vidisha city and nearby tehsils.' },
    ],
  },
  {
    key: 'restaurants',
    path: '/restaurants-in-vidisha',
    title: 'Restaurants in Vidisha – Best Places to Eat, Pure Veg & Cafes | VIDISHACITY BUSINESS',
    description: 'Discover verified restaurants and cafes in Vidisha. Explore pure vegetarian thalis, multi-cuisine family dining, cafes, and sweet shops with addresses and contacts.',
    h1: 'Restaurants and Cafes in Vidisha, Madhya Pradesh',
    category: 'Restaurants and Cafes',
    categoryId: 'cat-restaurants',
    matchCategoryIds: ['cat-restaurants'],
    overview: 'Vidisha has a rich culinary tradition influenced by Malwa and Bundelkhand flavors. The city is well known for pure vegetarian family dining, morning poha-jalebi and kachoris, executive lunch thalis, and festive sweet marts.',
    faqs: [
      { question: 'Are pure vegetarian restaurants available in Vidisha?', answer: 'Yes, most family restaurants and dining halls in Vidisha serve 100% pure vegetarian menus with North Indian, South Indian, and thali options.' },
      { question: 'Where can I find breakfast and sweets in Vidisha?', answer: 'Station Road and Bada Bazar are well-known areas for morning poha-jalebi, samosa-kachori, and traditional sweet shops.' },
    ],
  },
  {
    key: 'hotels',
    path: '/hotels-in-vidisha',
    title: 'Hotels in Vidisha – Lodges, AC Rooms & Resorts | VIDISHACITY BUSINESS',
    description: 'Find verified hotels and lodges in Vidisha, MP. Compare AC rooms, family stays, and banquet lodges near Vidisha Railway Station & Sanchi Road with contact details.',
    h1: 'Hotels, Lodges and Resorts in Vidisha, Madhya Pradesh',
    category: 'Hotels and Resorts',
    categoryId: 'cat-hotels',
    matchCategoryIds: ['cat-hotels'],
    overview: 'Vidisha serves as a convenient gateway for visitors exploring UNESCO World Heritage Sanchi Stupa (9 km away), Udayagiri Caves (5 km away), and the Heliodorus Pillar. Accommodations range from railway station lodges to AC hotels and banquet lawns.',
    faqs: [
      { question: 'Which hotels in Vidisha are near the Railway Station?', answer: 'Several hotels and lodges are located along Station Road within walking or short auto distance of Vidisha Railway Station.' },
      { question: 'Is Vidisha convenient for visiting Sanchi Stupa?', answer: 'Yes, Vidisha is approximately 9 km from Sanchi Stupa and 5 km from Udayagiri Caves with regular transport options.' },
    ],
  },
  {
    key: 'doctors',
    path: '/doctors-in-vidisha',
    title: 'Doctors in Vidisha – Physicians, Dentists & Clinics | VIDISHACITY BUSINESS',
    description: 'Find verified doctors in Vidisha, MP. Search general physicians, dental clinics, pediatricians, gynecologists, and specialists with OPD hours and phone numbers.',
    h1: 'Doctors, Dentists and Specialist Clinics in Vidisha',
    category: 'Doctors and Dentists',
    categoryId: 'cat-doctors',
    matchCategoryIds: ['cat-doctors'],
    overview: 'Vidisha is home to experienced medical practitioners serving residents across the city and district. Residents can locate general physicians, dental clinics, pediatricians, gynecologists, and orthopedic specialists with clear clinic addresses and OPD hours.',
    faqs: [
      { question: 'How do I book an appointment with a doctor in Vidisha?', answer: 'Contact the clinic directly using the phone or WhatsApp number on their VIDISHACITY BUSINESS business profile.' },
      { question: 'Where can I find dental clinics in Vidisha?', answer: 'Dental clinics operate across Station Road, Civil Lines, Durga Nagar, and Madhavganj.' },
    ],
  },
  {
    key: 'hospitals',
    path: '/hospitals-in-vidisha',
    title: 'Hospitals in Vidisha – Clinics, Nursing Homes & Diagnostics | VIDISHACITY BUSINESS',
    description: 'Find verified hospitals, nursing homes, maternity centres, and diagnostic pathology labs in Vidisha, MP with addresses, hours, and emergency contact numbers.',
    h1: 'Hospitals, Nursing Homes & Diagnostic Clinics in Vidisha',
    category: 'Hospitals and Clinics',
    categoryId: 'cat-hospitals',
    matchCategoryIds: ['cat-hospitals'],
    matchKeywords: ['hospital', 'nursing home', 'clinic', 'pathology', 'diagnostic', 'maternity', 'emergency', 'lab'],
    overview: 'Hospitals and nursing homes in Vidisha provide inpatient care, emergency assistance, maternity facilities, surgical departments, and diagnostic pathology services for patients across Vidisha district.',
    faqs: [
      { question: 'Where are major private hospitals and clinics located in Vidisha?', answer: 'Private hospitals, nursing homes, and diagnostic centres are situated across Civil Lines, Station Road, and Shastri Nagar.' },
      { question: 'Can I find pathology labs on VIDISHACITY BUSINESS?', answer: 'Yes, diagnostic centres and clinics listed under Hospitals and Clinics include contact details and timings.' },
    ],
  },
  {
    key: 'coaching',
    path: '/coaching-in-vidisha',
    title: 'Coaching in Vidisha – MPPSC, UPSC, SSC, JEE & NEET Prep | VIDISHACITY BUSINESS',
    description: 'Find verified coaching institutes in Vidisha, MP for MPPSC, SSC, Banking, IIT-JEE, NEET, and school board exam preparation with addresses and batch inquiry numbers.',
    h1: 'Coaching Institutes & Academic Centres in Vidisha',
    category: 'Coaching Centres',
    categoryId: 'cat-coaching',
    matchCategoryIds: ['cat-coaching'],
    overview: 'Coaching centres in Vidisha support students preparing for MPPSC, SSC, Banking, Vyapam, IIT-JEE, NEET, and Class 9–12 board examinations alongside quiet self-study libraries.',
    faqs: [
      { question: 'Which competitive exams do Vidisha coaching centres prepare students for?', answer: 'Institutes in Vidisha offer batches for MPPSC, SSC, Banking, MP Police/Patwari, IIT-JEE, NEET, and school board exams.' },
      { question: 'Do coaching institutes in Vidisha offer demo classes?', answer: 'Many institutes offer introductory or demo sessions; contact the centre directly to check their current schedule.' },
    ],
  },
  {
    key: 'gyms',
    path: '/gyms-in-vidisha',
    title: 'Gyms in Vidisha – Fitness Clubs, Workout & Yoga Centres | VIDISHACITY BUSINESS',
    description: 'Discover verified gyms and fitness centres in Vidisha, MP. Find strength training, cardio equipment, personal trainers, and yoga studios with timings and contacts.',
    h1: 'Gyms, Fitness Clubs & Yoga Centres in Vidisha',
    category: 'Gyms and Fitness',
    categoryId: 'cat-gyms',
    matchCategoryIds: ['cat-gyms'],
    overview: 'Fitness centres and yoga studios in Vidisha provide structured workout floors with strength machines, free weights, treadmills, and trainer supervision for residents of all age groups.',
    faqs: [
      { question: 'Do gyms in Vidisha have morning and evening batches?', answer: 'Yes, most gyms in Vidisha open early in the morning (around 5:30–6:00 AM) and operate through evening hours until 9:00–10:00 PM.' },
      { question: 'Are separate women’s timings or trainers available?', answer: 'Several fitness centres offer dedicated women’s batches or guided training; check directly with the gym via phone or WhatsApp.' },
    ],
  },
  {
    key: 'repairServices',
    path: '/repair-services-in-vidisha',
    title: 'Repair Services in Vidisha – Electricians, Plumbers, AC & Bike Repair | VIDISHACITY BUSINESS',
    description: 'Find verified repair services in Vidisha, MP. Contact electricians, plumbers, AC & fridge technicians, carpenters, appliance repair, and two-wheeler mechanics.',
    h1: 'Repair Services & Technicians in Vidisha, Madhya Pradesh',
    category: 'Repair Services',
    categoryId: 'cat-home-repair',
    matchCategoryIds: ['cat-home-repair', 'cat-bike-repair'],
    matchKeywords: ['repair', 'electrician', 'plumber', 'ac technician', 'carpenter', 'mechanic', 'service center', 'appliance repair', 'painter'],
    overview: 'Finding a reliable technician on time saves hours of hassle. VIDISHACITY BUSINESS lists verified home repair specialists, appliance technicians, electricians, plumbers, and two-wheeler mechanics so you can call or message them directly.',
    faqs: [
      { question: 'Can I book an electrician or plumber for home visits in Vidisha?', answer: 'Yes, most home repair technicians listed on VIDISHACITY BUSINESS provide doorstep visits across Vidisha city localities.' },
      { question: 'Are AC and appliance repair technicians listed here?', answer: 'Yes, you can contact listed AC, refrigerator, and electrical repair technicians directly by phone or WhatsApp.' },
    ],
  },
  {
    key: 'petShops',
    path: '/pet-shops-in-vidisha',
    title: 'Pet Shops in Vidisha – Pet Food, Accessories & Aquarium Supplies | VIDISHACITY BUSINESS',
    description: 'Find verified pet shops in Vidisha, MP. Explore dog food, cat food, pet accessories, aquarium supplies, grooming essentials, and pet care stores with phone numbers.',
    h1: 'Pet Shops & Pet Care Stores in Vidisha, Madhya Pradesh',
    category: 'Pet Shops and Services',
    categoryId: 'cat-pet-shops',
    matchCategoryIds: ['cat-pet-shops'],
    matchKeywords: ['pet', 'pet shop', 'dog food', 'cat food', 'aquarium', 'puppy', 'pet accessories', 'pet care'],
    overview: 'Pet parents in Vidisha can source nutritious dog and cat food, grooming shampoos, collars, toys, and aquarium essentials directly from local pet shops. Every listed store on VIDISHACITY BUSINESS provides verified contact numbers, store address, and opening hours.',
    faqs: [
      { question: 'Where can I buy dog food and pet accessories in Vidisha?', answer: 'Verified pet shops listed on VIDISHACITY BUSINESS stock dog food, cat food, collars, toys, and grooming products across Vidisha.' },
      { question: 'Do pet shops in Vidisha carry aquarium and fish supplies?', answer: 'Yes, local pet and aquarium stores carry fish food, filters, tanks, and care accessories; call the listed store directly to check stock.' },
    ],
  },
  {
    key: 'cafes',
    path: '/cafes-in-vidisha',
    title: 'Cafes in Vidisha – Coffee Shops, Rooftop Cafes & Hangouts | VIDISHACITY BUSINESS',
    description: 'Discover verified cafes in Vidisha, MP. Explore rooftop cafes, specialty coffee, shakes, pizza, and cozy hangout spots across Sanchi Road, Civil Lines & Station Road.',
    h1: 'Cafes, Coffee Shops & Rooftop Hangouts in Vidisha',
    category: 'Cafes & Coffee Houses',
    categoryId: 'cat-restaurants',
    matchCategoryIds: ['cat-cafes', 'cat-restaurants'],
    matchKeywords: ['cafe', 'coffee', 'bistro', 'espresso', 'rooftop cafe', 'tea', 'lounge', 'pizza', 'shakes'],
    overview: 'Vidisha’s cafe culture has grown rapidly around Sanchi Road, Civil Lines, and Station Road. Students, families, and travelers visit local cafes for freshly brewed coffee, cold shakes, wood-fired snacks, rooftop seating, and relaxed group gatherings.',
    faqs: [
      { question: 'Where are the best areas for cafes in Vidisha?', answer: 'Sanchi Road, Shastri Nagar, Civil Lines, and Station Road host popular cafes, bistros, and rooftop dining spots in Vidisha.' },
      { question: 'Do cafes in Vidisha allow birthday or group table reservations?', answer: 'Yes, many cafes in Vidisha accept advance table reservations for small celebrations; contact the cafe directly using the phone or WhatsApp button.' },
    ],
  },
  {
    key: 'realEstate',
    path: '/real-estate-in-vidisha',
    title: 'Real Estate in Vidisha – Property Dealers, Plots & Homes | VIDISHACITY BUSINESS',
    description: 'Find verified real estate agents, property dealers, residential plots, flats, and commercial spaces in Vidisha, MP across Sanchi Road, Durga Nagar & Civil Lines.',
    h1: 'Real Estate Agents, Property Dealers & Plots in Vidisha',
    category: 'Real Estate',
    categoryId: 'cat-real-estate',
    matchCategoryIds: ['cat-real-estate'],
    matchKeywords: ['real estate', 'property', 'property dealer', 'plot', 'flat', 'housing', 'broker', 'builder', 'colonizer'],
    overview: 'Growing residential colonies and commercial corridors in Vidisha—especially along Sanchi Road, Ahmedpur Road, Durga Nagar, and Teela Khedi—drive steady demand for residential plots, independent houses, rental flats, and shop spaces. Verified property dealers help buyers inspect sites and verify documentation.',
    faqs: [
      { question: 'Which areas in Vidisha are popular for residential plots and homes?', answer: 'Sanchi Road, Durga Nagar, Ahmedpur Road, Shastri Nagar, and Teela Khedi are popular residential growth corridors in Vidisha.' },
      { question: 'How can I contact property dealers in Vidisha directly?', answer: 'Use the verified phone or WhatsApp contact options on listed real estate profiles to schedule a site visit without intermediaries.' },
    ],
  },
  {
    key: 'lawyers',
    path: '/lawyers-in-vidisha',
    title: 'Lawyers in Vidisha – Advocates, Legal Advisors & Notary | VIDISHACITY BUSINESS',
    description: 'Find verified lawyers and advocates in Vidisha, MP for civil, criminal, property registry, family law, and tax matters near Vidisha District Court & Civil Lines.',
    h1: 'Lawyers, Advocates & Legal Consultants in Vidisha',
    category: 'Lawyers and Advocates',
    categoryId: 'cat-lawyers',
    matchCategoryIds: ['cat-lawyers'],
    matchKeywords: ['lawyer', 'advocate', 'legal', 'notary', 'district court', 'law firm', 'tax advocate', 'vakil'],
    overview: 'Residents and businesses in Vidisha frequently seek trusted legal counsel for property registry verification, civil disputes, family matters, bail and criminal defense, affidavits, and GST/income tax compliance near the District & Sessions Court in Civil Lines.',
    faqs: [
      { question: 'Where are lawyer chambers located in Vidisha?', answer: 'Most advocates and notary offices operate near the District Court complex in Civil Lines and Collectorate Circle, Vidisha.' },
      { question: 'Can I consult a Vidisha lawyer for property paper verification?', answer: 'Yes, civil and property advocates in Vidisha offer title verification and sale deed drafting services; contact a listed advocate directly to book a review.' },
    ],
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
      if (page.key === 'cafes' && biz.categoryId === 'cat-restaurants') {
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

const STATIC_PAGE_LASTMOD = '2026-12-18';

function toIsoDate(value) {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString().split('T')[0];
}

function getLatestDate(values, fallback = TODAY) {
  let latest = '';
  for (const val of values) {
    const iso = toIsoDate(val);
    if (iso && iso > latest) {
      latest = iso;
    }
  }
  return latest || fallback;
}

function getSchemaTypeForCategory(categoryId, categorySlug) {
  const cat = `${categoryId || ''} ${categorySlug || ''}`.toLowerCase();

  if (cat.includes('bakery') || cat.includes('bakeries')) {
    return 'Bakery';
  }
  if (cat.includes('restaurant') || cat.includes('food')) {
    return 'Restaurant';
  }
  if (cat.includes('cafe') || cat.includes('coffee')) {
    return 'CafeOrCoffeeShop';
  }
  if (cat.includes('hotel') || cat.includes('resort') || cat.includes('lodge')) {
    return 'Hotel';
  }
  if (cat.includes('lawyer') || cat.includes('advocate') || cat.includes('legal')) {
    return 'LegalService';
  }
  if (cat.includes('real-estate') || cat.includes('real estate') || cat.includes('property')) {
    return 'RealEstateAgent';
  }
  if (cat.includes('pet')) {
    return 'PetStore';
  }
  if (cat.includes('medical-store') || cat.includes('pharmacy') || cat.includes('chemist')) {
    return 'Pharmacy';
  }
  if (cat.includes('doctor') || cat.includes('hospital') || cat.includes('clinic') || cat.includes('dentist')) {
    return 'MedicalBusiness';
  }
  if (cat.includes('salon') || cat.includes('beauty') || cat.includes('spa')) {
    return 'HealthAndBeautyBusiness';
  }
  if (cat.includes('gym') || cat.includes('fitness')) {
    return 'ExerciseGym';
  }
  if (cat.includes('school') || cat.includes('coaching') || cat.includes('education')) {
    return 'EducationalOrganization';
  }
  if (cat.includes('grocery') || cat.includes('supermarket')) {
    return 'GroceryStore';
  }
  if (cat.includes('furniture')) {
    return 'FurnitureStore';
  }
  if (cat.includes('clothing') || cat.includes('fashion')) {
    return 'ClothingStore';
  }
  if (cat.includes('mobile')) {
    return 'MobilePhoneStore';
  }
  if (cat.includes('electronics')) {
    return 'ElectronicsStore';
  }
  if (cat.includes('gift') || cat.includes('jewelry') || cat.includes('jewel') || cat.includes('store') || cat.includes('shop')) {
    return 'Store';
  }
  if (cat.includes('repair') || cat.includes('service') || cat.includes('cleaning') || cat.includes('plumb')) {
    return 'HomeAndConstructionBusiness';
  }
  if (cat.includes('bank') || cat.includes('finance') || cat.includes('insurance')) {
    return 'FinancialService';
  }
  if (cat.includes('auto') || cat.includes('car') || cat.includes('bike')) {
    return 'AutomotiveBusiness';
  }

  return 'LocalBusiness';
}

const DAY_NAME_MAP = {
  mon: 'Monday',
  monday: 'Monday',
  tue: 'Tuesday',
  tues: 'Tuesday',
  tuesday: 'Tuesday',
  wed: 'Wednesday',
  wednesday: 'Wednesday',
  thu: 'Thursday',
  thur: 'Thursday',
  thurs: 'Thursday',
  thursday: 'Thursday',
  fri: 'Friday',
  friday: 'Friday',
  sat: 'Saturday',
  saturday: 'Saturday',
  sun: 'Sunday',
  sunday: 'Sunday',
};

const ALL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function to24HourTime(hourStr, minuteStr, meridiem) {
  let hour = parseInt(hourStr, 10);
  const minute = parseInt(minuteStr || '0', 10);
  if (Number.isNaN(hour) || Number.isNaN(minute) || minute < 0 || minute > 59) return null;

  if (meridiem) {
    const m = meridiem.toUpperCase();
    if (hour < 1 || hour > 12) return null;
    if (m === 'AM' && hour === 12) hour = 0;
    if (m === 'PM' && hour !== 12) hour += 12;
  } else if (hour < 0 || hour > 23) {
    return null;
  }

  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function parseOpeningHoursToSpecs(openingHoursStr, weeklyOff) {
  const raw = String(openingHoursStr || '').trim();
  if (!raw) return {};

  if (/^(Mo|Tu|We|Th|Fr|Sa|Su)([-,](Mo|Tu|We|Th|Fr|Sa|Su))*\s+\d{2}:\d{2}-\d{2}:\d{2}$/i.test(raw)) {
    return { openingHours: raw };
  }

  let openDays = [...ALL_DAYS];
  if (weeklyOff && !/^(none|open|all|no|nil|-)/i.test(String(weeklyOff).trim())) {
    const offTokens = String(weeklyOff)
      .toLowerCase()
      .split(/[,/&]+|\s+/)
      .map((t) => DAY_NAME_MAP[t.trim()])
      .filter(Boolean);
    if (offTokens.length > 0 && offTokens.length < ALL_DAYS.length) {
      openDays = ALL_DAYS.filter((d) => !offTokens.includes(d));
    }
  }

  if (/24\s*hours|24x7|24\/7/i.test(raw)) {
    return {
      openingHoursSpecification: [
        {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: openDays,
          opens: '00:00',
          closes: '23:59',
        },
      ],
    };
  }

  const rangeMatch = raw.match(
    /(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?\s*(?:-|–|—|to)\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/i
  );
  if (rangeMatch) {
    const opens = to24HourTime(rangeMatch[1], rangeMatch[2] || '00', rangeMatch[3]);
    const closes = to24HourTime(rangeMatch[4], rangeMatch[5] || '00', rangeMatch[6]);
    if (opens && closes) {
      return {
        openingHoursSpecification: [
          {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: openDays,
            opens,
            closes,
          },
        ],
      };
    }
  }

  return {};
}

function buildLocalBusinessSchema(business) {
  const schemaType = getSchemaTypeForCategory(business.categoryId, business.categorySlug);
  const slugOrId = String(business.slug || business.id || '').trim();
  const businessUrl = `${SITE_URL}/business/${slugOrId}`;

  const verifiedImages = Array.from(
    new Set(
      [business.coverImageUrl, business.logoUrl, ...(Array.isArray(business.gallery) ? business.gallery : [])]
        .map((u) => (typeof u === 'string' ? u.trim() : ''))
        .filter((u) => u.startsWith('http://') || u.startsWith('https://'))
    )
  );

  const phone = String(business.phone || business.whatsapp || '').trim();
  const email = business.email && String(business.email).includes('@') ? String(business.email).trim() : '';
  const rawLocality = String(business.locality || 'Vidisha').trim();
  const addressLocality = /vidisha/i.test(rawLocality) ? rawLocality : `${rawLocality}, Vidisha`;

  const address = {
    '@type': 'PostalAddress',
    addressLocality,
    addressRegion: 'Madhya Pradesh',
    postalCode: '464001',
    addressCountry: 'IN',
  };
  if (business.address && String(business.address).trim()) {
    address.streetAddress = String(business.address).trim();
  }

  const schema = {
    '@context': 'https://schema.org',
    '@type': schemaType,
    '@id': `${businessUrl}#business`,
    name: business.name,
    description: business.description,
    url: businessUrl,
    ...(phone ? { telephone: phone } : {}),
    ...(email ? { email } : {}),
    ...(verifiedImages.length === 1 ? { image: verifiedImages[0] } : verifiedImages.length > 1 ? { image: verifiedImages } : {}),
    address,
    areaServed: {
      '@type': 'City',
      name: 'Vidisha',
      containedInPlace: {
        '@type': 'State',
        name: 'Madhya Pradesh',
      },
    },
  };

  if (
    business.coordinates &&
    typeof business.coordinates.lat === 'number' &&
    typeof business.coordinates.lng === 'number' &&
    Number.isFinite(business.coordinates.lat) &&
    Number.isFinite(business.coordinates.lng) &&
    (business.coordinates.lat !== 0 || business.coordinates.lng !== 0)
  ) {
    schema.geo = {
      '@type': 'GeoCoordinates',
      latitude: business.coordinates.lat,
      longitude: business.coordinates.lng,
    };
  }

  if (business.priceRange && String(business.priceRange).trim()) {
    schema.priceRange = String(business.priceRange).trim();
  }

  if (
    typeof business.rating === 'number' &&
    business.rating > 0 &&
    typeof business.reviewCount === 'number' &&
    business.reviewCount > 0
  ) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: business.rating,
      reviewCount: business.reviewCount,
      bestRating: 5,
      worstRating: 1,
    };
  }

  if (typeof business.openingHours === 'string' && business.openingHours.trim()) {
    const parsedHours = parseOpeningHoursToSpecs(business.openingHours, business.weeklyOff);
    if (parsedHours.openingHours) {
      schema.openingHours = parsedHours.openingHours;
    }
    if (parsedHours.openingHoursSpecification) {
      schema.openingHoursSpecification = parsedHours.openingHoursSpecification;
    }
  } else if (business.openingHours && typeof business.openingHours === 'object') {
    const specs = Object.entries(business.openingHours)
      .filter(([, hrs]) => hrs && !hrs.isClosed && hrs.open && hrs.close)
      .map(([day, hrs]) => ({
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: DAY_NAME_MAP[day.toLowerCase()] || day,
        opens: hrs.open,
        closes: hrs.close,
      }));
    if (specs.length > 0) {
      schema.openingHoursSpecification = specs;
    }
  }

  const sameAsUrls = Array.from(
    new Set(
      [
        business.websiteUrl,
        business.socialLinks && business.socialLinks.facebook,
        business.socialLinks && business.socialLinks.instagram,
        business.socialLinks && business.socialLinks.youtube,
      ]
        .map((u) => (typeof u === 'string' ? u.trim() : ''))
        .filter((u) => u.startsWith('http://') || u.startsWith('https://'))
    )
  );
  if (sameAsUrls.length > 0) {
    schema.sameAs = sameAsUrls;
  }

  const mapUrl = business.mapUrl ? String(business.mapUrl).trim() : '';
  if (mapUrl.startsWith('http://') || mapUrl.startsWith('https://')) {
    schema.hasMap = mapUrl;
  }

  const offerItems = [];
  const seenItemNames = new Set();

  if (Array.isArray(business.catalog) && business.catalog.length > 0) {
    business.catalog.forEach((item) => {
      if (!item || !item.name || !String(item.name).trim()) return;
      const cleanName = String(item.name).trim();
      seenItemNames.add(cleanName.toLowerCase());
      const offer = {
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Product',
          name: cleanName,
          ...(item.description && String(item.description).trim()
            ? { description: String(item.description).trim() }
            : {}),
        },
      };
      if (typeof item.price === 'number' && Number.isFinite(item.price)) {
        offer.price = item.price;
        offer.priceCurrency = 'INR';
      }
      offerItems.push(offer);
    });
  }

  if (Array.isArray(business.services) && business.services.length > 0) {
    business.services.forEach((serviceName) => {
      if (!serviceName || !String(serviceName).trim()) return;
      const cleanName = String(serviceName).trim();
      if (seenItemNames.has(cleanName.toLowerCase())) return;
      seenItemNames.add(cleanName.toLowerCase());
      offerItems.push({
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Service',
          name: cleanName,
        },
      });
    });
  }

  if (offerItems.length > 0) {
    schema.hasOfferCatalog = {
      '@type': 'OfferCatalog',
      name: `${business.name} Products & Services`,
      itemListElement: offerItems,
    };
  }

  return schema;
}

function buildBreadcrumbSchema(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url.startsWith('http') ? item.url : `${SITE_URL}${item.url}`,
    })),
  };
}

function buildItemListSchema(listName, items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: listName,
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      url: item.url.startsWith('http') ? item.url : `${SITE_URL}${item.url}`,
    })),
  };
}

function buildFAQSchema(faqs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

function buildLocalityPageSchema(localityName, pagePath, description, businesses) {
  const fullUrl = `${SITE_URL}${pagePath}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${fullUrl}#webpage`,
        url: fullUrl,
        name: `Businesses in ${localityName}, Vidisha`,
        description,
        about: {
          '@type': 'Place',
          name: `${localityName}, Vidisha`,
          address: {
            '@type': 'PostalAddress',
            addressLocality: `${localityName}, Vidisha`,
            addressRegion: 'Madhya Pradesh',
            postalCode: '464001',
            addressCountry: 'IN',
          },
        },
        inLanguage: 'en-IN',
      },
      {
        '@type': 'ItemList',
        name: `Verified Businesses in ${localityName}, Vidisha`,
        itemListElement: businesses.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.name,
          url: item.url.startsWith('http') ? item.url : `${SITE_URL}${item.url}`,
        })),
      },
    ],
  };
}

function buildGraphSchema(...schemas) {
  const graph = [];
  const seenIds = new Set();

  const pushNode = (node) => {
    if (!node || typeof node !== 'object') return;
    const { '@context': _ignored, ...rest } = node;
    const nodeId = typeof rest['@id'] === 'string' ? rest['@id'].trim() : '';
    if (nodeId) {
      if (seenIds.has(nodeId)) return;
      seenIds.add(nodeId);
    }
    graph.push(rest);
  };

  for (const s of schemas) {
    if (!s) continue;
    if (Array.isArray(s['@graph'])) {
      s['@graph'].forEach(pushNode);
    } else {
      pushNode(s);
    }
  }
  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function generateSitemapXml({ businesses, categories, localities }) {
  const now = new Date();
  const today = now.toISOString().split('T')[0];
  const publishedBusinesses = businesses.filter((b) => isBusinessPublished(b, now));
  const latestSiteDate = getLatestDate(
    publishedBusinesses.map((b) => b.updatedAt || b.lastVerifiedAt || b.createdAt),
    STATIC_PAGE_LASTMOD
  );

  const urls = [];
  const seen = new Set();

  function add(loc, priority, changefreq, lastmod = latestSiteDate) {
    if (!seen.has(loc)) {
      seen.add(loc);
      urls.push({ loc, priority, changefreq, lastmod });
    }
  }

  add(`${SITE_URL}/`, '1.0', 'daily', latestSiteDate);
  add(`${SITE_URL}/categories`, '0.8', 'weekly', latestSiteDate);
  add(`${SITE_URL}/localities`, '0.8', 'weekly', latestSiteDate);

  SEO_LANDING_PAGES.forEach((p) => {
    const matched = matchSEOPageBusinesses(p, publishedBusinesses);
    if (matched.length > 0) {
      const pageLastmod = getLatestDate(
        matched.map((b) => b.updatedAt || b.lastVerifiedAt || b.createdAt),
        latestSiteDate
      );
      add(`${SITE_URL}${p.path}`, '0.9', 'daily', pageLastmod);
    }
  });

  categories
    .filter((c) => c && c.isActive !== false && c.slug)
    .forEach((c) => {
      const matched = publishedBusinesses.filter((b) => b.categoryId === c.id);
      if (matched.length > 0) {
        const canonicalPath = CATEGORY_TO_SEO_PATH[c.id] || `/category/${c.slug}`;
        const catLastmod = getLatestDate(
          [c.updatedAt, ...matched.map((b) => b.updatedAt || b.lastVerifiedAt || b.createdAt)],
          latestSiteDate
        );
        add(`${SITE_URL}${canonicalPath}`, '0.8', 'weekly', catLastmod);
      }
    });

  localities
    .filter((l) => l && l.isActive !== false)
    .forEach((l) => {
      const matched = publishedBusinesses.filter(
        (b) => localityMatches(b.locality, l.name) || localityMatches(b.locality, l.slug)
      );
      if (matched.length > 0) {
        const locLastmod = getLatestDate(
          [l.updatedAt, ...matched.map((b) => b.updatedAt || b.lastVerifiedAt || b.createdAt)],
          latestSiteDate
        );
        add(`${SITE_URL}/locality/${l.slug || toSlug(l.name)}`, '0.8', 'weekly', locLastmod);
      }
    });

  add(`${SITE_URL}/offers`, '0.8', 'daily', latestSiteDate);
  add(`${SITE_URL}/list-your-business`, '0.7', 'monthly', STATIC_PAGE_LASTMOD);
  add(`${SITE_URL}/pricing`, '0.7', 'monthly', STATIC_PAGE_LASTMOD);
  add(`${SITE_URL}/advertise`, '0.7', 'monthly', STATIC_PAGE_LASTMOD);

  publishedBusinesses.forEach((b) => {
    const slug = (b.slug || b.id || '').trim();
    if (slug) {
      const lastmod = toIsoDate(b.updatedAt || b.lastVerifiedAt || b.createdAt) || today;
      add(`${SITE_URL}/business/${slug}`, '0.8', 'weekly', lastmod);
    }
  });

  add(`${SITE_URL}/contact`, '0.4', 'monthly', STATIC_PAGE_LASTMOD);
  add(`${SITE_URL}/listing-policy`, '0.4', 'monthly', STATIC_PAGE_LASTMOD);
  add(`${SITE_URL}/privacy`, '0.3', 'monthly', STATIC_PAGE_LASTMOD);
  add(`${SITE_URL}/terms`, '0.3', 'monthly', STATIC_PAGE_LASTMOD);

  return `<?xml version="1.0" encoding="UTF-8"?>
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
}

function generateSitemap({ businesses, categories, localities, preservePublicOnEmpty = false }) {
  const publicSitemapPath = path.join(PUBLIC_DIR, 'sitemap.xml');
  if (preservePublicOnEmpty && businesses.length === 0 && fs.existsSync(publicSitemapPath)) {
    const existingXml = fs.readFileSync(publicSitemapPath, 'utf8');
    console.warn('[SEO] Firestore unreachable during build; preserving existing public/sitemap.xml.');
    if (fs.existsSync(DIST_DIR)) {
      fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), existingXml, 'utf8');
    }
    return;
  }

  const xml = generateSitemapXml({ businesses, categories, localities });
  const count = (xml.match(/<url>/g) || []).length;

  fs.writeFileSync(publicSitemapPath, xml, 'utf8');
  console.log(`[SEO] Generated public/sitemap.xml with ${count} indexable URLs`);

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
    .replace(/<div id="root">[\s\S]*?(?=\s*<script|\s*<\/body>)/i, '<div id="root"></div>');

  let renderedCount = 0;

  function renderPage({
    relativePath,
    canonicalPath,
    title,
    description,
    h1,
    ogType = 'website',
    ogImage,
    ogImageAlt,
    bodyContent,
    structuredData,
    breadcrumbs,
    noIndex = false,
  }) {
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

    html = html.replace(/<meta\s+property="og:type"\s+content=".*?"\s*\/?>/i, `<meta property="og:type" content="${escapeHtml(ogType)}" />`);
    html = html.replace(/<meta\s+property="og:title"\s+content=".*?"\s*\/?>/i, `<meta property="og:title" content="${escapeHtml(title)}" />`);
    html = html.replace(/<meta\s+property="og:description"\s+content=".*?"\s*\/?>/i, `<meta property="og:description" content="${escapeHtml(description)}" />`);
    html = html.replace(/<meta\s+property="og:url"\s+content=".*?"\s*\/?>/i, `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`);
    html = html.replace(/<meta\s+name="twitter:title"\s+content=".*?"\s*\/?>/i, `<meta name="twitter:title" content="${escapeHtml(title)}" />`);
    html = html.replace(/<meta\s+name="twitter:description"\s+content=".*?"\s*\/?>/i, `<meta name="twitter:description" content="${escapeHtml(description)}" />`);

    if (ogImage && (ogImage.startsWith('http://') || ogImage.startsWith('https://'))) {
      html = html.replace(/<meta\s+property="og:image"\s+content=".*?"\s*\/?>/i, `<meta property="og:image" content="${escapeHtml(ogImage)}" />`);
      html = html.replace(/<meta\s+name="twitter:image"\s+content=".*?"\s*\/?>/i, `<meta name="twitter:image" content="${escapeHtml(ogImage)}" />`);
    }
    if (ogImageAlt) {
      html = html.replace(/<meta\s+property="og:image:alt"\s+content=".*?"\s*\/?>/i, `<meta property="og:image:alt" content="${escapeHtml(ogImageAlt)}" />`);
    }

    const breadcrumbSchema = Array.isArray(breadcrumbs) && breadcrumbs.length > 0 ? buildBreadcrumbSchema(breadcrumbs) : null;
    const finalSchema =
      structuredData && breadcrumbSchema
        ? buildGraphSchema(structuredData, breadcrumbSchema)
        : structuredData || breadcrumbSchema;

    if (finalSchema) {
      const script = `<script type="application/ld+json" id="seo-prerender-data">\n${JSON.stringify(finalSchema, null, 2)}\n</script>`;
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
    title: 'VIDISHACITY BUSINESS – Connecting Vidisha with Local Businesses',
    description: 'Connecting Vidisha with Local Businesses. Discover the best shops, restaurants, hotels, doctors, coaching classes, gyms and local services in Vidisha, Madhya Pradesh.',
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
    const liveCat = page.categoryId ? categories.find((c) => c.id === page.categoryId) : null;
    const effectiveTitle = (liveCat && liveCat.seoTitle && liveCat.seoTitle.trim()) || page.title;
    const effectiveDescription = (liveCat && liveCat.seoDescription && liveCat.seoDescription.trim()) || page.description;
    const effectiveH1 = (liveCat && liveCat.h1 && liveCat.h1.trim()) || page.h1;
    const effectiveOverview = (liveCat && liveCat.seoIntro && liveCat.seoIntro.trim()) || page.overview || '';

    const matchingBiz = matchSEOPageBusinesses(page, businesses);
    const breadcrumbs = [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: `${page.category} in Vidisha`, url: page.path },
    ];
    const relatedCats = categories
      .filter((c) => c.isActive !== false && c.id !== page.categoryId)
      .slice(0, 6);

    const itemListSchema = buildItemListSchema(
      effectiveH1,
      matchingBiz.map((b) => ({
        name: b.name,
        url: `/business/${b.slug || b.id}`,
      }))
    );
    const faqSchema = Array.isArray(page.faqs) && page.faqs.length > 0 ? buildFAQSchema(page.faqs) : null;

    renderPage({
      relativePath: page.path,
      title: effectiveTitle,
      description: effectiveDescription,
      h1: effectiveH1,
      noIndex: matchingBiz.length === 0,
      breadcrumbs,
      structuredData: faqSchema ? buildGraphSchema(itemListSchema, faqSchema) : itemListSchema,
      bodyContent: `
        <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/categories">Categories</a> / ${escapeHtml(page.category)}</nav>
        <article>
          ${effectiveOverview ? `<p>${escapeHtml(effectiveOverview)}</p>` : ''}
          <h2>Verified ${escapeHtml(page.category)} in Vidisha</h2>
          ${
            matchingBiz.length > 0
              ? `<ul>${matchingBiz.map((b) => `<li><a href="/business/${b.slug || b.id}">${escapeHtml(b.name)}</a> – ${escapeHtml(b.address)}, ${escapeHtml(b.locality)}</li>`).join('')}</ul>`
              : `<p>Currently no published listings in this category. Businesses in Vidisha can <a href="/list-your-business">register their listing</a>.</p>`
          }
          ${
            Array.isArray(page.faqs) && page.faqs.length > 0
              ? `<h3>Frequently Asked Questions</h3><dl>${page.faqs.map((f) => `<dt>${escapeHtml(f.question)}</dt><dd>${escapeHtml(f.answer)}</dd>`).join('')}</dl>`
              : ''
          }
          <h3>Explore Localities in Vidisha</h3>
          <ul>
            ${CORE_LOCALITIES.map((l) => `<li><a href="/locality/${l.slug}">${escapeHtml(l.name)}</a></li>`).join('')}
          </ul>
          <h3>Related Categories in Vidisha</h3>
          <ul>
            ${relatedCats.map((c) => `<li><a href="${CATEGORY_TO_SEO_PATH[c.id] || `/category/${c.slug}`}">${escapeHtml(c.name)}</a></li>`).join('')}
          </ul>
        </article>
      `,
    });
  });

  // 3. Categories Index, Localities Index & Static Informational Routes
  renderPage({
    relativePath: '/categories',
    title: 'All Business Categories in Vidisha | VIDISHACITY BUSINESS',
    description: 'Browse all local business categories in Vidisha, MP. From restaurants, hotels, and doctors to coaching institutes, salons, and home services.',
    h1: 'All Business & Service Categories in Vidisha',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'All Categories', url: '/categories' },
    ],
    bodyContent: `<ul>${categories.filter((c) => c.isActive !== false).map((c) => `<li><a href="${CATEGORY_TO_SEO_PATH[c.id] || `/category/${c.slug}`}">${escapeHtml(c.name)}</a></li>`).join('')}</ul>`,
  });

  renderPage({
    relativePath: '/localities',
    title: 'Vidisha Localities & Market Areas – Local Business Directory | VIDISHACITY BUSINESS',
    description: 'Explore shops, clinics, restaurants, and services by neighborhood in Vidisha, MP including Station Road, Durga Nagar, Khariphatak, Madhavganj, Tilak Chowk, Bada Bazar, and Civil Lines.',
    h1: 'Explore Businesses by Locality in Vidisha',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Localities in Vidisha', url: '/localities' },
    ],
    bodyContent: `<ul>${localities.map((l) => `<li><a href="/locality/${l.slug}">${escapeHtml(l.name)}, Vidisha</a></li>`).join('')}</ul>`,
  });

  const staticPages = [
    {
      path: '/offers',
      title: 'Local Offers & Discounts in Vidisha – Exclusive City Deals | VIDISHACITY BUSINESS',
      description: 'Save money with exclusive daily deals, discounts, and festive offers from verified local shops and businesses in Vidisha, Madhya Pradesh.',
      h1: 'Exclusive In-Store Offers & Deals in Vidisha',
      breadcrumbName: 'Offers & Deals',
    },
    {
      path: '/list-your-business',
      title: 'List Your Business in Vidisha | VIDISHACITY BUSINESS',
      description: 'Submit your shop, clinic, restaurant, or service to the VIDISHACITY BUSINESS local business directory for verification and discovery.',
      h1: 'List Your Business on VIDISHACITY BUSINESS',
      breadcrumbName: 'List Your Business',
    },
    {
      path: '/pricing',
      title: 'Listing Plans & Pricing in Vidisha | VIDISHACITY BUSINESS',
      description: 'Standard Lifetime (₹499 one-time), Premium Monthly (₹349 / 30 days), and Premium Yearly (₹2,499 / 365 days) for Vidisha businesses. Reach thousands of local residents and shoppers.',
      h1: 'Grow Your Business in Vidisha – Subscription Plans',
      breadcrumbName: 'Pricing & Plans',
    },
    {
      path: '/advertise',
      title: 'Advertise on VIDISHACITY BUSINESS – Banner & Sponsored Campaigns | VIDISHACITY BUSINESS',
      description: 'Promote your business on VIDISHACITY BUSINESS with prominent homepage and category banner advertising. Direct WhatsApp booking and instant campaign approval.',
      h1: 'Advertise on VIDISHACITY BUSINESS',
      breadcrumbName: 'Banner Advertising',
    },
    {
      path: '/contact',
      title: 'Contact VIDISHACITY BUSINESS – Help, Support & Business Listings | VIDISHACITY BUSINESS',
      description: 'Get in touch with the VIDISHACITY BUSINESS directory team for listing queries, advertising support, or community feedback. Phone: 7000845940.',
      h1: 'Contact VIDISHACITY BUSINESS Support',
      breadcrumbName: 'Contact Support',
    },
    {
      path: '/listing-policy',
      title: 'Listing & Verification Policy | VIDISHACITY BUSINESS',
      description: 'Review VIDISHACITY BUSINESS directory verification guidelines, accuracy standards, and listing policies for local businesses in Vidisha, MP.',
      h1: 'Listing & Verification Policy',
      breadcrumbName: 'Listing Policy',
    },
    {
      path: '/privacy',
      title: 'Privacy Policy | VIDISHACITY BUSINESS',
      description: 'Privacy Policy for VIDISHACITY BUSINESS local business directory and digital discovery platform.',
      h1: 'Privacy Policy',
      breadcrumbName: 'Privacy Policy',
    },
    {
      path: '/terms',
      title: 'Terms of Service | VIDISHACITY BUSINESS',
      description: 'Terms of Service governing use of the VIDISHACITY BUSINESS local business directory.',
      h1: 'Terms of Service',
      breadcrumbName: 'Terms of Service',
    },
  ];

  staticPages.forEach((sp) => {
    renderPage({
      relativePath: sp.path,
      canonicalPath: sp.path,
      title: sp.title,
      description: sp.description,
      h1: sp.h1,
      breadcrumbs: [
        { name: 'Home', url: '/' },
        { name: sp.breadcrumbName, url: sp.path },
      ],
      bodyContent: `<nav aria-label="Breadcrumb"><a href="/">Home</a> / ${escapeHtml(sp.breadcrumbName)}</nav><p>${escapeHtml(sp.description)}</p>`,
    });
  });

  // 4. Individual Category Pages
  categories
    .filter((c) => c && c.isActive !== false && c.slug)
    .forEach((cat) => {
      const matchingBiz = businesses.filter((b) => b.categoryId === cat.id);
      const canonicalPath = CATEGORY_TO_SEO_PATH[cat.id] || `/category/${cat.slug}`;
      const h1Text = cat.h1 || `${cat.name} in Vidisha, Madhya Pradesh`;
      const breadcrumbs = [
        { name: 'Home', url: '/' },
        { name: 'Categories', url: '/categories' },
        { name: cat.name, url: canonicalPath },
      ];
      const lowerName = cat.name.toLowerCase();
      const introText =
        cat.seoIntro ||
        cat.description ||
        `Explore verified ${lowerName} operating across Vidisha, Madhya Pradesh (PIN 464001). Compare addresses, phone numbers, and opening hours.`;
      const catFaqs = [
        {
          question: `How do I contact verified ${lowerName} in Vidisha?`,
          answer: `Open any verified listing in ${cat.name} on VIDISHACITY BUSINESS to use direct phone call, WhatsApp, or Google Maps directions.`,
        },
        {
          question: `How can I list my ${lowerName} business on VIDISHACITY BUSINESS?`,
          answer: `Business owners in Vidisha can submit their establishment details through the List Your Business page for administrative verification.`,
        },
      ];
      const itemListSchema = buildItemListSchema(
        h1Text,
        matchingBiz.map((b) => ({
          name: b.name,
          url: `/business/${b.slug || b.id}`,
        }))
      );
      const faqSchema = buildFAQSchema(catFaqs);

      renderPage({
        relativePath: `/category/${cat.slug}`,
        canonicalPath,
        title: cat.seoTitle || `${cat.name} in Vidisha – Verified Listings & Contacts | VIDISHACITY BUSINESS`,
        description: cat.seoDescription || `Find verified ${lowerName} in Vidisha, Madhya Pradesh. ${cat.description || ''} View addresses, phone numbers, hours, and directions.`,
        h1: h1Text,
        noIndex: matchingBiz.length === 0,
        breadcrumbs,
        structuredData: buildGraphSchema(itemListSchema, faqSchema),
        bodyContent: `
          <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/categories">Categories</a> / ${escapeHtml(cat.name)}</nav>
          <article>
            <p>${escapeHtml(introText)}</p>
            <h2>Verified ${escapeHtml(cat.name)} in Vidisha</h2>
            ${
              matchingBiz.length > 0
                ? `<ul>${matchingBiz.map((b) => `<li><a href="/business/${b.slug || b.id}">${escapeHtml(b.name)}</a> – ${escapeHtml(b.locality)}</li>`).join('')}</ul>`
                : `<p>Currently no published listings in ${escapeHtml(cat.name)}. Businesses in Vidisha can <a href="/list-your-business">register their listing</a>.</p>`
            }
            <h3>Frequently Asked Questions</h3>
            <dl>${catFaqs.map((f) => `<dt>${escapeHtml(f.question)}</dt><dd>${escapeHtml(f.answer)}</dd>`).join('')}</dl>
            <h3>Explore Localities in Vidisha</h3>
            <ul>${CORE_LOCALITIES.map((l) => `<li><a href="/locality/${l.slug}">${escapeHtml(l.name)}</a></li>`).join('')}</ul>
          </article>
        `,
      });
    });

  // 5. Locality Pages
  localities
    .filter((l) => l && l.isActive !== false)
    .forEach((loc) => {
      const slug = loc.slug || toSlug(loc.name);
      const pagePath = `/locality/${slug}`;
      const supplemental = SUPPLEMENTAL_LOCALITY_INFO[slug] || {};
      const matchingBiz = businesses.filter((b) => localityMatches(b.locality, loc.name) || localityMatches(b.locality, slug));
      const seoDescription =
        (loc.seoDescription && loc.seoDescription.trim()) ||
        (loc.description && loc.description.trim()) ||
        supplemental.description ||
        `Discover verified shops, services, clinics, and local businesses in ${loc.name}, Vidisha (MP ${loc.pincode || '464001'}).`;
      const seoIntro =
        (loc.seoIntro && loc.seoIntro.trim()) ||
        (loc.description && loc.description.trim()) ||
        supplemental.description ||
        `Browse verified businesses operating in ${loc.name}, Vidisha, Madhya Pradesh.`;
      const breadcrumbs = [
        { name: 'Home', url: '/' },
        { name: 'Localities', url: '/localities' },
        { name: loc.name, url: pagePath },
      ];

      renderPage({
        relativePath: pagePath,
        title: (loc.seoTitle && loc.seoTitle.trim()) || `${loc.name} Vidisha – Verified Shops & Businesses | VIDISHACITY BUSINESS`,
        description: seoDescription,
        h1: (loc.h1 && loc.h1.trim()) || `Shops & Businesses in ${loc.name}, Vidisha`,
        noIndex: matchingBiz.length === 0,
        breadcrumbs,
        structuredData: buildLocalityPageSchema(
          loc.name,
          pagePath,
          seoDescription,
          matchingBiz.map((b) => ({
            name: b.name,
            url: `/business/${b.slug || b.id}`,
          }))
        ),
        bodyContent: `
          <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/localities">Localities</a> / ${escapeHtml(loc.name)}</nav>
          <p>${escapeHtml(seoIntro)}</p>
          <ul>${matchingBiz.map((b) => `<li><a href="/business/${b.slug || b.id}">${escapeHtml(b.name)}</a> – ${escapeHtml(b.categoryName)}</li>`).join('')}</ul>
          <h3>Other Vidisha Localities</h3>
          <ul>${CORE_LOCALITIES.filter((o) => o.slug !== slug).map((o) => `<li><a href="/locality/${o.slug}">${escapeHtml(o.name)}</a></li>`).join('')}</ul>
        `,
      });
    });

  // 6. Individual Published Business Pages
  businesses.forEach((biz) => {
    const slug = (biz.slug || biz.id || '').trim();
    if (!slug) return;
    const bizPath = `/business/${slug}`;
    const locSlug = toSlug(biz.locality || 'vidisha');
    const locPath = biz.locality ? `/locality/${locSlug}` : '/localities';
    const catPath = CATEGORY_TO_SEO_PATH[biz.categoryId] || `/category/${biz.categorySlug || 'categories'}`;

    const breadcrumbs = [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: biz.categoryName, url: catPath },
      ...(biz.locality ? [{ name: biz.locality, url: locPath }] : []),
      { name: biz.name, url: bizPath },
    ];

    const similarBiz = businesses.filter((b) => b.id !== biz.id && b.categoryId === biz.categoryId).slice(0, 3);
    const nearbyBiz = businesses
      .filter((b) => b.id !== biz.id && localityMatches(b.locality, biz.locality))
      .slice(0, 3);
    const relatedCats = categories.filter((c) => c.isActive !== false && c.id !== biz.categoryId).slice(0, 6);

    const verifiedOgImage =
      [biz.coverImageUrl, ...(Array.isArray(biz.gallery) ? biz.gallery : [])]
        .map((u) => (typeof u === 'string' ? u.trim() : ''))
        .find((u) => u.startsWith('http://') || u.startsWith('https://')) || undefined;

    const cleanDescSnippet = biz.description
      ? String(biz.description).replace(/\*\*/g, '').replace(/\s+/g, ' ').trim().slice(0, 145)
      : '';

    renderPage({
      relativePath: bizPath,
      canonicalPath: bizPath,
      ogType: 'business.business',
      ogImage: verifiedOgImage,
      ogImageAlt: `${biz.name} - ${biz.categoryName} in Vidisha`,
      title:
        (biz.seoTitle && biz.seoTitle.trim()) ||
        `${biz.name} – ${biz.categoryName} in ${biz.locality || 'Vidisha'} | VIDISHACITY BUSINESS`,
      description:
        (biz.seoDescription && biz.seoDescription.trim()) ||
        `${biz.name} in ${biz.locality || 'Vidisha'}, Madhya Pradesh. ${cleanDescSnippet} View address, hours, products, and contact details.`,
      h1: `${biz.name} – ${biz.categoryName} in Vidisha`,
      breadcrumbs,
      structuredData: buildLocalBusinessSchema(biz),
      bodyContent: `
        <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/categories">Categories</a> / <a href="${catPath}">${escapeHtml(biz.categoryName)}</a>${biz.locality ? ` / <a href="${locPath}">${escapeHtml(biz.locality)}</a>` : ''} / ${escapeHtml(biz.name)}</nav>
        <article>
          <p>${escapeHtml(biz.description || '')}</p>
          <p><strong>Address:</strong> ${escapeHtml(biz.address || '')}, ${escapeHtml(biz.locality || 'Vidisha')}, Madhya Pradesh</p>
          ${biz.phone ? `<p><strong>Phone:</strong> ${escapeHtml(biz.phone)}</p>` : ''}
          ${typeof biz.openingHours === 'string' && biz.openingHours.trim() ? `<p><strong>Hours:</strong> ${escapeHtml(biz.openingHours)}</p>` : ''}
          ${Array.isArray(biz.services) && biz.services.length ? `<p><strong>Services:</strong> ${escapeHtml(biz.services.join(', '))}</p>` : ''}
        </article>
        <aside>
          ${similarBiz.length ? `<h2>Similar ${escapeHtml(biz.categoryName)} in Vidisha</h2><ul>${similarBiz.map((s) => `<li><a href="/business/${s.slug || s.id}">${escapeHtml(s.name)}</a> – ${escapeHtml(s.locality || 'Vidisha')}</li>`).join('')}</ul>` : `<p><a href="${catPath}">Explore all ${escapeHtml(biz.categoryName)} in Vidisha</a></p>`}
          ${nearbyBiz.length ? `<h2>Nearby Businesses in ${escapeHtml(biz.locality || 'Vidisha')}</h2><ul>${nearbyBiz.map((n) => `<li><a href="/business/${n.slug || n.id}">${escapeHtml(n.name)}</a> – ${escapeHtml(n.categoryName)}</li>`).join('')}</ul>` : (biz.locality ? `<p><a href="${locPath}">Explore businesses in ${escapeHtml(biz.locality)}, Vidisha</a></p>` : '')}
          <h2>Related Categories &amp; Explore Vidisha</h2>
          <ul>
            ${relatedCats.map((c) => `<li><a href="${CATEGORY_TO_SEO_PATH[c.id] || `/category/${c.slug}`}">${escapeHtml(c.name)}</a></li>`).join('')}
            <li><a href="/shops-in-vidisha">All Shops in Vidisha</a></li>
            <li><a href="/localities">Explore Vidisha Localities</a></li>
          </ul>
        </aside>
      `,
    });
  });

  console.log(`[SEO] Pre-rendered ${renderedCount} static HTML snapshots in dist/!`);
}

async function run() {
  console.log(`[SEO] Fetching published directory data from Firestore (${FIREBASE_PROJECT_ID})...`);
  const [bizRes, catRes, locRes] = await Promise.all([
    fetchFirestoreCollection('businesses'),
    fetchFirestoreCollection('categories'),
    fetchFirestoreCollection('localities'),
  ]);

  const rawBusinesses = bizRes.docs;
  const rawCategories = catRes.docs;
  const rawLocalities = locRes.docs;
  const hadFetchError = Boolean(bizRes.error);

  const now = new Date();
  const publishedBusinesses = rawBusinesses.filter((b) => isBusinessPublished(b, now));

  // Merge default categories with live Firestore categories
  const catMap = new Map();
  DEFAULT_CATEGORIES.forEach((c) => catMap.set(c.id, c));
  rawCategories.forEach((c) => {
    catMap.set(c.id, { ...catMap.get(c.id), ...c });
  });
  const categories = Array.from(catMap.values());

  // Merge core localities with live Firestore localities and localities from published businesses
  const locMap = new Map();
  CORE_LOCALITIES.forEach((l) => locMap.set(l.slug, l));
  rawLocalities.forEach((l) => {
    const slug = l.slug || toSlug(l.name);
    if (slug && l.name) {
      locMap.set(slug, { ...locMap.get(slug), ...l, slug });
    }
  });
  publishedBusinesses.forEach((b) => {
    const locName = String(b.locality || '').trim();
    const slug = toSlug(locName);
    if (slug && !locMap.has(slug)) {
      const supplemental = SUPPLEMENTAL_LOCALITY_INFO[slug] || {};
      locMap.set(slug, {
        id: `loc-${slug}`,
        name: locName,
        slug,
        description: supplemental.description || `Local shops and businesses in ${locName}, Vidisha.`,
        pincode: '464001',
        isActive: true,
      });
    }
  });
  const localities = Array.from(locMap.values());

  console.log(`[SEO] Found ${publishedBusinesses.length} published businesses, ${categories.length} categories, ${localities.length} localities.`);

  generateSitemap({
    businesses: publishedBusinesses,
    categories,
    localities,
    preservePublicOnEmpty: hadFetchError,
  });
  generateRobotsTxt();
  prerenderPages({ businesses: publishedBusinesses, categories, localities });
  console.log('[SEO] Automated SEO Build Generation Finished Successfully.');
}

if (require.main === module) {
  run().catch((err) => {
    console.error('[SEO] Fatal error during SEO generation:', err);
    process.exit(1);
  });
}

module.exports = {
  getSchemaTypeForCategory,
  parseOpeningHoursToSpecs,
  buildLocalBusinessSchema,
  buildBreadcrumbSchema,
  buildItemListSchema,
  buildFAQSchema,
  buildLocalityPageSchema,
  buildGraphSchema,
  generateSitemapXml,
  isBusinessPublished,
  matchSEOPageBusinesses,
  SEO_LANDING_PAGES,
  CATEGORY_TO_SEO_PATH,
};
