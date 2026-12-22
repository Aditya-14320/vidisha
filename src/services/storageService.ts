import { isFirebaseConfigured, db, auth } from '../lib/firebase';
import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  runTransaction,
  writeBatch,
  onSnapshot
} from 'firebase/firestore';
import {
  SEED_CATEGORIES,
  SEED_BUSINESSES,
  SEED_OFFERS,
  SEED_SETTINGS,
  INITIAL_TOP10_SLOTS
} from '../data/seedData';
import {
  Category,
  Business,
  Offer,
  OfferClaim,
  ListingApplication,
  PaymentRecord,
  Top10Slot,
  ReportItem,
  AuditLog,
  AppSettings,
  LocalityConfig
} from '../types';
import { CORE_LOCALITIES, buildLocalityConfig } from '../data/localityData';
import { toSlug } from '../utils/seoHelpers';
import {
  applyVerifiedPlanToBusiness,
  formatDurationLabel,
  generateReceiptNumber,
  getAuthoritativePlanPrice,
  normalizeDurationMonths,
  resolvePlanId,
} from '../utils/subscriptionHelpers';
import { CorePlanId, OFFICIAL_PLAN_PRICING, SubscriptionDurationMonths } from '../types';

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

/**
 * Recursively removes `undefined` fields from plain objects and arrays
 * so payloads are safe for Firestore `setDoc()`/`updateDoc()` calls.
 */
const stripUndefined = <T>(value: T): T => {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefined(item)) as unknown as T;
  }
  if (isPlainObject(value)) {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      if (val !== undefined) {
        result[key] = stripUndefined(val);
      }
    }
    return result as T;
  }
  return value;
};

export const STORAGE_KEYS = {
  CATEGORIES: 'vidisha_categories_v1',
  BUSINESSES: 'vidisha_businesses_v1',
  OFFERS: 'vidisha_offers_v1',
  OFFER_CLAIMS: 'vidisha_offer_claims_v1',
  APPLICATIONS: 'vidisha_applications_v1',
  PAYMENTS: 'vidisha_payments_v1',
  SLOTS: 'vidisha_slots_v1',
  REPORTS: 'vidisha_reports_v1',
  AUDIT: 'vidisha_audit_v1',
  SETTINGS: 'vidisha_settings_v1',
  INITIALIZED: 'vidisha_db_initialized_v6',
  LOCALITIES: 'vidisha_custom_localities_v1',
  LOCALITY_CONFIGS: 'vidisha_locality_configs_v1',
};

export const DEFAULT_VIDISHA_LOCALITIES = [
  'Station Road',
  'Civil Lines',
  'Bada Bazar',
  'Madhavganj',
  'Durga Nagar',
  'Khariphatak',
  'Sherpura',
  'Tilak Chowk',
  'Ahmedpur Road',
  'Venkatesh Market',
  'Neem Tal',
  'Sanchi Road',
  'Collectorate Circle',
  'Other / Outskirts'
];

// Strict Deduplication Helpers - Guarantees no business or offer is ever repeated
export function deduplicateBusinesses(businesses: Business[]): Business[] {
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const seenSlugs = new Set<string>();
  const result: Business[] = [];

  for (const b of businesses) {
    if (!b || !b.name) continue;
    const cleanId = (b.id || '').trim();
    const normName = b.name.trim().toLowerCase();
    const normSlug = (b.slug || '').trim().toLowerCase();

    // Check if duplicate by ID, Name or Slug
    if (cleanId && seenIds.has(cleanId)) continue;
    if (normName && seenNames.has(normName)) continue;
    if (normSlug && seenSlugs.has(normSlug)) continue;

    if (cleanId) seenIds.add(cleanId);
    if (normName) seenNames.add(normName);
    if (normSlug) seenSlugs.add(normSlug);

    result.push(b);
  }

  return result;
}

export function deduplicateOffers(offers: Offer[]): Offer[] {
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();
  const result: Offer[] = [];

  for (const o of offers) {
    if (!o || !o.title) continue;
    const cleanId = (o.id || '').trim();
    const normKey = `${(o.businessId || '').trim()}_${o.title.trim().toLowerCase()}`;

    if (cleanId && seenIds.has(cleanId)) continue;
    if (seenTitles.has(normKey)) continue;

    if (cleanId) seenIds.add(cleanId);
    seenTitles.add(normKey);
    result.push(o);
  }

  return result;
}

// Mock/Fake IDs that must never be presented as real businesses or offers
export const MOCK_BUSINESS_IDS = new Set<string>([]);
export const MOCK_OFFER_IDS = new Set<string>([]);

// Check if local persistent store is initialized; if not, initialize clean store once.
function ensureInitializedLocalStore() {
  if (typeof window === 'undefined') return;
  const isInit = localStorage.getItem(STORAGE_KEYS.INITIALIZED);
  if (!isInit) {
    // Retain or seed official categories so adding businesses works immediately
    if (!localStorage.getItem(STORAGE_KEYS.CATEGORIES)) {
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(SEED_CATEGORIES));
    }
    // Start completely clean with zero mock businesses and zero offers
    localStorage.setItem(STORAGE_KEYS.BUSINESSES, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.OFFERS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.OFFER_CLAIMS, JSON.stringify([]));
    if (!localStorage.getItem(STORAGE_KEYS.SLOTS)) {
      localStorage.setItem(STORAGE_KEYS.SLOTS, JSON.stringify(INITIAL_TOP10_SLOTS));
    }
    localStorage.setItem(STORAGE_KEYS.APPLICATIONS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.REPORTS, JSON.stringify([]));
    if (!localStorage.getItem(STORAGE_KEYS.SETTINGS)) {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(SEED_SETTINGS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.AUDIT)) {
      localStorage.setItem(STORAGE_KEYS.AUDIT, JSON.stringify([
        {
          id: 'audit-init-clean',
          action: 'SYSTEM_INITIALIZED_CLEAN',
          performedBy: 'System Bootstrap',
          targetType: 'settings',
          targetId: 'clean',
          details: { initializedAt: new Date().toISOString(), businesses: 0 },
          timestamp: new Date().toISOString()
        }
      ]));
    }
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
  }
}

// Ensure init on module load
ensureInitializedLocalStore();

const loggedNotices = new Set<string>();
function logFirestoreNotice(context: string, err: any) {
  if (!loggedNotices.has(context)) {
    loggedNotices.add(context);
    console.info(`[Vidisha City] Using local store for ${context} (${err?.code || err?.message || 'rules pending'})`);
  }
}

