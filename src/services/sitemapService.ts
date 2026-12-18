/**
 * Dynamic XML Sitemap Generator for Vidisha City Directory
 * Builds valid Google XML sitemaps using active non-empty categories, localities,
 * SEO routes, and strictly published & publicly accessible business listings.
 */

import { Business, Category, LocalityConfig } from '../types';
import { SITE_URL } from '../utils/schemaGenerator';
import { SEO_CATEGORY_PAGES } from '../data/seoCategoryData';
import { CORE_LOCALITIES } from '../data/localityData';
import {
  isBusinessPublished,
  localityMatches,
  getCategoryCanonicalPath,
  getLocalityCanonicalPath,
  getBusinessCanonicalPath,
  businessMatchesSEOPage
} from '../utils/seoHelpers';

export interface SitemapUrlEntry {
  loc: string;
  lastmod?: string;
  changefreq: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  priority: number;
}

const STATIC_PAGE_LASTMOD = '2026-12-18';

function toIsoDate(value?: string): string | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString().split('T')[0];
}

function getLatestDate(values: Array<string | undefined>, fallback: string): string {
  let latest = '';
  for (const val of values) {
    const iso = toIsoDate(val);
    if (iso && iso > latest) {
      latest = iso;
    }
  }
  return latest || fallback;
}

