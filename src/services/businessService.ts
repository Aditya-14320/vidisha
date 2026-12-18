import { StorageService } from './storageService';
import { Business, SearchFilters } from '../types';
import { isBusinessPublished, localityMatches } from '../utils/seoHelpers';

type PlanTier = 'priority' | 'complete' | 'basic';

function getPlanTier(packageId?: string): PlanTier {
  const normalized = (packageId || '').trim().toLowerCase();
  if (normalized === 'priority') return 'priority';
  if (normalized === 'complete') return 'complete';
  return 'basic';
}

export function createShuffleSeed(): number {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const buf = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buf);
    return buf[0] >>> 0;
  }
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

// Initialized once per page load so Basic listings shuffle randomly on every page refresh
// while staying stable across in-page filter toggles and real-time snapshot updates.
let pageShuffleSeed: number = createShuffleSeed();

export function getPageShuffleSeed(): number {
  return pageShuffleSeed;
}

export function resetPageShuffleSeed(nextSeed?: number): number {
  pageShuffleSeed = typeof nextSeed === 'number' ? nextSeed >>> 0 : createShuffleSeed();
  return pageShuffleSeed;
}

function hashBusinessForSeed(seed: number, businessKey: string): number {
  let h = (0x811c9dc5 ^ (seed >>> 0)) >>> 0;
  for (let i = 0; i < businessKey.length; i++) {
    h ^= businessKey.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // Murmur3 32-bit finalizer for full avalanche across sequential IDs and seeds
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

function compareByName(a: Business, b: Business): number {
  return a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
}

/**
 * Sorts public business listings in strict tier order:
 * 1. Priority listings (deterministic order, always at the top)
 * 2. Complete listings (deterministic order, after Priority)
 * 3. Basic listings (randomly rotated per page load/refresh, never mixed with Priority/Complete)
 */
export function sortBusinessesByPlan(
  businesses: Business[],
  seed: number = pageShuffleSeed
): Business[] {
  const priority: Business[] = [];
  const complete: Business[] = [];
  const basic: Business[] = [];

  for (const biz of businesses) {
    const tier = getPlanTier(biz.packageId);
    if (tier === 'priority') {
      priority.push(biz);
    } else if (tier === 'complete') {
      complete.push(biz);
    } else {
      basic.push(biz);
    }
  }

  priority.sort(compareByName);
  complete.sort(compareByName);

  const activeSeed = seed >>> 0;
  const shuffledBasic = basic
    .map((biz) => ({
      biz,
      rank: hashBusinessForSeed(activeSeed, biz.id || biz.slug || biz.name),
    }))
    .sort((a, b) => a.rank - b.rank || a.biz.id.localeCompare(b.biz.id))
    .map((entry) => entry.biz);

  return [...priority, ...complete, ...shuffledBasic];
}

export const BusinessService = {
  /**
   * Get all businesses for public display.
   * Strictly filters to only approved, paid, published, and unexpired businesses,
   * and sorts them by plan tier: Priority -> Complete -> Basic (random rotation on refresh).
   */
  async getPublicBusinesses(filters: SearchFilters = {}): Promise<Business[]> {
    const all = await StorageService.getBusinesses({ onlyApproved: true });
    const now = new Date();

    const filtered = all.filter((biz) => {
      if (biz.listingExpiresAt && new Date(biz.listingExpiresAt) < now) {
        biz.paymentStatus = 'expired';
      }

      if (!isBusinessPublished(biz, now)) {
        return false;
      }

      // Filter by Category
      if (filters.categoryId && biz.categoryId !== filters.categoryId) {
        return false;
      }

      // Filter by Locality (normalized matching)
      if (filters.locality && !localityMatches(biz.locality, filters.locality)) {
        return false;
      }

      // Filter by Price Range
      if (filters.priceRange && biz.priceRange !== filters.priceRange) {
        return false;
      }

      // Filter by Query (Name, Description, Services, Catalog, Address, Locality)
      if (filters.query && filters.query.trim()) {
        const q = filters.query.toLowerCase().trim();
        const matchesName = biz.name.toLowerCase().includes(q);
        const matchesDesc = biz.description.toLowerCase().includes(q);
        const matchesLoc = biz.locality.toLowerCase().includes(q) || biz.address.toLowerCase().includes(q);
        const matchesCat = biz.categoryName.toLowerCase().includes(q);
        const matchesSubcat = (biz.subcategory || '').toLowerCase().includes(q);
        const matchesServices = biz.services?.some(s => s.toLowerCase().includes(q));
        const matchesCatalog = biz.catalog?.some(
          item => item.name.toLowerCase().includes(q) || (item.description || '').toLowerCase().includes(q)
        );

        if (!matchesName && !matchesDesc && !matchesLoc && !matchesCat && !matchesSubcat && !matchesServices && !matchesCatalog) {
          return false;
        }
      }

      return true;
    });

    return sortBusinessesByPlan(filtered);
  },

  /**
   * Retrieve the top priority businesses for a category.
   * Returns paid priority-package businesses sorted by name, capped at 10.
   */
  async getTop10ForCategory(categoryId: string): Promise<Business[]> {
    const businesses = await this.getPublicBusinesses({ categoryId });

    const priority = businesses.filter(b =>
      b.packageId === 'priority' && b.paymentStatus === 'paid'
    );

    // Sort alphabetically by name
    priority.sort((a, b) => a.name.localeCompare(b.name));

    // Cap strictly at 10 items
    return priority.slice(0, 10);
  },

  /**
   * Get featured priority businesses (clearly marked)
   */
  async getFeaturedSponsored(limit = 6): Promise<Business[]> {
    const businesses = await this.getPublicBusinesses();
    const featured = businesses.filter(b =>
      b.packageId === 'priority' && b.paymentStatus === 'paid'
    );
    return featured.slice(0, limit);
  },

  /**
   * Get popular businesses based on genuine recorded interactions (views + clicks)
   */
  async getPopularBusinesses(limit = 6): Promise<Business[]> {
    const businesses = await this.getPublicBusinesses();
    return [...businesses]
      .sort((a, b) => ((b.viewCount || 0) + (b.clickCount || 0) * 2) - ((a.viewCount || 0) + (a.clickCount || 0) * 2))
      .slice(0, limit);
  },

  /**
   * Get recently added businesses
   */
  async getRecentlyAdded(limit = 6): Promise<Business[]> {
    const businesses = await this.getPublicBusinesses();
    return [...businesses]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  },

  /**
   * Get a single business by slug or ID
   */
  async getBusinessBySlug(slug: string): Promise<Business | null> {
    const biz = await StorageService.getBusinessByIdOrSlug(slug);
    if (!biz) return null;
    return biz;
  },

  /**
   * Record interaction analytics
   */
  async recordInteraction(businessId: string, type: 'view' | 'click'): Promise<void> {
    const biz = await StorageService.getBusinessByIdOrSlug(businessId);
    if (!biz) return;
    if (type === 'view') {
      biz.viewCount = (biz.viewCount || 0) + 1;
    } else {
      biz.clickCount = (biz.clickCount || 0) + 1;
    }
    await StorageService.saveBusiness(biz);
  },

  /**
   * Admin: get all businesses including pending, rejected, and expired
   */
  async getAllForAdmin(): Promise<Business[]> {
    return StorageService.getBusinesses();
  },

  /**
   * Admin: save or update business
   */
  async saveBusiness(business: Business): Promise<Business> {
    return StorageService.saveBusiness(business);
  },

  /**
   * Admin: delete business
   */
  async deleteBusiness(businessId: string): Promise<void> {
    return StorageService.deleteBusiness(businessId);
  }
};