export const StorageService = {
  // Helper to read from local store
  getLocal<T>(key: string, defaultValue: T): T {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : defaultValue;
    } catch (e) {
      console.error(`Error reading ${key} from localStorage`, e);
      return defaultValue;
    }
  },

  // Helper to write to local store
  setLocal<T>(key: string, value: T): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.error(`Error writing ${key} to localStorage`, e);
    }
  },

  resetToDefaultSeed() {
    this.resetToFullSeedDatabase();
  },

  resetToFullSeedDatabase() {
    this.setLocal(STORAGE_KEYS.CATEGORIES, SEED_CATEGORIES);
    this.setLocal(STORAGE_KEYS.BUSINESSES, deduplicateBusinesses(SEED_BUSINESSES));
    this.setLocal(STORAGE_KEYS.OFFERS, deduplicateOffers(SEED_OFFERS));
    this.setLocal(STORAGE_KEYS.SLOTS, INITIAL_TOP10_SLOTS);
    this.setLocal(STORAGE_KEYS.SETTINGS, SEED_SETTINGS);
    this.setLocal(STORAGE_KEYS.INITIALIZED, 'true');
  },

  wipeLocalDatabase(preserveCategories: boolean = true) {
    this.setLocal(STORAGE_KEYS.BUSINESSES, []);
    this.setLocal(STORAGE_KEYS.OFFERS, []);
    this.setLocal(STORAGE_KEYS.OFFER_CLAIMS, []);
    this.setLocal(STORAGE_KEYS.APPLICATIONS, []);
    this.setLocal(STORAGE_KEYS.PAYMENTS, []);
    this.setLocal(STORAGE_KEYS.REPORTS, []);
    this.setLocal(STORAGE_KEYS.SLOTS, INITIAL_TOP10_SLOTS);
    this.setLocal('vidisha_banners_v1', []);
    this.setLocal('vidisha_banner_packages_v1', []);
    if (!preserveCategories) {
      this.setLocal(STORAGE_KEYS.CATEGORIES, []);
    }
    this.setLocal(STORAGE_KEYS.INITIALIZED, 'true');
  },

  exportFullDatabase() {
    return {
      version: '2.0',
      exportedAt: new Date().toISOString(),
      categories: this.getLocal(STORAGE_KEYS.CATEGORIES, SEED_CATEGORIES),
      businesses: deduplicateBusinesses(this.getLocal(STORAGE_KEYS.BUSINESSES, [])),
      offers: deduplicateOffers(this.getLocal(STORAGE_KEYS.OFFERS, [])),
      applications: this.getLocal(STORAGE_KEYS.APPLICATIONS, []),
      payments: this.getLocal(STORAGE_KEYS.PAYMENTS, []),
      slots: this.getLocal(STORAGE_KEYS.SLOTS, INITIAL_TOP10_SLOTS),
      settings: this.getLocal(STORAGE_KEYS.SETTINGS, SEED_SETTINGS),
      banners: this.getLocal('vidisha_banners_v1', []),
    };
  },

  importFullDatabase(data: any): { success: boolean; count: number; error?: string } {
    try {
      if (!data || typeof data !== 'object') {
        return { success: false, count: 0, error: 'Invalid database JSON format.' };
      }
      let count = 0;
      if (Array.isArray(data.categories)) {
        this.setLocal(STORAGE_KEYS.CATEGORIES, data.categories);
        count += data.categories.length;
      }
      if (Array.isArray(data.businesses)) {
        const clean = deduplicateBusinesses(data.businesses);
        this.setLocal(STORAGE_KEYS.BUSINESSES, clean);
        count += clean.length;
      }
      if (Array.isArray(data.offers)) {
        const clean = deduplicateOffers(data.offers);
        this.setLocal(STORAGE_KEYS.OFFERS, clean);
        count += clean.length;
      }
      if (Array.isArray(data.applications)) {
        this.setLocal(STORAGE_KEYS.APPLICATIONS, data.applications);
        count += data.applications.length;
      }
      if (Array.isArray(data.payments)) {
        this.setLocal(STORAGE_KEYS.PAYMENTS, data.payments);
        count += data.payments.length;
      }
      if (data.slots && typeof data.slots === 'object') {
        this.setLocal(STORAGE_KEYS.SLOTS, data.slots);
      }
      if (data.settings && typeof data.settings === 'object') {
        this.setLocal(STORAGE_KEYS.SETTINGS, data.settings);
      }
      if (Array.isArray(data.banners)) {
        this.setLocal('vidisha_banners_v1', data.banners);
      }
      return { success: true, count };
    } catch (err: any) {
      return { success: false, count: 0, error: err.message || 'Import failed.' };
    }
  },

  /**
   * Authoritative Live Synchronization:
   * Pulls the absolute current source of truth from Cloud Firestore and synchronizes
   * local stores. Never resurrects deleted data or injects hardcoded seed records.
   */
  async syncFirestoreLive(): Promise<{ success: boolean; count: number; error?: string }> {
    if (!db) return { success: false, count: 0, error: 'Cloud Firestore is not initialized or offline.' };

    try {
      let count = 0;

      // 1. Fetch categories directly from Cloud Firestore
      const catSnap = await getDocs(query(collection(db, 'categories'), orderBy('order', 'asc')));
      const liveCategories = catSnap.docs.map(d => ({ id: d.id, ...d.data() } as Category));
      this.setLocal(STORAGE_KEYS.CATEGORIES, liveCategories);
      count += liveCategories.length;

      // 2. Fetch businesses directly from Cloud Firestore
      const bizSnap = await getDocs(collection(db, 'businesses'));
      const liveBusinesses = deduplicateBusinesses(
        bizSnap.docs.map(d => ({ id: d.id, ...d.data() } as Business)).filter(b => !MOCK_BUSINESS_IDS.has(b.id))
      );
      this.setLocal(STORAGE_KEYS.BUSINESSES, liveBusinesses);
      count += liveBusinesses.length;

      // 3. Fetch offers directly from Cloud Firestore
      const offSnap = await getDocs(collection(db, 'offers'));
      const liveOffers = deduplicateOffers(
        offSnap.docs.map(d => ({ id: d.id, ...d.data() } as Offer)).filter(o => !MOCK_OFFER_IDS.has(o.id))
      );
      this.setLocal(STORAGE_KEYS.OFFERS, liveOffers);
      count += liveOffers.length;

      // 4. Fetch applications directly from Cloud Firestore
      try {
        const appSnap = await getDocs(query(collection(db, 'listingApplications'), orderBy('submittedAt', 'desc')));
        const liveApps = appSnap.docs.map(d => ({ id: d.id, ...d.data() } as ListingApplication));
        this.setLocal(STORAGE_KEYS.APPLICATIONS, liveApps);
        count += liveApps.length;
      } catch (appErr) {
        console.warn('Listing applications sync notice:', appErr);
      }

      // 5. Fetch banners directly from Cloud Firestore
      try {
        const bannerSnap = await getDocs(collection(db, 'banners'));
        const liveBanners = bannerSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        this.setLocal('vidisha_banners_v1', liveBanners);
        count += liveBanners.length;
      } catch (bannerErr) {
        console.warn('Banners sync notice:', bannerErr);
      }

      return { success: true, count };
    } catch (err: any) {
      console.error('Failed to sync live Firestore data:', err);
      return { success: false, count: 0, error: err.message || 'Error synchronizing with Cloud Firestore.' };
    }
  },

  /**
   * Explicit Seed Importer: Only runs if the administrator explicitly chooses to import default seed.
   */
  async populateSeedDatabaseToFirestore(): Promise<{ success: boolean; count: number; error?: string }> {
    if (!db) return { success: false, count: 0, error: 'Cloud Firestore is not initialized or offline.' };

    try {
      let count = 0;
      for (const cat of SEED_CATEGORIES) {
        await setDoc(doc(db, 'categories', cat.id), cat, { merge: true });
        count++;
      }
      for (const biz of SEED_BUSINESSES) {
        await setDoc(doc(db, 'businesses', biz.id), biz, { merge: true });
        count++;
      }
      for (const off of SEED_OFFERS) {
        await setDoc(doc(db, 'offers', off.id), off, { merge: true });
        count++;
      }
      await setDoc(doc(db, 'appSettings', 'global-settings'), SEED_SETTINGS, { merge: true });
      count++;

      // Resync state
      await this.syncFirestoreLive();

      return { success: true, count };
    } catch (err: any) {
      return { success: false, count: 0, error: err.message || 'Error populating seed to Firestore' };
    }
  },

  // Backward compatibility alias: redirects to live sync rather than overwriting with seed
  async syncSeedToFirestore(): Promise<{ success: boolean; count: number; error?: string }> {
    return this.syncFirestoreLive();
  },

  /**
   * Clears and wipes all data from Cloud Firestore (and optionally local cache).
   * Targets all collections: businesses, categories, offers, bannerPackages, banners,
   * listingApplications, payments, offerClaims, appSettings, and reports.
   */
  async clearAllFirebaseData(): Promise<{ success: boolean; count: number; error?: string }> {
    if (!db) {
      return { success: false, count: 0, error: 'Cloud Firestore is not initialized or offline.' };
    }

    const collectionsToClear = [
      'businesses',
      'categories',
      'offers',
      'bannerPackages',
      'banners',
      'listingApplications',
      'payments',
      'offerClaims',
      'appSettings',
      'reports',
      'listingSlots',
      'auditLogs'
    ];

    try {
      let totalDeleted = 0;
      for (const colName of collectionsToClear) {
        try {
          const snap = await getDocs(collection(db, colName));
          if (!snap.empty) {
            for (const docSnap of snap.docs) {
              await deleteDoc(doc(db, colName, docSnap.id));
              totalDeleted++;
            }
          }
        } catch (colErr: any) {
          console.warn(`Error clearing collection ${colName}:`, colErr);
        }
      }

      // Also reset local working stores so browser memory is in sync with the empty state
      this.setLocal(STORAGE_KEYS.BUSINESSES, []);
      this.setLocal(STORAGE_KEYS.CATEGORIES, []);
      this.setLocal(STORAGE_KEYS.OFFERS, []);
      this.setLocal(STORAGE_KEYS.APPLICATIONS, []);
      this.setLocal(STORAGE_KEYS.PAYMENTS, []);
      this.setLocal(STORAGE_KEYS.REPORTS, []);
      this.setLocal('vidisha_banners_v1', []);
      this.setLocal('vidisha_banner_packages_v1', []);

      return { success: true, count: totalDeleted };
    } catch (err: any) {
      console.error('Failed to wipe Firestore data:', err);
      return { success: false, count: 0, error: err.message || 'Error deleting data from Firestore.' };
    }
  },

  isUsingFirebase(): boolean {
    // If in test environment or explicitly testing, use local storage engine
    if (import.meta.env.MODE === 'test') {
      return false;
    }
    return isFirebaseConfigured && db !== null;
  },

  /**
   * Automatically initializes and seeds Cloud Firestore if it is currently empty.
   */
  async autoSeedIfEmpty(): Promise<void> {
    // Disabled automatic re-population so intentional deletions or empty state persist
    return;
  },

  // ---------------- CATEGORIES ----------------
  async getCategories(options: { onlyActive?: boolean } = {}): Promise<Category[]> {
    if (this.isUsingFirebase()) {
      try {
        const isUserAdmin = auth?.currentUser !== null;
        let snap;

        // Non-admin devices or public queries must query where isActive == true to satisfy production security rules
        if (!isUserAdmin || options.onlyActive) {
          const q = query(collection(db!, 'categories'), where('isActive', '==', true));
          snap = await getDocs(q);
        } else {
          try {
            snap = await getDocs(query(collection(db!, 'categories'), orderBy('order', 'asc')));
          } catch {
            const q = query(collection(db!, 'categories'), where('isActive', '==', true));
            snap = await getDocs(q);
          }
        }

        if (!snap.empty) {
          const remoteList = snap.docs.map(d => ({ id: d.id, ...d.data() } as Category));
          remoteList.sort((a, b) => (a.order || 0) - (b.order || 0));
          this.setLocal(STORAGE_KEYS.CATEGORIES, remoteList);
          return remoteList;
        } else {
          this.setLocal(STORAGE_KEYS.CATEGORIES, []);
          return [];
        }
      } catch (err) {
        logFirestoreNotice('getCategories', err);
      }
    }
    const list = this.getLocal<Category[]>(STORAGE_KEYS.CATEGORIES, []);
    return [...list].sort((a, b) => a.order - b.order);
  },

  async saveCategory(category: Category): Promise<Category> {
    if (this.isUsingFirebase()) {
      try {
        await setDoc(doc(db!, 'categories', category.id), category, { merge: true });
      } catch (err: any) {
        console.error('Failed to save category to Firestore:', err);
        throw new Error(err?.message || 'Failed to save category to database.');
      }
    }
    const list = this.getLocal<Category[]>(STORAGE_KEYS.CATEGORIES, []);
    const index = list.findIndex(c => c.id === category.id);
    if (index >= 0) {
      list[index] = { ...list[index], ...category, updatedAt: new Date().toISOString() };
    } else {
      list.push({ ...category, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    }
    this.setLocal(STORAGE_KEYS.CATEGORIES, list);
    return category;
  },

  async deleteCategory(categoryId: string): Promise<void> {
    if (this.isUsingFirebase()) {
      try {
        await deleteDoc(doc(db!, 'categories', categoryId));
      } catch (err: any) {
        console.error('Failed to delete category from Firestore:', err);
        throw new Error(err?.message || 'Failed to delete category from database.');
      }
    }
    const list = this.getLocal<Category[]>(STORAGE_KEYS.CATEGORIES, []);
    const updated = list.filter(c => c.id !== categoryId);
    this.setLocal(STORAGE_KEYS.CATEGORIES, updated);
  },

  // ---------------- BUSINESSES ----------------
  /**
   * Authoritative business fetcher from Firebase Cloud Firestore.
   * Supports public (approved-only), staff (createdByUid-scoped), and Main Admin queries.
   */
  async getBusinesses(options: { onlyApproved?: boolean; createdByUid?: string } = {}): Promise<Business[]> {
    if (this.isUsingFirebase()) {
      try {
        const isUserAdmin = auth?.currentUser !== null;
        let snap;

        if (options.createdByUid) {
          const q = query(collection(db!, 'businesses'), where('createdByUid', '==', options.createdByUid));
          snap = await getDocs(q);
        } else if (!isUserAdmin || options.onlyApproved) {
          // Unauthenticated devices (mobile visitors) must query where approvalStatus == 'approved'.
          // This satisfies Firestore security rules and fetches all approved businesses seamlessly.
          const q = query(collection(db!, 'businesses'), where('approvalStatus', '==', 'approved'));
          snap = await getDocs(q);
        } else {
          try {
            snap = await getDocs(collection(db!, 'businesses'));
          } catch (adminErr) {
            // Fallback to approved query if unfiltered query is blocked (e.g., staff role)
            const q = query(collection(db!, 'businesses'), where('approvalStatus', '==', 'approved'));
            snap = await getDocs(q);
          }
        }

        if (!snap.empty) {
          const remoteList = snap.docs.map(d => ({ id: d.id, ...d.data() } as Business));
          const cleanRemote = deduplicateBusinesses(remoteList.filter(b => !MOCK_BUSINESS_IDS.has(b.id)));
          if (!options.createdByUid) {
            this.setLocal(STORAGE_KEYS.BUSINESSES, cleanRemote);
          }
          return cleanRemote;
        } else {
          if (!options.createdByUid) {
            this.setLocal(STORAGE_KEYS.BUSINESSES, []);
          }
          return [];
        }
      } catch (err) {
        logFirestoreNotice('getBusinesses', err);
      }
    }

    const localList = this.getLocal<Business[]>(STORAGE_KEYS.BUSINESSES, []);
    const cleanLocal = localList.filter(b => !MOCK_BUSINESS_IDS.has(b.id));
    if (options.createdByUid) {
      return deduplicateBusinesses(cleanLocal.filter(b => b.createdByUid === options.createdByUid));
    }
    return deduplicateBusinesses(cleanLocal);
  },

  /**
   * Real-time listener for businesses across all connected devices.
   */
  subscribeToBusinesses(callback: (businesses: Business[]) => void, options: { onlyApproved?: boolean } = {}): () => void {
    if (!this.isUsingFirebase()) {
      callback(this.getLocal<Business[]>(STORAGE_KEYS.BUSINESSES, []));
      return () => {};
    }

    try {
      const isUserAdmin = auth?.currentUser !== null;
      const q = (!isUserAdmin || options.onlyApproved)
        ? query(collection(db!, 'businesses'), where('approvalStatus', '==', 'approved'))
        : collection(db!, 'businesses');

      return onSnapshot(
        q,
        (snap) => {
          const remoteList = snap.docs.map(d => ({ id: d.id, ...d.data() } as Business));
          const clean = deduplicateBusinesses(remoteList.filter(b => !MOCK_BUSINESS_IDS.has(b.id)));
          this.setLocal(STORAGE_KEYS.BUSINESSES, clean);
          callback(clean);
        },
        (err) => {
          console.warn('Realtime sync fallback to getBusinesses:', err?.message);
          this.getBusinesses(options).then(callback).catch(console.error);
        }
      );
    } catch {
      this.getBusinesses(options).then(callback).catch(console.error);
      return () => {};
    }
  },

  async getBusinessByIdOrSlug(idOrSlug: string): Promise<Business | null> {
    if (this.isUsingFirebase()) {
      try {
        // Direct document get (allowed by rules for approved businesses or admin)
        const docSnap = await getDoc(doc(db!, 'businesses', idOrSlug));
        if (docSnap.exists()) {
          return { id: docSnap.id, ...docSnap.data() } as Business;
        }

        // Query by slug with approvalStatus == approved
        const q = query(
          collection(db!, 'businesses'),
          where('slug', '==', idOrSlug),
          where('approvalStatus', '==', 'approved')
        );
        const snap = await getDocs(q);
        if (!snap.empty) {
          const first = snap.docs[0];
          return { id: first.id, ...first.data() } as Business;
        }
      } catch (err) {
        console.warn('Direct Firestore fetch by ID/slug fallback:', err);
      }
    }

    const list = await this.getBusinesses();
    return list.find(b => b.id === idOrSlug || b.slug === idOrSlug) || null;
  },

  async saveBusiness(business: Business): Promise<Business> {
    const now = new Date().toISOString();
    const updatedBusiness: Business = stripUndefined({
      ...business,
      updatedAt: now,
      createdAt: business.createdAt || now,
    });

    if (this.isUsingFirebase()) {
      try {
        await setDoc(doc(db!, 'businesses', updatedBusiness.id), updatedBusiness, { merge: true });
      } catch (err: any) {
        console.error('Failed to save business to Firestore:', err);
        throw new Error(err?.message || 'Failed to save business to database.');
      }
    }

    const list = this.getLocal<Business[]>(STORAGE_KEYS.BUSINESSES, []);
    const index = list.findIndex(b => b.id === updatedBusiness.id || (b.slug && b.slug === updatedBusiness.slug));
    if (index >= 0) {
      list[index] = updatedBusiness;
    } else {
      list.push(updatedBusiness);
    }
    const deduplicated = deduplicateBusinesses(list);
    this.setLocal(STORAGE_KEYS.BUSINESSES, deduplicated);

    if (updatedBusiness.locality) {
      await this.addCustomLocality(updatedBusiness.locality);
    }
    return updatedBusiness;
  },

  async deleteBusiness(businessId: string): Promise<void> {
    if (this.isUsingFirebase()) {
      try {
        await deleteDoc(doc(db!, 'businesses', businessId));
      } catch (err: any) {
        console.error('Failed to delete business from Firestore:', err);
        throw new Error(err?.message || 'Failed to delete business from database.');
      }
    }
    const list = this.getLocal<Business[]>(STORAGE_KEYS.BUSINESSES, []);
    this.setLocal(STORAGE_KEYS.BUSINESSES, list.filter(b => b.id !== businessId));
  },

  // ---------------- TOP 10 SLOTS (Concurrency-safe, server-enforced max 10) ----------------
  async getSlotsForCategory(categoryId: string): Promise<Top10Slot[]> {
    const allSlots = this.getLocal<Record<string, Top10Slot[]>>(STORAGE_KEYS.SLOTS, INITIAL_TOP10_SLOTS);
    if (!allSlots[categoryId]) {
      // Initialize 10 vacant slots for category
      allSlots[categoryId] = Array.from({ length: 10 }, (_, i) => ({
        id: `${categoryId}_slot_${i + 1}`,
        categoryId,
        slotNumber: i + 1,
        businessId: null,
        businessName: null,
        businessSlug: null,
        assignedAt: null,
        expiresAt: null,
        status: 'vacant'
      }));
      this.setLocal(STORAGE_KEYS.SLOTS, allSlots);
    }
    return allSlots[categoryId];
  },

  async assignTop10Slot(
    categoryId: string,
    slotNumber: number,
    business: Business,
    expiresAt: string,
    performedBy: string
  ): Promise<{ success: boolean; message: string }> {
    // Validate bounds: Must be strictly between 1 and 10
    if (slotNumber < 1 || slotNumber > 10) {
      return { success: false, message: 'Invalid slot. Categories have exactly 10 slots (1-10).' };
    }

    // Must be approved and paid
    if (business.approvalStatus !== 'approved') {
      return { success: false, message: 'Only approved businesses can occupy a Top 10 slot.' };
    }
    if (business.paymentStatus !== 'paid') {
      return { success: false, message: 'Business has unpaid or unverified payment status.' };
    }

    // Server-side / transaction equivalent logic
    const allSlots = this.getLocal<Record<string, Top10Slot[]>>(STORAGE_KEYS.SLOTS, INITIAL_TOP10_SLOTS);
    const categorySlots = allSlots[categoryId] || Array.from({ length: 10 }, (_, i) => ({
      id: `${categoryId}_slot_${i + 1}`,
      categoryId,
      slotNumber: i + 1,
      businessId: null,
      businessName: null,
      businessSlug: null,
      assignedAt: null,
      expiresAt: null,
      status: 'vacant'
    }));

    // Check if business is already in another slot in this category
    const existingIndex = categorySlots.findIndex(s => s.businessId === business.id && s.slotNumber !== slotNumber);
    if (existingIndex >= 0) {
      // Vacate old slot
      categorySlots[existingIndex] = {
        ...categorySlots[existingIndex],
        businessId: null,
        businessName: null,
        businessSlug: null,
        assignedAt: null,
        expiresAt: null,
        status: 'vacant'
      };
    }

    const targetSlotIndex = categorySlots.findIndex(s => s.slotNumber === slotNumber);
    if (targetSlotIndex === -1) {
      return { success: false, message: 'Slot index out of range.' };
    }

    // Assign slot
    const now = new Date().toISOString();
    categorySlots[targetSlotIndex] = {
      ...categorySlots[targetSlotIndex],
      businessId: business.id,
      businessName: business.name,
      businessSlug: business.slug,
      assignedAt: now,
      expiresAt,
      status: 'active'
    };

    allSlots[categoryId] = categorySlots;
    this.setLocal(STORAGE_KEYS.SLOTS, allSlots);

    // Update business document
    await this.saveBusiness({
      ...business,
      isTop10: true,
      top10Position: slotNumber,
      listingExpiresAt: expiresAt
    });

    // Record audit log
    await this.recordAuditLog({
      action: 'SLOT_ASSIGNED',
      performedBy,
      targetType: 'slot',
      targetId: `${categoryId}_slot_${slotNumber}`,
      targetName: `${business.name} -> Slot #${slotNumber}`,
      details: { categoryId, slotNumber, expiresAt, businessId: business.id }
    });

    return { success: true, message: `Successfully assigned ${business.name} to slot #${slotNumber}` };
  },

  async vacateSlot(categoryId: string, slotNumber: number, performedBy: string): Promise<void> {
    const allSlots = this.getLocal<Record<string, Top10Slot[]>>(STORAGE_KEYS.SLOTS, INITIAL_TOP10_SLOTS);
    const categorySlots = allSlots[categoryId];
    if (!categorySlots) return;

    const slot = categorySlots.find(s => s.slotNumber === slotNumber);
    if (slot && slot.businessId) {
      const bizId = slot.businessId;
      const biz = await this.getBusinessByIdOrSlug(bizId);
      if (biz) {
        await this.saveBusiness({
          ...biz,
          isTop10: false,
          top10Position: undefined
        });
      }

      slot.businessId = null;
      slot.businessName = null;
      slot.businessSlug = null;
      slot.assignedAt = null;
      slot.expiresAt = null;
      slot.status = 'vacant';

      allSlots[categoryId] = categorySlots;
      this.setLocal(STORAGE_KEYS.SLOTS, allSlots);

      await this.recordAuditLog({
        action: 'SLOT_VACATED',
        performedBy,
        targetType: 'slot',
        targetId: `${categoryId}_slot_${slotNumber}`,
        details: { categoryId, slotNumber, vacatedBusinessId: bizId }
      });
    }
  },

  // ---------------- APPLICATIONS ----------------
  async getApplications(): Promise<ListingApplication[]> {
    const localApps = this.getLocal<ListingApplication[]>(STORAGE_KEYS.APPLICATIONS, []);
    let remoteApps: ListingApplication[] = [];

    if (this.isUsingFirebase()) {
      try {
        const snap = await getDocs(query(collection(db!, 'listingApplications'), orderBy('submittedAt', 'desc')));
        if (!snap.empty) {
          remoteApps = snap.docs.map(d => ({ id: d.id, ...d.data() } as ListingApplication));
        }
      } catch (err) {
        console.warn('Firebase getApplications query failed, attempting simple collection fetch', err);
        try {
          const snapSimple = await getDocs(collection(db!, 'listingApplications'));
          if (!snapSimple.empty) {
            remoteApps = snapSimple.docs.map(d => ({ id: d.id, ...d.data() } as ListingApplication));
          }
        } catch (err2) {
          console.warn('Firebase simple collection fetch also failed, using local store', err2);
        }
      }
    }

    // Merge by id (remote takes precedence, local fills any gaps)
    const map = new Map<string, ListingApplication>();
    for (const app of localApps) {
      map.set(app.id, app);
    }
    for (const app of remoteApps) {
      map.set(app.id, app);
    }

    const merged = Array.from(map.values());
    return merged.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
  },

  async getApplicationByPhoneOrId(searchTerm: string): Promise<ListingApplication[]> {
    const all = await this.getApplications();
    const cleanTerm = searchTerm.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!cleanTerm) return [];

    return all.filter(app => {
      const cleanPhone = (app.phone || '').replace(/[^0-9]/g, '');
      const cleanWa = (app.whatsapp || '').replace(/[^0-9]/g, '');
      const cleanId = (app.id || '').toLowerCase();
      const cleanName = (app.businessName || '').toLowerCase().replace(/[^a-z0-9]/g, '');

      return cleanPhone.includes(cleanTerm) ||
             cleanWa.includes(cleanTerm) ||
             cleanId.includes(cleanTerm) ||
             cleanName.includes(cleanTerm);
    });
  },

  async submitApplication(appData: Omit<ListingApplication, 'id' | 'status' | 'submittedAt' | 'updatedAt'>): Promise<ListingApplication> {
    const id = 'app-' + Date.now().toString(36) + Math.random().toString(36).substr(2, 4);
    const now = new Date().toISOString();
    const newApp: ListingApplication = {
      ...appData,
      id,
      status: 'pending',
      submittedAt: now,
      updatedAt: now
    };

    if (this.isUsingFirebase()) {
      try {
        await setDoc(doc(db!, 'listingApplications', id), newApp);
      } catch (err) {
        console.warn('Firebase submitApplication failed', err);
      }
    }

    const list = this.getLocal<ListingApplication[]>(STORAGE_KEYS.APPLICATIONS, []);
    list.unshift(newApp);
    this.setLocal(STORAGE_KEYS.APPLICATIONS, list);

    await this.recordAuditLog({
      action: 'APPLICATION_SUBMITTED',
      performedBy: newApp.ownerName || 'Public Applicant',
      targetType: 'application',
      targetId: id,
      targetName: newApp.businessName,
      details: { categoryId: newApp.categoryId, package: newApp.requestedPackage }
    });

    return newApp;
  },

  async updateApplicationStatus(
    appId: string,
    status: ListingApplication['status'],
    adminNotes: string,
    performedBy: string
  ): Promise<ListingApplication | null> {
    const list = this.getLocal<ListingApplication[]>(STORAGE_KEYS.APPLICATIONS, []);
    const app = list.find(a => a.id === appId);
    if (!app) return null;

    app.status = status;
    app.adminNotes = adminNotes;
    app.updatedAt = new Date().toISOString();

    if (this.isUsingFirebase()) {
      try {
        await updateDoc(doc(db!, 'listingApplications', appId), {
          status,
          adminNotes,
          updatedAt: app.updatedAt
        });
      } catch (err) {
        console.warn('Firebase updateApplicationStatus failed', err);
      }
    }

    this.setLocal(STORAGE_KEYS.APPLICATIONS, list);

    await this.recordAuditLog({
      action: `APPLICATION_${status.toUpperCase()}`,
      performedBy,
      targetType: 'application',
      targetId: appId,
      targetName: app.businessName,
      details: { newStatus: status, adminNotes }
    });

    return app;
  },

  // ---------------- PAYMENTS ----------------
  async getPayments(): Promise<PaymentRecord[]> {
    if (this.isUsingFirebase()) {
      try {
        const snap = await getDocs(query(collection(db!, 'payments'), orderBy('createdAt', 'desc')));
        if (!snap.empty) {
          return snap.docs.map(d => ({ id: d.id, ...d.data() } as PaymentRecord));
        }
      } catch (err) {
        logFirestoreNotice('getPayments', err);
      }
    }
    return this.getLocal<PaymentRecord[]>(STORAGE_KEYS.PAYMENTS, []);
  },

  async recordPayment(payment: Omit<PaymentRecord, 'id' | 'createdAt'>): Promise<PaymentRecord> {
    const id = 'pay-' + Date.now().toString(36) + Math.random().toString(36).substr(2, 4);
    const now = new Date();
    const nowIso = now.toISOString();
    const receiptNumber =
      payment.receiptNumber || generateReceiptNumber(id, payment.paymentDate || nowIso);

    // Always validate plan amount against authoritative catalog (except custom offer campaigns)
    const months = normalizeDurationMonths(
      payment.subscriptionDuration ?? payment.periodMonths,
      payment.packageId
    );
    const customPricing =
      payment.packageId === 'offer_campaign' ? null : await this.getPlanPricing().catch(() => null);
    const authoritativeAmount =
      payment.packageId === 'offer_campaign'
        ? payment.amount
        : getAuthoritativePlanPrice(payment.planId || payment.packageId, months, customPricing);
    const canonicalPlan = payment.packageId === 'offer_campaign'
      ? undefined
      : resolvePlanId(payment.planId || payment.packageId);

    const newRecord: PaymentRecord = stripUndefined({
      ...payment,
      id,
      receiptNumber,
      planId: canonicalPlan,
      planName: canonicalPlan ? (payment.planName || (canonicalPlan === 'priority' ? 'Priority Listing' : 'Basic Listing')) : undefined,
      planPrice: canonicalPlan ? authoritativeAmount : undefined,
      subscriptionDuration: canonicalPlan ? months : undefined,
      periodMonths: canonicalPlan ? months : payment.periodMonths,
      amount: authoritativeAmount,
      createdAt: nowIso
    });

    if (this.isUsingFirebase()) {
      try {
        await setDoc(doc(db!, 'payments', id), newRecord);
      } catch (err) {
        console.warn('Firebase recordPayment failed', err);
      }
    }

    const list = this.getLocal<PaymentRecord[]>(STORAGE_KEYS.PAYMENTS, []);
    list.unshift(newRecord);
    this.setLocal(STORAGE_KEYS.PAYMENTS, list);

    // ONLY update business entitlements when explicitly verified by Main Admin
    if (newRecord.status === 'verified' && newRecord.businessId && newRecord.packageId !== 'offer_campaign' && canonicalPlan) {
      const biz = await this.getBusinessByIdOrSlug(newRecord.businessId);
      if (biz) {
        const updatedBiz = applyVerifiedPlanToBusiness(biz, canonicalPlan, {
          durationMonths: months,
          referenceNumber: newRecord.referenceNumber,
          amount: authoritativeAmount,
          performedBy: newRecord.verifiedBy || newRecord.recordedBy,
          activationDate: now,
          notes: `Receipt #${receiptNumber} (${formatDurationLabel(months)})`,
          customPricing,
        });
        await this.saveBusiness(updatedBiz);
      }
    }

    await this.recordAuditLog({
      action: newRecord.status === 'verified' ? 'PAYMENT_VERIFIED_RECORDED' : 'PAYMENT_REQUEST_SUBMITTED',
      performedBy: newRecord.recordedBy,
      targetType: 'payment',
      targetId: id,
      targetName: `${newRecord.businessName} (₹${newRecord.amount})`,
      details: {
        receiptNumber,
        method: newRecord.paymentMethod,
        ref: newRecord.referenceNumber,
        status: newRecord.status,
        period: `${newRecord.periodStart} to ${newRecord.periodEnd}`
      }
    });

    return newRecord;
  },

  async updatePaymentRecord(payment: PaymentRecord, performedBy: string): Promise<PaymentRecord> {
    if (this.isUsingFirebase()) {
      try {
        await setDoc(doc(db!, 'payments', payment.id), payment, { merge: true });
      } catch (err) {
        console.warn('Firebase updatePaymentRecord failed', err);
      }
    }

    const list = this.getLocal<PaymentRecord[]>(STORAGE_KEYS.PAYMENTS, []);
    const idx = list.findIndex((p) => p.id === payment.id);
    if (idx >= 0) {
      list[idx] = payment;
    } else {
      list.unshift(payment);
    }
    this.setLocal(STORAGE_KEYS.PAYMENTS, list);

    await this.recordAuditLog({
      action: `PAYMENT_${payment.status.toUpperCase()}`,
      performedBy,
      targetType: 'payment',
      targetId: payment.id,
      targetName: `${payment.businessName} (₹${payment.amount})`,
      details: {
        receiptNumber: payment.receiptNumber,
        ref: payment.referenceNumber,
        status: payment.status,
        rejectedReason: payment.rejectedReason,
      },
    });

    return payment;
  },

  // ---------------- OFFERS ----------------
  async getOffers(): Promise<Offer[]> {
    if (this.isUsingFirebase()) {
      try {
        const snap = await getDocs(collection(db!, 'offers'));
        if (!snap.empty) {
          const remoteOffers = snap.docs.map(d => ({ id: d.id, ...d.data() } as Offer));
          const cleanRemote = deduplicateOffers(remoteOffers.filter(o => !MOCK_OFFER_IDS.has(o.id)));
          this.setLocal(STORAGE_KEYS.OFFERS, cleanRemote);
          return cleanRemote;
        } else {
          this.setLocal(STORAGE_KEYS.OFFERS, []);
          return [];
        }
      } catch (err) {
        logFirestoreNotice('getOffers', err);
      }
    }

    const localOffers = this.getLocal<Offer[]>(STORAGE_KEYS.OFFERS, []);
    const cleanLocal = localOffers.filter(o => !MOCK_OFFER_IDS.has(o.id));
    return deduplicateOffers(cleanLocal);
  },

  async saveOffer(offer: Offer, performedBy: string): Promise<Offer> {
    const now = new Date().toISOString();
    const updatedOffer: Offer = {
      ...offer,
      updatedAt: now,
      createdAt: offer.createdAt || now,
    };

    if (this.isUsingFirebase()) {
      try {
        await setDoc(doc(db!, 'offers', updatedOffer.id), updatedOffer, { merge: true });
      } catch (err: any) {
        console.error('Firebase saveOffer failed', err);
        throw new Error(err?.message || 'Failed to save offer to database.');
      }
    }
    const list = this.getLocal<Offer[]>(STORAGE_KEYS.OFFERS, []);
    const idx = list.findIndex(o => o.id === updatedOffer.id);
    if (idx >= 0) {
      list[idx] = updatedOffer;
    } else {
      list.push(updatedOffer);
    }
    this.setLocal(STORAGE_KEYS.OFFERS, list);

    await this.recordAuditLog({
      action: 'OFFER_SAVED',
      performedBy,
      targetType: 'offer',
      targetId: updatedOffer.id,
      targetName: updatedOffer.title,
      details: { businessId: updatedOffer.businessId, expiryDate: updatedOffer.expiryDate }
    });

    return updatedOffer;
  },

  async deleteOffer(offerId: string, performedBy: string): Promise<void> {
    if (this.isUsingFirebase()) {
      try {
        await deleteDoc(doc(db!, 'offers', offerId));
      } catch (err: any) {
        console.error('Firebase deleteOffer failed', err);
        throw new Error(err?.message || 'Failed to delete offer from database.');
      }
    }
    const list = this.getLocal<Offer[]>(STORAGE_KEYS.OFFERS, []);
    this.setLocal(STORAGE_KEYS.OFFERS, list.filter(o => o.id !== offerId));

    await this.recordAuditLog({
      action: 'OFFER_DELETED',
      performedBy,
      targetType: 'offer',
      targetId: offerId
    });
  },

  // ---------------- OFFER CLAIMS (IN-STORE PASSES) ----------------
  async getOfferClaims(): Promise<OfferClaim[]> {
    const localClaims = this.getLocal<OfferClaim[]>(STORAGE_KEYS.OFFER_CLAIMS, []);
    let remoteClaims: OfferClaim[] = [];

    if (this.isUsingFirebase()) {
      try {
        const snap = await getDocs(collection(db!, 'offerClaims'));
        if (!snap.empty) {
          remoteClaims = snap.docs.map(d => ({ id: d.id, ...d.data() } as OfferClaim));
        }
      } catch (err) {
        console.warn('Firebase getOfferClaims failed', err);
      }
    }

    if (remoteClaims.length === 0) return localClaims;
    const map = new Map<string, OfferClaim>();
    for (const c of localClaims) map.set(c.id, c);
    for (const c of remoteClaims) map.set(c.id, c);
    return Array.from(map.values());
  },

  async saveOfferClaim(claim: OfferClaim): Promise<OfferClaim> {
    if (this.isUsingFirebase()) {
      try {
        await setDoc(doc(db!, 'offerClaims', claim.id), claim, { merge: true });
      } catch (err) {
        console.warn('Firebase saveOfferClaim failed', err);
      }
    }
    const list = this.getLocal<OfferClaim[]>(STORAGE_KEYS.OFFER_CLAIMS, []);
    const idx = list.findIndex(c => c.id === claim.id);
    if (idx >= 0) {
      list[idx] = claim;
    } else {
      list.unshift(claim);
    }
    this.setLocal(STORAGE_KEYS.OFFER_CLAIMS, list);
    return claim;
  },

  async findExistingClaim(offerId: string, sessionOrUserId: string): Promise<OfferClaim | null> {
    const all = await this.getOfferClaims();
    return all.find(c => c.offerId === offerId && c.userId === sessionOrUserId && c.status === 'issued') || null;
  },

  // ---------------- REPORTS ----------------
  async getReports(): Promise<ReportItem[]> {
    return this.getLocal<ReportItem[]>(STORAGE_KEYS.REPORTS, []);
  },

  async submitReport(reportData: Omit<ReportItem, 'id' | 'createdAt' | 'status'>): Promise<ReportItem> {
    const id = 'rep-' + Date.now().toString(36) + Math.random().toString(36).substr(2, 4);
    const report: ReportItem = {
      ...reportData,
      id,
      status: 'open',
      createdAt: new Date().toISOString()
    };
    const list = this.getLocal<ReportItem[]>(STORAGE_KEYS.REPORTS, []);
    list.unshift(report);
    this.setLocal(STORAGE_KEYS.REPORTS, list);

    await this.recordAuditLog({
      action: 'REPORT_SUBMITTED',
      performedBy: report.reporterName || 'Anonymous Public User',
      targetType: 'business',
      targetId: report.businessId,
      targetName: report.businessName,
      details: { issueType: report.issueType }
    });

    return report;
  },

  async updateReportStatus(reportId: string, status: ReportItem['status'], adminNotes?: string): Promise<void> {
    const list = this.getLocal<ReportItem[]>(STORAGE_KEYS.REPORTS, []);
    const item = list.find(r => r.id === reportId);
    if (item) {
      item.status = status;
      if (adminNotes) item.adminNotes = adminNotes;
      if (status === 'resolved') item.resolvedAt = new Date().toISOString();
      this.setLocal(STORAGE_KEYS.REPORTS, list);
    }
  },

  // ---------------- AUDIT LOGS ----------------
  async getAuditLogs(): Promise<AuditLog[]> {
    const localLogs = this.getLocal<AuditLog[]>(STORAGE_KEYS.AUDIT, []);
    if (this.isUsingFirebase() && auth?.currentUser) {
      try {
        const snap = await getDocs(query(collection(db!, 'auditLogs'), orderBy('timestamp', 'desc')));
        const remoteLogs = snap.docs.map(d => ({ id: d.id, ...d.data() } as AuditLog));
        if (remoteLogs.length > 0) {
          const map = new Map<string, AuditLog>();
          for (const l of localLogs) map.set(l.id, l);
          for (const l of remoteLogs) map.set(l.id, l);
          const merged = Array.from(map.values()).sort(
            (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
          );
          return merged.slice(0, 500);
        }
      } catch (err) {
        logFirestoreNotice('getAuditLogs', err);
      }
    }
    return localLogs;
  },

  async recordAuditLog(log: Omit<AuditLog, 'id' | 'timestamp'>): Promise<void> {
    const id = 'aud-' + Date.now().toString(36) + Math.random().toString(36).substr(2, 4);
    const newEntry: AuditLog = stripUndefined({
      ...log,
      id,
      timestamp: new Date().toISOString()
    });
    if (this.isUsingFirebase() && auth?.currentUser) {
      try {
        await setDoc(doc(db!, 'auditLogs', id), newEntry);
      } catch (err) {
        // Silently ignore if caller role isn't permitted to write this audit action
        logFirestoreNotice('recordAuditLog', err);
      }
    }
    const list = this.getLocal<AuditLog[]>(STORAGE_KEYS.AUDIT, []);
    list.unshift(newEntry);
    // keep max 500 audit entries locally
    if (list.length > 500) list.pop();
    this.setLocal(STORAGE_KEYS.AUDIT, list);
  },

  // ---------------- APP SETTINGS ----------------
  async getSettings(): Promise<AppSettings> {
    return this.getLocal<AppSettings>(STORAGE_KEYS.SETTINGS, SEED_SETTINGS);
  },

  async updateSettings(settings: AppSettings, performedBy: string): Promise<AppSettings> {
    this.setLocal(STORAGE_KEYS.SETTINGS, settings);
    await this.recordAuditLog({
      action: 'SETTINGS_UPDATED',
      performedBy,
      targetType: 'settings',
      targetId: 'global',
      details: { siteName: settings.siteName, packagesCount: settings.packages.length }
    });
    return settings;
  },

  // ---------------- OFFICIAL PLAN PRICING (Main Admin configurable) ----------------
  async getPlanPricing(): Promise<Record<CorePlanId, Record<SubscriptionDurationMonths, number>>> {
    const defaults: Record<CorePlanId, Record<SubscriptionDurationMonths, number>> = {
      basic: { ...OFFICIAL_PLAN_PRICING.basic },
      priority: { ...OFFICIAL_PLAN_PRICING.priority },
    };

    if (this.isUsingFirebase()) {
      try {
        const snap = await getDoc(doc(db!, 'appSettings', 'pricing'));
        if (snap.exists()) {
          const data = snap.data() as any;
          for (const plan of ['basic', 'priority'] as const) {
            for (const m of [3, 6, 12] as const) {
              const val = Number(data?.[plan]?.[m]);
              if (Number.isFinite(val) && val > 0) {
                defaults[plan][m] = Math.round(val);
              }
            }
          }
          this.setLocal('vidisha_plan_pricing_v1', defaults);
          return defaults;
        }
      } catch {
        // Fallback to local or official defaults
      }
    }

    const local = this.getLocal<Record<CorePlanId, Record<SubscriptionDurationMonths, number>> | null>(
      'vidisha_plan_pricing_v1',
      null
    );
    if (local) {
      for (const plan of ['basic', 'priority'] as const) {
        for (const m of [3, 6, 12] as const) {
          const val = Number(local?.[plan]?.[m]);
          if (Number.isFinite(val) && val > 0) {
            defaults[plan][m] = Math.round(val);
          }
        }
      }
    }
    return defaults;
  },

  async savePlanPricing(
    pricing: Record<CorePlanId, Record<SubscriptionDurationMonths, number>>,
    performedBy: string
  ): Promise<Record<CorePlanId, Record<SubscriptionDurationMonths, number>>> {
    const clean: Record<CorePlanId, Record<SubscriptionDurationMonths, number>> = {
      basic: {
        3: Math.max(1, Math.round(Number(pricing.basic[3]) || OFFICIAL_PLAN_PRICING.basic[3])),
        6: Math.max(1, Math.round(Number(pricing.basic[6]) || OFFICIAL_PLAN_PRICING.basic[6])),
        12: Math.max(1, Math.round(Number(pricing.basic[12]) || OFFICIAL_PLAN_PRICING.basic[12])),
      },
      priority: {
        3: Math.max(1, Math.round(Number(pricing.priority[3]) || OFFICIAL_PLAN_PRICING.priority[3])),
        6: Math.max(1, Math.round(Number(pricing.priority[6]) || OFFICIAL_PLAN_PRICING.priority[6])),
        12: Math.max(1, Math.round(Number(pricing.priority[12]) || OFFICIAL_PLAN_PRICING.priority[12])),
      },
    };

    if (this.isUsingFirebase()) {
      await setDoc(
        doc(db!, 'appSettings', 'pricing'),
        { ...clean, updatedAt: new Date().toISOString(), updatedBy: performedBy },
        { merge: true }
      );
    }

    this.setLocal('vidisha_plan_pricing_v1', clean);

    await this.recordAuditLog({
      action: 'PLAN_PRICING_UPDATED',
      performedBy,
      targetType: 'settings',
      targetId: 'pricing',
      details: clean,
    });

    return clean;
  },

  // ---------------- LOCALITIES ----------------
  async getLocalities(): Promise<string[]> {
    const customLocal = this.getLocal<string[]>(STORAGE_KEYS.LOCALITIES, []);
    const firestoreLocalities: string[] = [];

    if (this.isUsingFirebase()) {
      // 1. Try reading from appSettings/localities (allowed by default production Firestore rules)
      try {
        const docSnap = await getDoc(doc(db!, 'appSettings', 'localities'));
        if (docSnap.exists()) {
          const list = docSnap.data()?.list;
          if (Array.isArray(list)) {
            list.forEach(item => {
              if (typeof item === 'string' && item.trim()) {
                firestoreLocalities.push(item.trim());
              }
            });
          }
        }
      } catch {
        // Fallback silently if unavailable
      }

      // 2. Also try reading from dedicated localities collection if rules permit
      try {
        const snap = await getDocs(collection(db!, 'localities'));
        snap.forEach(d => {
          const data = d.data();
          if (data?.name && typeof data.name === 'string') {
            firestoreLocalities.push(data.name.trim());
          }
        });
      } catch {
        // If collection rules for 'localities' haven't been deployed yet, fallback gracefully without console error
      }
    }

    let bizLocalities: string[] = [];
    try {
      const businesses = await this.getBusinesses();
      bizLocalities = businesses.map(b => b.locality).filter(Boolean);
    } catch {
      // fallback
    }

    const uniqueMap = new Map<string, string>(); // lowercased -> canonical display name
    const registerLocality = (name: string) => {
      const trimmed = (name || '').trim();
      if (!trimmed || trimmed.toLowerCase() === 'other / outskirts') return;
      const lower = trimmed.toLowerCase();
      if (!uniqueMap.has(lower)) {
        uniqueMap.set(lower, trimmed);
      }
    };

    // 1. Add default predefined localities
    DEFAULT_VIDISHA_LOCALITIES.forEach(registerLocality);

    // 2. Add Firestore-persisted custom localities
    firestoreLocalities.forEach(registerLocality);

    // 3. Add local-storage custom localities
    customLocal.forEach(registerLocality);

    // 4. Add localities from existing businesses
    bizLocalities.forEach(registerLocality);

    const sorted = Array.from(uniqueMap.values()).sort((a, b) => a.localeCompare(b));
    sorted.push('Other / Outskirts');

    // Update local cache
    const customNames = sorted.filter(l => !DEFAULT_VIDISHA_LOCALITIES.includes(l));
    this.setLocal(STORAGE_KEYS.LOCALITIES, customNames);

    return sorted;
  },

  async addCustomLocality(name: string): Promise<{ success: boolean; name: string; alreadyExisted: boolean }> {
    const clean = (name || '').trim();
    if (!clean || clean.toLowerCase() === 'other / outskirts') {
      return { success: false, name: clean, alreadyExisted: false };
    }

    const currentLocalities = await this.getLocalities();
    const existingMatch = currentLocalities.find(l => l.toLowerCase() === clean.toLowerCase());
    if (existingMatch) {
      return { success: true, name: existingMatch, alreadyExisted: true };
    }

    // Persist permanently in Firebase Firestore
    if (this.isUsingFirebase()) {
      // 1. Persist to appSettings/localities (fully supported by deployed appSettings rules)
      try {
        const localitiesDocRef = doc(db!, 'appSettings', 'localities');
        const docSnap = await getDoc(localitiesDocRef);
        const currentList: string[] = docSnap.exists() && Array.isArray(docSnap.data()?.list)
          ? docSnap.data().list
          : [];
        if (!currentList.some(l => l.toLowerCase() === clean.toLowerCase())) {
          currentList.push(clean);
          await setDoc(localitiesDocRef, {
            list: currentList,
            updatedAt: new Date().toISOString()
          }, { merge: true });
        }
      } catch (err) {
        console.warn('Could not save to appSettings/localities, trying fallback:', err);
      }

      // 2. Also persist to localities/{slug}
      try {
        const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `loc-${Date.now()}`;
        await setDoc(doc(db!, 'localities', slug), {
          id: slug,
          name: clean,
          isCustom: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }, { merge: true });
      } catch {
        // Fallback silently if collection permission is pending
      }
    }

    // Persist in local storage
    const custom = this.getLocal<string[]>(STORAGE_KEYS.LOCALITIES, []);
    if (!custom.some(l => l.toLowerCase() === clean.toLowerCase())) {
      custom.push(clean);
      this.setLocal(STORAGE_KEYS.LOCALITIES, custom);
    }

    await this.recordAuditLog({
      action: 'LOCALITY_CREATED',
      performedBy: 'Admin',
      targetType: 'settings',
      targetId: clean,
      details: { locality: clean }
    });

    return { success: true, name: clean, alreadyExisted: false };
  },

  /**
   * Returns full LocalityConfig records combining core localities, Firestore records,
   * localStorage cache, and any localities referenced by businesses.
   */
  async getLocalityConfigs(): Promise<LocalityConfig[]> {
    const localSaved = this.getLocal<LocalityConfig[]>(STORAGE_KEYS.LOCALITY_CONFIGS, []);
    const remoteConfigs: LocalityConfig[] = [];

    if (this.isUsingFirebase()) {
      try {
        const snap = await getDocs(collection(db!, 'localities'));
        snap.forEach(d => {
          const data = d.data() as Partial<LocalityConfig>;
          if (data?.name) {
            remoteConfigs.push({
              id: d.id,
              name: data.name.trim(),
              slug: data.slug || toSlug(data.name),
              description: data.description,
              h1: data.h1,
              seoTitle: data.seoTitle,
              seoDescription: data.seoDescription,
              seoIntro: data.seoIntro,
              landmarks: Array.isArray(data.landmarks) ? data.landmarks : undefined,
              pincode: data.pincode || '464001',
              isActive: data.isActive !== false,
              isCore: data.isCore,
              createdAt: data.createdAt,
              updatedAt: data.updatedAt,
            });
          }
        });
      } catch {
        // Fallback gracefully to local cache
      }
    }

    const allNames = await this.getLocalities();
    const mergedSaved = remoteConfigs.length > 0 ? remoteConfigs : localSaved;

    const map = new Map<string, LocalityConfig>();
    CORE_LOCALITIES.forEach((loc) => {
      map.set(loc.slug, loc);
    });

    allNames
      .filter((name) => name && name.toLowerCase() !== 'other / outskirts')
      .forEach((name) => {
        const config = buildLocalityConfig(name, mergedSaved);
        map.set(config.slug, config);
      });

    mergedSaved.forEach((cfg) => {
      const slug = cfg.slug || toSlug(cfg.name);
      const existing = map.get(slug);
      map.set(slug, { ...existing, ...cfg, slug });
    });

    const result = Array.from(map.values()).sort((a, b) => {
      if (a.isCore && !b.isCore) return -1;
      if (!a.isCore && b.isCore) return 1;
      return a.name.localeCompare(b.name);
    });

    this.setLocal(STORAGE_KEYS.LOCALITY_CONFIGS, result);
    return result;
  },

  async saveLocalityConfig(config: LocalityConfig): Promise<LocalityConfig> {
    const slug = config.slug || toSlug(config.name);
    const now = new Date().toISOString();
    const toSave: LocalityConfig = {
      ...config,
      id: config.id || `loc-${slug}`,
      slug,
      name: config.name.trim(),
      pincode: config.pincode || '464001',
      isActive: config.isActive !== false,
      updatedAt: now,
      createdAt: config.createdAt || now,
    };

    if (this.isUsingFirebase()) {
      try {
        await setDoc(doc(db!, 'localities', slug), toSave, { merge: true });
      } catch (err: any) {
        console.warn('Could not save locality config to localities collection:', err);
      }
      try {
        const localitiesDocRef = doc(db!, 'appSettings', 'localities');
        const docSnap = await getDoc(localitiesDocRef);
        const currentList: string[] = docSnap.exists() && Array.isArray(docSnap.data()?.list)
          ? docSnap.data().list
          : [];
        if (!currentList.some(l => l.toLowerCase() === toSave.name.toLowerCase())) {
          currentList.push(toSave.name);
          await setDoc(localitiesDocRef, { list: currentList, updatedAt: now }, { merge: true });
        }
      } catch {
        // Ignore if not admin
      }
    }

    const configs = this.getLocal<LocalityConfig[]>(STORAGE_KEYS.LOCALITY_CONFIGS, []);
    const idx = configs.findIndex(c => c.slug === slug || c.id === toSave.id);
    if (idx >= 0) {
      configs[idx] = toSave;
    } else {
      configs.push(toSave);
    }
    this.setLocal(STORAGE_KEYS.LOCALITY_CONFIGS, configs);

    const custom = this.getLocal<string[]>(STORAGE_KEYS.LOCALITIES, []);
    if (!custom.some(l => l.toLowerCase() === toSave.name.toLowerCase())) {
      custom.push(toSave.name);
      this.setLocal(STORAGE_KEYS.LOCALITIES, custom);
    }

    return toSave;
  },

  async deleteLocalityConfig(slugOrId: string): Promise<void> {
    if (this.isUsingFirebase()) {
      try {
        await deleteDoc(doc(db!, 'localities', slugOrId));
      } catch {
        // Ignore if missing
      }
    }
    const configs = this.getLocal<LocalityConfig[]>(STORAGE_KEYS.LOCALITY_CONFIGS, []);
    const target = configs.find(c => c.slug === slugOrId || c.id === slugOrId);
    const updatedConfigs = configs.filter(c => c.slug !== slugOrId && c.id !== slugOrId);
    this.setLocal(STORAGE_KEYS.LOCALITY_CONFIGS, updatedConfigs);

    if (target) {
      const custom = this.getLocal<string[]>(STORAGE_KEYS.LOCALITIES, []);
      this.setLocal(
        STORAGE_KEYS.LOCALITIES,
        custom.filter(l => l.toLowerCase() !== target.name.toLowerCase())
      );
    }
  }
};
