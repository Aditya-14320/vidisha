import { Business, Category } from '../types';
import type { SEOCategoryConfig } from '../data/seoCategoryData';
import { getEffectiveEntitlement } from './subscriptionHelpers';

/**
 * Generates a clean URL-safe slug from any label.
 */
export function toSlug(value: string): string {
  return (value || '')
    .toLowerCase()
    .trim()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const LOCALITY_ALIAS_MAP: Record<string, string> = {
  kharipathak: 'khariphatak',
  'khari phatak': 'khariphatak',
  'khari pathak': 'khariphatak',
  ahmadpur: 'ahmedpur road',
  'ahmadpur road': 'ahmedpur road',
  'ahmedpur road': 'ahmedpur road',
  'bada bazaar': 'bada bazar',
  'bara bazar': 'bada bazar',
  'barabazar': 'bada bazar',
  'tilak chawk': 'tilak chowk',
};

/**
 * Normalizes locality names so common Vidisha spelling variations match consistently.
 */
export function normalizeLocalityName(value: string): string {
  const cleaned = (value || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return LOCALITY_ALIAS_MAP[cleaned] || cleaned;
}

/**
 * Checks whether a business locality matches a target locality name or slug.
 */
export function localityMatches(businessLocality: string | undefined, targetLocalityOrSlug: string): boolean {
  if (!businessLocality || !targetLocalityOrSlug) return false;
  const normBiz = normalizeLocalityName(businessLocality);
  const normTarget = normalizeLocalityName(targetLocalityOrSlug);

  if (normBiz === normTarget) return true;
  if (toSlug(normBiz) === toSlug(normTarget)) return true;
  return normBiz.includes(normTarget) || normTarget.includes(normBiz);
}

/**
 * Single source of truth for whether a business listing is publicly active, approved,
 * and eligible to appear on public pages and in search engine sitemaps.
 *
 * Respects all 5 subscription scenarios:
 * - Standard Lifetime -> permanently active
 * - Premium Monthly/Yearly only -> active until expiry, inactive after
 * - Standard Lifetime + Premium -> remains active after Premium expiry (auto-downgrades)
 * - Legacy `complete` records -> preserved as active Standard Lifetime
 */
export function isBusinessPublished(biz: Business | null | undefined, now: Date = new Date()): boolean {
  if (!biz) return false;
  return getEffectiveEntitlement(biz, now).isPubliclyActive;
}

/**
 * Maps 1:1 categories that have a dedicated high-intent landing page URL so canonicals
 * remain consistent across the site and avoid duplicate-content cannibalization.
 */
export const CATEGORY_TO_CANONICAL_SEO_PATH: Record<string, string> = {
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

/**
 * Returns the canonical path for a category page.
 */
export function getCategoryCanonicalPath(category: Pick<Category, 'id' | 'slug'>): string {
  if (category.id && CATEGORY_TO_CANONICAL_SEO_PATH[category.id]) {
    return CATEGORY_TO_CANONICAL_SEO_PATH[category.id];
  }
  return `/category/${category.slug || category.id}`;
}

/**
 * Returns the canonical path for an individual business listing.
 */
export function getBusinessCanonicalPath(biz: Pick<Business, 'id' | 'slug'>): string {
  return `/business/${(biz.slug || biz.id).trim()}`;
}

/**
 * Returns the canonical path for a locality page.
 */
export function getLocalityCanonicalPath(localityNameOrSlug: string): string {
  return `/locality/${toSlug(localityNameOrSlug)}`;
}

function matchesKeywordWordBoundary(haystack: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').trim();
  if (!escaped) return false;
  return new RegExp(`\\b${escaped}\\b`, 'i').test(haystack);
}

/**
 * Shared matcher determining whether a published business belongs on an SEO category landing page.
 */
export function businessMatchesSEOPage(
  page: Pick<SEOCategoryConfig, 'key' | 'categoryId' | 'matchCategoryIds' | 'matchKeywords' | 'matchAllPublished'>,
  biz: Business,
  matchedCategoryId?: string
): boolean {
  if (page.matchAllPublished) {
    return true;
  }

  const targetCategoryIds = new Set<string>([
    page.categoryId,
    ...(page.matchCategoryIds || []),
    ...(matchedCategoryId ? [matchedCategoryId] : []),
  ]);

  const keywords = page.matchKeywords || [];
  const haystack = [
    biz.name,
    biz.categoryName,
    biz.subcategory || '',
    biz.description,
    ...(biz.services || []),
    ...(biz.catalog || []).map((c) => c.name),
  ].join(' ');

  if (targetCategoryIds.has(biz.categoryId)) {
    if (page.key === 'mobiles' && biz.categoryId === 'cat-electronics') {
      return keywords.some((kw) => matchesKeywordWordBoundary(haystack, kw));
    }
    if (page.key === 'cafes' && biz.categoryId === 'cat-restaurants') {
      return keywords.some((kw) => matchesKeywordWordBoundary(haystack, kw));
    }
    if (page.key === 'medicalStores' && (biz.categoryId === 'cat-hospitals' || biz.categoryId === 'cat-doctors')) {
      return keywords.some((kw) => matchesKeywordWordBoundary(haystack, kw));
    }
    return true;
  }

  if (keywords.length > 0) {
    return keywords.some((kw) => matchesKeywordWordBoundary(haystack, kw));
  }

  return false;
}