export const SitemapService = {
  /**
   * Generates a complete array of valid, non-empty, published sitemap URL entries.
   */
  generateUrlList(
    businesses: Business[] = [],
    categories: Category[] = [],
    localities: LocalityConfig[] = CORE_LOCALITIES
  ): SitemapUrlEntry[] {
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const urls: SitemapUrlEntry[] = [];
    const seenLocs = new Set<string>();

    const addUrl = (entry: SitemapUrlEntry) => {
      if (!seenLocs.has(entry.loc)) {
        seenLocs.add(entry.loc);
        urls.push(entry);
      }
    };

    const publishedBusinesses = businesses.filter((b) => isBusinessPublished(b, now));
    const latestSiteDate = getLatestDate(
      publishedBusinesses.map((b) => b.updatedAt || b.lastVerifiedAt || b.createdAt),
      STATIC_PAGE_LASTMOD
    );

    // 1. Core Homepage & Discovery Hubs
    addUrl({
      loc: `${SITE_URL}/`,
      lastmod: latestSiteDate,
      changefreq: 'daily',
      priority: 1.0,
    });

    addUrl({
      loc: `${SITE_URL}/categories`,
      lastmod: latestSiteDate,
      changefreq: 'weekly',
      priority: 0.8,
    });

    addUrl({
      loc: `${SITE_URL}/localities`,
      lastmod: latestSiteDate,
      changefreq: 'weekly',
      priority: 0.8,
    });

    // 2. High-Intent Category SEO Landing Pages (only if at least 1 published business matches)
    Object.values(SEO_CATEGORY_PAGES).forEach((page) => {
      const matched = publishedBusinesses.filter((biz) => businessMatchesSEOPage(page, biz));
      if (matched.length > 0) {
        addUrl({
          loc: `${SITE_URL}${page.path}`,
          lastmod: getLatestDate(
            matched.map((b) => b.updatedAt || b.lastVerifiedAt || b.createdAt),
            latestSiteDate
          ),
          changefreq: 'daily',
          priority: 0.9,
        });
      }
    });

    // 3. Active Categories (only non-empty categories with >= 1 published business; deduplicated via canonical path)
    categories
      .filter((c) => c && c.isActive !== false && c.slug)
      .forEach((cat) => {
        const matched = publishedBusinesses.filter((b) => b.categoryId === cat.id);
        if (matched.length > 0) {
          addUrl({
            loc: `${SITE_URL}${getCategoryCanonicalPath(cat)}`,
            lastmod: getLatestDate(
              [cat.updatedAt, ...matched.map((b) => b.updatedAt || b.lastVerifiedAt || b.createdAt)],
              latestSiteDate
            ),
            changefreq: 'weekly',
            priority: 0.8,
          });
        }
      });

    // 4. Locality SEO Pages (only non-empty localities with >= 1 published business)
    const activeLocalities = localities.filter((l) => l && l.isActive !== false);
    activeLocalities.forEach((loc) => {
      const matched = publishedBusinesses.filter(
        (b) => localityMatches(b.locality, loc.name) || localityMatches(b.locality, loc.slug)
      );
      if (matched.length > 0) {
        addUrl({
          loc: `${SITE_URL}${getLocalityCanonicalPath(loc.slug || loc.name)}`,
          lastmod: getLatestDate(
            [loc.updatedAt, ...matched.map((b) => b.updatedAt || b.lastVerifiedAt || b.createdAt)],
            latestSiteDate
          ),
          changefreq: 'weekly',
          priority: 0.8,
        });
      }
    });

    // 5. Special Discovery & Transactional Pages
    addUrl({ loc: `${SITE_URL}/offers`, lastmod: latestSiteDate, changefreq: 'daily', priority: 0.8 });
    addUrl({ loc: `${SITE_URL}/list-your-business`, lastmod: STATIC_PAGE_LASTMOD, changefreq: 'monthly', priority: 0.7 });
    addUrl({ loc: `${SITE_URL}/pricing`, lastmod: STATIC_PAGE_LASTMOD, changefreq: 'monthly', priority: 0.7 });
    addUrl({ loc: `${SITE_URL}/advertise`, lastmod: STATIC_PAGE_LASTMOD, changefreq: 'monthly', priority: 0.7 });

    // 6. Strictly Published & Publicly Accessible Business Profiles
    publishedBusinesses.forEach((b) => {
      const bizPath = getBusinessCanonicalPath(b);
      addUrl({
        loc: `${SITE_URL}${bizPath}`,
        lastmod: toIsoDate(b.updatedAt || b.lastVerifiedAt || b.createdAt) || today,
        changefreq: 'weekly',
        priority: 0.8,
      });
    });

    // 7. Policy & Information Pages
    addUrl({ loc: `${SITE_URL}/contact`, lastmod: STATIC_PAGE_LASTMOD, changefreq: 'monthly', priority: 0.4 });
    addUrl({ loc: `${SITE_URL}/listing-policy`, lastmod: STATIC_PAGE_LASTMOD, changefreq: 'monthly', priority: 0.4 });
    addUrl({ loc: `${SITE_URL}/privacy`, lastmod: STATIC_PAGE_LASTMOD, changefreq: 'monthly', priority: 0.3 });
    addUrl({ loc: `${SITE_URL}/terms`, lastmod: STATIC_PAGE_LASTMOD, changefreq: 'monthly', priority: 0.3 });

    return urls;
  },

  /**
   * Generates standard XML string from URL list
   */
  generateSitemapXml(
    businesses: Business[] = [],
    categories: Category[] = [],
    localities: LocalityConfig[] = CORE_LOCALITIES
  ): string {
    const urls = this.generateUrlList(businesses, categories, localities);

    const xmlLines = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
      '        xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"',
      '        xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9 http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd">',
    ];

    urls.forEach((u) => {
      xmlLines.push('  <url>');
      xmlLines.push(`    <loc>${u.loc}</loc>`);
      if (u.lastmod) {
        xmlLines.push(`    <lastmod>${u.lastmod}</lastmod>`);
      }
      xmlLines.push(`    <changefreq>${u.changefreq}</changefreq>`);
      xmlLines.push(`    <priority>${u.priority.toFixed(1)}</priority>`);
      xmlLines.push('  </url>');
    });

    xmlLines.push('</urlset>');
    return xmlLines.join('\n');
  },

  /**
   * Client-side download trigger for admin panel
   */
  downloadSitemapXml(
    businesses: Business[] = [],
    categories: Category[] = [],
    localities: LocalityConfig[] = CORE_LOCALITIES
  ): void {
    const xml = this.generateSitemapXml(businesses, categories, localities);
    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sitemap.xml';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },
};
