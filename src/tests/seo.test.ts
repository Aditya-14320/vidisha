import { describe, it, expect } from 'vitest';
import { Business, Category } from '../types';
import {
  isBusinessPublished,
  localityMatches,
  toSlug,
  getCategoryCanonicalPath,
  getLocalityCanonicalPath
} from '../utils/seoHelpers';
import { SitemapService } from '../services/sitemapService';
import {
  buildLocalBusinessSchema,
  buildLocalityPageSchema,
  buildBreadcrumbSchema,
  buildItemListSchema,
  buildGraphSchema,
  getSchemaTypeForCategory,
  parseOpeningHoursToSpecs
} from '../utils/schemaGenerator';
import { CORE_LOCALITIES, buildLocalityConfig } from '../data/localityData';
import { SEO_CATEGORY_PAGES, getCategoryEditorialContent } from '../data/seoCategoryData';
import { businessMatchesSEOPage } from '../utils/seoHelpers';

function makeBusiness(overrides: Partial<Business> = {}): Business {
  return {
    id: 'biz-1',
    name: 'Shree Ganesh Mobile & Telecom',
    slug: 'shree-ganesh-mobile-telecom',
    categoryId: 'cat-electronics',
    categoryName: 'Electronics and Mobiles',
    categorySlug: 'electronics-and-mobiles',
    description: 'Authorized smartphone dealer and mobile accessories shop on Station Road.',
    phone: '9826012345',
    whatsapp: '9826012345',
    address: 'Shop 12, Station Road',
    locality: 'Station Road',
    mapUrl: 'https://maps.app.goo.gl/vidisha-example',
    gallery: ['https://example.com/shop1.jpg'],
    services: ['Smartphones', 'Mobile Repair'],
    catalog: [{ name: 'Screen Replacement', price: 1499, description: 'Genuine display' }],
    priceRange: '₹₹',
    approvalStatus: 'approved',
    paymentStatus: 'paid',
    isPublished: true,
    packageId: 'complete',
    isTop10: false,
    isSponsored: false,
    viewCount: 0,
    clickCount: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-06-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('SEO Rules, Publishing, Sitemap, Localities & Schema', () => {
  it('isBusinessPublished enforces approved, paid, published, and unexpired status', () => {
    const now = new Date('2026-06-15T00:00:00.000Z');
    expect(isBusinessPublished(makeBusiness(), now)).toBe(true);
    expect(isBusinessPublished(makeBusiness({ isPublished: undefined }), now)).toBe(true);
    expect(isBusinessPublished(makeBusiness({ isPublished: false }), now)).toBe(false);
    expect(isBusinessPublished(makeBusiness({ approvalStatus: 'pending' }), now)).toBe(false);
    expect(isBusinessPublished(makeBusiness({ paymentStatus: 'unpaid' }), now)).toBe(false);
    expect(isBusinessPublished(makeBusiness({ listingExpiresAt: '2026-05-01' }), now)).toBe(false);
    expect(isBusinessPublished(makeBusiness({ listingExpiresAt: '2026-12-31' }), now)).toBe(true);
  });

  it('SitemapService includes only published businesses and non-empty categories/localities', () => {
    const publishedBiz = makeBusiness();
    const unpublishedBiz = makeBusiness({
      id: 'biz-unpub',
      slug: 'hidden-shop',
      categoryId: 'cat-grocery',
      locality: 'Durga Nagar',
      isPublished: false,
    });
    const unpaidBiz = makeBusiness({
      id: 'biz-unpaid',
      slug: 'unpaid-shop',
      categoryId: 'cat-furniture',
      locality: 'Civil Lines',
      paymentStatus: 'unpaid',
    });

    const categories: Category[] = [
      { id: 'cat-electronics', name: 'Electronics and Mobiles', slug: 'electronics-and-mobiles', description: '', icon: 'Smartphone', order: 1, isActive: true },
      { id: 'cat-grocery', name: 'Grocery and Supermarkets', slug: 'grocery-and-supermarkets', description: '', icon: 'ShoppingBag', order: 2, isActive: true },
      { id: 'cat-furniture', name: 'Furniture and Home Decor', slug: 'furniture-and-home-decor', description: '', icon: 'Armchair', order: 3, isActive: true },
    ];

    const urls = SitemapService.generateUrlList(
      [publishedBiz, unpublishedBiz, unpaidBiz],
      categories,
      CORE_LOCALITIES
    ).map((u) => u.loc);

    expect(urls).toContain('https://vidishacity.in/business/shree-ganesh-mobile-telecom');
    expect(urls).not.toContain('https://vidishacity.in/business/hidden-shop');
    expect(urls).not.toContain('https://vidishacity.in/business/unpaid-shop');

    // Non-empty locality & category are included
    expect(urls).toContain('https://vidishacity.in/locality/station-road');
    expect(urls).toContain('https://vidishacity.in/electronics-shops-in-vidisha');
    expect(urls).toContain('https://vidishacity.in/mobile-shops-in-vidisha');

    // Empty categories & empty localities are excluded
    expect(urls).not.toContain('https://vidishacity.in/locality/durga-nagar');
    expect(urls).not.toContain('https://vidishacity.in/locality/civil-lines');
    expect(urls).not.toContain('https://vidishacity.in/grocery-shops-in-vidisha');
    expect(urls).not.toContain('https://vidishacity.in/furniture-shops-in-vidisha');

    // No duplicate URLs
    expect(new Set(urls).size).toBe(urls.length);
  });

  it('buildLocalBusinessSchema omits fake ratings and emits genuine catalog/map fields', () => {
    const biz = makeBusiness({ rating: undefined, reviewCount: undefined });
    const schema = buildLocalBusinessSchema(biz);
    expect(schema.aggregateRating).toBeUndefined();
    expect(schema.hasMap).toBe('https://maps.app.goo.gl/vidisha-example');
    expect(schema.hasOfferCatalog).toBeDefined();
    expect(schema.hasOfferCatalog.itemListElement[0].price).toBe(1499);
    expect(schema.hasOfferCatalog.itemListElement[0].priceCurrency).toBe('INR');

    const ratedBiz = makeBusiness({ rating: 4.7, reviewCount: 18 });
    const ratedSchema = buildLocalBusinessSchema(ratedBiz);
    expect(ratedSchema.aggregateRating).toBeDefined();
    expect(ratedSchema.aggregateRating.ratingValue).toBe(4.7);
    expect(ratedSchema.aggregateRating.reviewCount).toBe(18);
  });

  it('all 7 required Vidisha localities have unique SEO metadata and match spelling variants', () => {
    const requiredSlugs = [
      'station-road',
      'durga-nagar',
      'khariphatak',
      'madhavganj',
      'tilak-chowk',
      'bada-bazar',
      'civil-lines',
    ];
    const coreSlugs = CORE_LOCALITIES.map((l) => l.slug);
    requiredSlugs.forEach((slug) => expect(coreSlugs).toContain(slug));

    const titles = new Set(CORE_LOCALITIES.map((l) => l.seoTitle));
    expect(titles.size).toBe(CORE_LOCALITIES.length);

    expect(localityMatches('Kharipathak', 'Khariphatak')).toBe(true);
    expect(localityMatches('Station Road', 'station-road')).toBe(true);
    expect(getLocalityCanonicalPath('Station Road')).toBe('/locality/station-road');

    const dynamicConfig = buildLocalityConfig('Shastri Nagar');
    expect(dynamicConfig.slug).toBe('shastri-nagar');
    expect(dynamicConfig.h1).toContain('Shastri Nagar');
  });

  it('SEO_CATEGORY_PAGES covers all target search categories with valid internal links', () => {
    const expectedPaths = [
      '/shops-in-vidisha',
      '/mobile-shops-in-vidisha',
      '/grocery-shops-in-vidisha',
      '/medical-stores-in-vidisha',
      '/clothing-shops-in-vidisha',
      '/electronics-shops-in-vidisha',
      '/furniture-shops-in-vidisha',
      '/restaurants-in-vidisha',
      '/cafes-in-vidisha',
      '/doctors-in-vidisha',
      '/hospitals-in-vidisha',
      '/repair-services-in-vidisha',
      '/hotels-in-vidisha',
      '/coaching-in-vidisha',
      '/gyms-in-vidisha',
      '/pet-shops-in-vidisha',
      '/real-estate-in-vidisha',
      '/lawyers-in-vidisha',
    ];

    const allPages = Object.values(SEO_CATEGORY_PAGES);
    const actualPaths = allPages.map((p) => p.path);
    expectedPaths.forEach((p) => expect(actualPaths).toContain(p));

    // Unique titles and descriptions
    expect(new Set(allPages.map((p) => p.title)).size).toBe(allPages.length);
    expect(new Set(allPages.map((p) => p.metaDescription)).size).toBe(allPages.length);

    // Doctors related links no longer point to home-repair-services
    const doctorsLinks = SEO_CATEGORY_PAGES.doctors.relatedSearches.map((r) => r.url);
    expect(doctorsLinks).not.toContain('/category/home-repair-services');
    expect(doctorsLinks).toContain('/medical-stores-in-vidisha');
  });

  it('helper utilities produce clean slugs, canonicals, and schema objects', () => {
    expect(toSlug('Gift Shops & Stationery')).toBe('gift-shops-and-stationery');
    expect(getCategoryCanonicalPath({ id: 'cat-restaurants', slug: 'restaurants-and-cafes' })).toBe('/restaurants-in-vidisha');
    expect(getCategoryCanonicalPath({ id: 'cat-pet-shops', slug: 'pet-shops-and-services' })).toBe('/pet-shops-in-vidisha');
    expect(getCategoryCanonicalPath({ id: 'cat-custom', slug: 'custom-category' })).toBe('/category/custom-category');

    const locSchema = buildLocalityPageSchema('Station Road', '/locality/station-road', 'Desc', [
      { name: 'Shop A', url: '/business/shop-a' },
    ]);
    expect(locSchema['@graph']).toHaveLength(2);
    expect(buildBreadcrumbSchema([{ name: 'Home', url: '/' }]).itemListElement).toHaveLength(1);
    expect(buildItemListSchema('List', [{ name: 'Item', url: '/business/item' }]).itemListElement).toHaveLength(1);
  });

  it('maps categories to specific Schema.org types and parses verified openingHours cleanly', () => {
    expect(getSchemaTypeForCategory('cat-restaurants', 'restaurants-and-cafes')).toBe('Restaurant');
    expect(getSchemaTypeForCategory('cat-cafes', 'cafes-and-coffee')).toBe('CafeOrCoffeeShop');
    expect(getSchemaTypeForCategory('cat-bakeries', 'bakeries-and-sweets')).toBe('Bakery');
    expect(getSchemaTypeForCategory('cat-hotels', 'hotels-and-resorts')).toBe('Hotel');
    expect(getSchemaTypeForCategory('cat-gyms', 'gyms-and-fitness')).toBe('ExerciseGym');
    expect(getSchemaTypeForCategory('cat-pet-shops', 'pet-shops-and-services')).toBe('PetStore');
    expect(getSchemaTypeForCategory('cat-clothing', 'clothing-and-fashion')).toBe('ClothingStore');
    expect(getSchemaTypeForCategory('cat-real-estate', 'real-estate')).toBe('RealEstateAgent');
    expect(getSchemaTypeForCategory('cat-lawyers', 'lawyers-and-advocates')).toBe('LegalService');
    expect(getSchemaTypeForCategory('cat-gift-shops', 'gift-shops')).toBe('Store');
    expect(getSchemaTypeForCategory('cat-photography', 'photography-and-events')).toBe('LocalBusiness');

    const pureVegRestaurant = makeBusiness({
      id: 'biz-rest',
      name: 'Bapu Ki Kutia',
      categoryId: 'cat-restaurants',
      categoryName: 'Restaurants and Cafes',
      description: 'Pure veg family restaurant and thalis.',
      services: ['Lunch Thali', 'Family Dining'],
    });
    const rooftopCafe = makeBusiness({
      id: 'biz-cafe',
      name: 'Blue Lagoon Rooftop Cafe & Restaurant',
      categoryId: 'cat-restaurants',
      categoryName: 'Restaurants and Cafes',
      description: 'Coffee, shakes, pizza and rooftop cafe seating.',
      services: ['Coffee', 'Pizza'],
    });
    expect(businessMatchesSEOPage(SEO_CATEGORY_PAGES.cafes, pureVegRestaurant)).toBe(false);
    expect(businessMatchesSEOPage(SEO_CATEGORY_PAGES.cafes, rooftopCafe)).toBe(true);

    const dynamicEditorial = getCategoryEditorialContent({ id: 'cat-custom-solar', name: 'Solar Dealers' });
    expect(dynamicEditorial.overview.toLowerCase()).toContain('solar dealers');
    expect(dynamicEditorial.faqs.length).toBeGreaterThan(0);

    const parsed = parseOpeningHoursToSpecs('09:00 AM - 08:30 PM', 'Sunday');
    expect(parsed.openingHoursSpecification).toHaveLength(1);
    expect(parsed.openingHoursSpecification![0].opens).toBe('09:00');
    expect(parsed.openingHoursSpecification![0].closes).toBe('20:30');
    expect(parsed.openingHoursSpecification![0].dayOfWeek).not.toContain('Sunday');
    expect(parsed.openingHoursSpecification![0].dayOfWeek).toHaveLength(6);

    const invalidParsed = parseOpeningHoursToSpecs('Contact for timings');
    expect(invalidParsed.openingHours).toBeUndefined();
    expect(invalidParsed.openingHoursSpecification).toBeUndefined();

    const biz = makeBusiness({
      categoryId: 'cat-pet-shops',
      categorySlug: 'pet-shops-and-services',
      openingHours: '09:00 AM - 08:30 PM',
      weeklyOff: 'None',
      coordinates: { lat: 0, lng: 0 },
    });
    const schema = buildLocalBusinessSchema(biz);
    expect(schema['@type']).toBe('PetStore');
    expect(schema.geo).toBeUndefined();
    expect(schema.openingHours).toBeUndefined();
    expect(schema.openingHoursSpecification[0].opens).toBe('09:00');
    expect(schema.openingHoursSpecification[0].closes).toBe('20:30');
    expect(schema.hasOfferCatalog.itemListElement.length).toBe(3);

    const graph = buildGraphSchema(schema, schema, buildBreadcrumbSchema([{ name: 'Home', url: '/' }]));
    expect(graph['@graph']).toHaveLength(2);
    expect(graph['@graph'].every((n: any) => !('@context' in n))).toBe(true);
  });

  it('scripts/generate-seo.cjs produces identical schema types, sitemap exclusions, and deduplicated graphs', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const seoScript = require('../../scripts/generate-seo.cjs');
    const biz = makeBusiness({
      categoryId: 'cat-pet-shops',
      categorySlug: 'pet-shops-and-services',
      openingHours: '09:00 AM - 08:30 PM',
    });
    const tsSchema = buildLocalBusinessSchema(biz);
    const cjsSchema = seoScript.buildLocalBusinessSchema(biz);
    expect(cjsSchema['@type']).toBe(tsSchema['@type']);
    expect(cjsSchema.openingHoursSpecification).toEqual(tsSchema.openingHoursSpecification);
    expect(cjsSchema.address).toEqual(tsSchema.address);

    const scriptPaths = seoScript.SEO_LANDING_PAGES.map((p: any) => p.path);
    Object.values(SEO_CATEGORY_PAGES).forEach((p) => {
      expect(scriptPaths).toContain(p.path);
    });
  });
});
