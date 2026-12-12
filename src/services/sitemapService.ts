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

    // 1. Core Homepage & Discovery Hubs
    addUrl({
      loc: `${SITE_URL}/`,
      lastmod: today,
      changefreq: 'daily',
      priority: 1.0,
    });

    addUrl({
      loc: `${SITE_URL}/categories`,
      lastmod: today,
      changefreq: 'weekly',
      priority: 0.8,
    });

    addUrl({
      loc: `${SITE_URL}/localities`,
      lastmod: today,
      changefreq: 'weekly',
      priority: 0.8,
    });

    // 2. High-Intent Category SEO Landing Pages (only if at least 1 published business matches)
    Object.values(SEO_CATEGORY_PAGES).forEach((page) => {
      if (publishedBusinesses.some((biz) => businessMatchesSEOPage(page, biz))) {
        addUrl({
          loc: `${SITE_URL}${page.path}`,
          lastmod: today,
          changefreq: 'daily',
          priority: 0.9,
        });
      }
    });

    // 3. Active Categories (only non-empty categories with >= 1 published business; deduplicated via canonical path)
    categories
      .filter((c) => c && c.isActive !== false && c.slug)
      .forEach((cat) => {
        const hasBusinesses = publishedBusinesses.some((b) => b.categoryId === cat.id);
        if (hasBusinesses) {
          addUrl({
            loc: `${SITE_URL}${getCategoryCanonicalPath(cat)}`,
            lastmod: today,
            changefreq: 'weekly',
            priority: 0.8,
          });
        }
      });

    // 4. Locality SEO Pages (only non-empty localities with >= 1 published business)
    const activeLocalities = localities.filter((l) => l && l.isActive !== false);
    activeLocalities.forEach((loc) => {
      const hasBusinesses = publishedBusinesses.some(
        (b) => localityMatches(b.locality, loc.name) || localityMatches(b.locality, loc.slug)
      );
      if (hasBusinesses) {
        addUrl({
          loc: `${SITE_URL}${getLocalityCanonicalPath(loc.slug || loc.name)}`,
          lastmod: today,
          changefreq: 'weekly',
          priority: 0.8,
        });
      }
    });

    // 5. Special Discovery & Transactional Pages
    addUrl({ loc: `${SITE_URL}/offers`, lastmod: today, changefreq: 'daily', priority: 0.8 });
    addUrl({ loc: `${SITE_URL}/list-your-business`, lastmod: today, changefreq: 'monthly', priority: 0.7 });
    addUrl({ loc: `${SITE_URL}/pricing`, lastmod: today, changefreq: 'monthly', priority: 0.7 });
    addUrl({ loc: `${SITE_URL}/advertise`, lastmod: today, changefreq: 'monthly', priority: 0.7 });

    // 6. Strictly Published & Publicly Accessible Business Profiles
    publishedBusinesses.forEach((b) => {
      const bizPath = getBusinessCanonicalPath(b);
      addUrl({
        loc: `${SITE_URL}${bizPath}`,
        lastmod: b.updatedAt ? b.updatedAt.split('T')[0] : today,
        changefreq: 'weekly',
        priority: 0.8,
      });
    });

    // 7. Policy & Information Pages
    addUrl({ loc: `${SITE_URL}/contact`, lastmod: today, changefreq: 'monthly', priority: 0.4 });
    addUrl({ loc: `${SITE_URL}/listing-policy`, lastmod: today, changefreq: 'monthly', priority: 0.4 });
    addUrl({ loc: `${SITE_URL}/privacy`, lastmod: today, changefreq: 'monthly', priority: 0.3 });
    addUrl({ loc: `${SITE_URL}/terms`, lastmod: today, changefreq: 'monthly', priority: 0.3 });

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
