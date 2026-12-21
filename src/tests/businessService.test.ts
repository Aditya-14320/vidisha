import { describe, it, expect, beforeEach } from 'vitest';
import {
  BusinessService,
  sortBusinessesByPlan,
  resetPageShuffleSeed,
} from '../services/businessService';
import { ApplicationService } from '../services/applicationService';
import { StorageService } from '../services/storageService';
import { Business, BUSINESS_PLANS, PACKAGE_PHOTO_LIMITS } from '../types';
import { SEED_PACKAGES } from '../data/seedData';

describe('Business Directory Queries & Application Submissions', () => {
  beforeEach(() => {
    StorageService.resetToDefaultSeed();
  });

  it('excludes unapproved businesses from public display', async () => {
    const hiddenBiz: Business = {
      id: 'biz-hidden',
      name: 'Hidden Unapproved Establishment',
      slug: 'hidden-unapproved-establishment',
      categoryId: 'cat-restaurants',
      categoryName: 'Restaurants and Cafes',
      categorySlug: 'restaurants-and-cafes',
      description: 'Hidden pending shop',
      phone: '+91 9111111111',
      whatsapp: '+91 9111111111',
      address: 'Durga Nagar, Vidisha',
      locality: 'Durga Nagar',
      gallery: [],
      services: [],
      priceRange: '₹',
      approvalStatus: 'pending', // unapproved!
      paymentStatus: 'unpaid',
      packageId: 'basic',
      isTop10: false,
      isSponsored: false,
      viewCount: 0,
      clickCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await StorageService.saveBusiness(hiddenBiz);

    const publicList = await BusinessService.getPublicBusinesses();
    const found = publicList.find(b => b.id === hiddenBiz.id);
    expect(found).toBeUndefined();
  });

  it('filters businesses by locality accurately', async () => {
    const testBiz: Business = {
      id: 'biz-test-loc',
      name: 'Station Road Verified Store',
      slug: 'station-road-verified-store',
      categoryId: 'cat-restaurants',
      categoryName: 'Restaurants and Cafes',
      categorySlug: 'restaurants-and-cafes',
      description: 'Test business on station road',
      phone: '+91 9425111111',
      whatsapp: '+91 9425111111',
      address: 'Station Road, Vidisha',
      locality: 'Station Road',
      gallery: [],
      services: ['Service'],
      priceRange: '₹',
      approvalStatus: 'approved',
      paymentStatus: 'paid',
      packageId: 'basic',
      isTop10: false,
      isSponsored: false,
      viewCount: 0,
      clickCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    await StorageService.saveBusiness(testBiz);

    const list = await BusinessService.getPublicBusinesses({ locality: 'Station Road' });
    expect(list.length).toBeGreaterThan(0);
    list.forEach(b => {
      expect(b.locality.toLowerCase()).toBe('station road');
    });
  });

  it('validates required fields on business listing application', async () => {
    // Missing business name
    const resNoName = await ApplicationService.submitApplication({
      businessName: '',
      ownerName: 'Test Owner',
      phone: '9876543210',
      whatsapp: '9876543210',
      categoryId: 'cat-restaurants',
      address: 'Civil Lines, Vidisha',
      locality: 'Civil Lines',
      description: 'Test description',
      services: ['Catering'],
      requestedPackage: 'basic',
      consentTerms: true
    });
    expect(resNoName.success).toBe(false);

    // Missing consent terms
    const resNoTerms = await ApplicationService.submitApplication({
      businessName: 'Valid Business',
      ownerName: 'Test Owner',
      phone: '9876543210',
      whatsapp: '9876543210',
      categoryId: 'cat-restaurants',
      address: 'Civil Lines, Vidisha',
      locality: 'Civil Lines',
      description: 'Test description',
      services: ['Catering'],
      requestedPackage: 'basic',
      consentTerms: false // Not checked
    });
    expect(resNoTerms.success).toBe(false);
  });

  it('submits valid application in pending state', async () => {
    const valid = await ApplicationService.submitApplication({
      businessName: 'New Vidisha Hardware',
      ownerName: 'Sanjay Jain',
      phone: '9826012345',
      whatsapp: '9826012345',
      categoryId: 'cat-home-repair',
      address: 'Main Market, Tilak Chowk, Vidisha',
      locality: 'Tilak Chowk',
      description: 'Wholesale and retail electrical hardware and sanitary fittings.',
      services: ['Hardware', 'Paints'],
      requestedPackage: 'premium',
      consentTerms: true
    });

    expect(valid.success).toBe(true);
    expect(valid.application).toBeDefined();
    expect(valid.application?.status).toBe('pending');
  });

  it('submits application with mapUrl and converts to business with mapUrl preserved', async () => {
    const testMapUrl = 'https://maps.app.goo.gl/vidisha-test-link';
    const valid = await ApplicationService.submitApplication({
      businessName: 'Vidisha Map Electronics',
      ownerName: 'Amit Sharma',
      phone: '9826099999',
      whatsapp: '9826099999',
      categoryId: 'cat-home-repair',
      address: 'Station Road, Vidisha',
      locality: 'Station Road',
      mapUrl: testMapUrl,
      description: 'Electronics sales and repair.',
      services: ['Repair', 'Sales'],
      requestedPackage: 'complete',
      consentTerms: true
    });

    expect(valid.success).toBe(true);
    expect(valid.application?.mapUrl).toBe(testMapUrl);

    if (valid.application) {
      const convertedBiz = await ApplicationService.convertToBusiness(valid.application, 'admin@vidisha.in');
      expect(convertedBiz.mapUrl).toBe(testMapUrl);
    }
  });

  it('adds custom locality, prevents duplicates, and retrieves updated localities list', async () => {
    const newLocality = 'Mukharji Nagar Colony';
    const firstAdd = await StorageService.addCustomLocality(newLocality);
    expect(firstAdd.success).toBe(true);
    expect(firstAdd.alreadyExisted).toBe(false);

    // Attempting to add same locality case-insensitively should be prevented as duplicate
    const duplicateAdd = await StorageService.addCustomLocality('mukharji nagar colony');
    expect(duplicateAdd.success).toBe(true);
    expect(duplicateAdd.alreadyExisted).toBe(true);

    const localities = await StorageService.getLocalities();
    expect(localities).toContain(newLocality);
    // Count occurrences of newLocality - must be exactly 1
    const count = localities.filter(l => l.toLowerCase() === newLocality.toLowerCase()).length;
    expect(count).toBe(1);
    expect(localities[localities.length - 1]).toBe('Other / Outskirts');
  });

  it('saves and preserves short and long Google Maps URLs on business listings', async () => {
    const shortMapUrl = 'https://maps.app.goo.gl/kXz99xyz';
    const biz = await StorageService.saveBusiness({
      id: 'biz-test-maps',
      name: 'Vidisha Maps Cafe',
      slug: 'vidisha-maps-cafe',
      categoryId: 'cat-restaurants',
      categoryName: 'Restaurants and Cafes',
      categorySlug: 'restaurants-and-cafes',
      description: 'Cafe with verified maps link',
      phone: '9826011111',
      whatsapp: '9826011111',
      address: 'Near Station Road, Vidisha',
      locality: 'Station Road',
      mapUrl: shortMapUrl,
      gallery: [],
      services: ['Coffee'],
      priceRange: '₹₹',
      approvalStatus: 'approved',
      paymentStatus: 'paid',
      packageId: 'complete',
      isTop10: false,
      isSponsored: false,
      viewCount: 0,
      clickCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    expect(biz.mapUrl).toBe(shortMapUrl);

    const fetched = await StorageService.getBusinessByIdOrSlug('biz-test-maps');
    expect(fetched?.mapUrl).toBe(shortMapUrl);
  });

  it('defines updated 3-plan pricing, photo limits, and independent applications', async () => {
    expect(PACKAGE_PHOTO_LIMITS.standard_lifetime).toBe(3);
    expect(PACKAGE_PHOTO_LIMITS.premium_monthly).toBe(6);
    expect(PACKAGE_PHOTO_LIMITS.premium_yearly).toBe(6);

    expect(BUSINESS_PLANS.standard_lifetime.name).toBe('Standard Lifetime Listing');
    expect(BUSINESS_PLANS.standard_lifetime.price).toBe(499);
    expect(BUSINESS_PLANS.premium_monthly.name).toBe('Premium Monthly');
    expect(BUSINESS_PLANS.premium_monthly.price).toBe(349);
    expect(BUSINESS_PLANS.premium_yearly.name).toBe('Premium Yearly');
    expect(BUSINESS_PLANS.premium_yearly.price).toBe(2499);

    const stdSeed = SEED_PACKAGES.find(p => p.id === 'standard_lifetime');
    const pmSeed = SEED_PACKAGES.find(p => p.id === 'premium_monthly');
    const pySeed = SEED_PACKAGES.find(p => p.id === 'premium_yearly');
    expect(stdSeed?.photoLimit).toBe(3);
    expect(stdSeed?.annualPrice).toBe(499);
    expect(pmSeed?.photoLimit).toBe(6);
    expect(pmSeed?.pricePerMonth).toBe(349);
    expect(pySeed?.photoLimit).toBe(6);
    expect(pySeed?.annualPrice).toBe(2499);

    const appRes = await ApplicationService.submitApplication({
      businessName: 'Vidisha Subscription Test Shop',
      ownerName: 'Ramesh Gupta',
      phone: '9826011223',
      whatsapp: '9826011223',
      categoryId: 'cat-home-repair',
      address: 'Bada Bazar, Vidisha',
      locality: 'Bada Bazar',
      description: 'Testing direct Premium Yearly application.',
      services: ['Retail'],
      requestedPackage: 'premium_yearly',
      consentTerms: true,
    });
    expect(appRes.success).toBe(true);
    expect(appRes.application?.requestedPackage).toBe('premium_yearly');
    expect(appRes.application?.expectedAmount).toBe(2499);
  });

  it('sorts public listings strictly Premium above Standard and rotates Standard listings on refresh', async () => {
    const makeTestBiz = (
      id: string,
      name: string,
      packageId: Business['packageId'],
      categoryId = 'cat-restaurants',
      locality = 'Station Road'
    ): Business => ({
      id,
      name,
      slug: id,
      categoryId,
      categoryName: 'Restaurants and Cafes',
      categorySlug: 'restaurants-and-cafes',
      description: 'Test business',
      phone: '9826012345',
      whatsapp: '9826012345',
      address: `${locality}, Vidisha`,
      locality,
      gallery: [],
      services: ['Service'],
      priceRange: '₹₹',
      approvalStatus: 'approved',
      paymentStatus: 'paid',
      isPublished: true,
      packageId,
      hasStandardLifetime: packageId === 'standard_lifetime' || packageId === 'complete',
      premiumStatus: packageId === 'premium_yearly' || packageId === 'premium_monthly' || packageId === 'priority' ? 'active' : 'none',
      premiumExpiresAt: packageId === 'premium_yearly' || packageId === 'premium_monthly' || packageId === 'priority' ? '2028-01-01' : undefined,
      isTop10: packageId === 'priority',
      isSponsored: packageId === 'priority' || packageId === 'premium_yearly',
      viewCount: 0,
      clickCount: 0,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });

    const mixedInput: Business[] = [
      makeTestBiz('b-std-1', 'Standard Zeta', 'standard_lifetime'),
      makeTestBiz('b-prem-2', 'Premium Beta', 'premium_yearly'),
      makeTestBiz('b-std-2', 'Standard Alpha', 'standard_lifetime'),
      makeTestBiz('b-prem-1', 'Premium Alpha', 'premium_monthly'),
      makeTestBiz('b-std-3', 'Standard Gamma', 'standard_lifetime'),
      makeTestBiz('b-std-4', 'Standard Delta', 'standard_lifetime'),
      makeTestBiz('b-std-5', 'Standard Epsilon', 'standard_lifetime'),
    ];

    const stdOrders = new Set<string>();

    for (const seed of [101, 202, 303, 404, 505, 606, 707, 808]) {
      const sorted = sortBusinessesByPlan(mixedInput, seed, new Date('2026-06-01T00:00:00.000Z'));
      // First 2 MUST always be Premium
      expect(sorted.slice(0, 2).map((b) => b.id).sort()).toEqual(['b-prem-1', 'b-prem-2']);
      // Last 5 MUST always be Standard
      expect(sorted.slice(2).every((b) => b.id.startsWith('b-std-'))).toBe(true);
      stdOrders.add(sorted.slice(2).map((b) => b.id).join(','));
    }

    expect(stdOrders.size).toBeGreaterThan(1);
  });

  it('applies Premium above Standard with rotation across All Businesses, category filters, and locality filters', async () => {
    const assertTierOrder = (list: Business[]) => {
      const tierRank = (pkg: string) =>
        pkg === 'priority' || pkg === 'premium_monthly' || pkg === 'premium_yearly' ? 0 : 1;
      for (let i = 1; i < list.length; i++) {
        expect(tierRank(list[i].packageId)).toBeGreaterThanOrEqual(
          tierRank(list[i - 1].packageId)
        );
      }
    };

    const observedStdOrders = new Set<string>();

    for (let i = 1; i <= 8; i++) {
      resetPageShuffleSeed(i * 9973);

      const allPublic = await BusinessService.getPublicBusinesses();
      expect(allPublic.length).toBeGreaterThan(0);
      assertTierOrder(allPublic);

      const stationRoadOnly = await BusinessService.getPublicBusinesses({
        locality: 'Station Road',
      });
      expect(stationRoadOnly.length).toBeGreaterThan(0);
      assertTierOrder(stationRoadOnly);

      const stdInAll = allPublic
        .filter((b) => b.packageId === 'complete' || b.packageId === 'standard_lifetime' || b.packageId === 'basic')
        .map((b) => b.id)
        .join(',');
      observedStdOrders.add(stdInAll);
    }

    expect(observedStdOrders.size).toBeGreaterThan(1);
  });

  it('strips undefined fields from business payloads before saving', async () => {
    const saved = await StorageService.saveBusiness({
      id: 'biz-strip-undefined',
      name: 'No Undefined Shop',
      slug: 'no-undefined-shop',
      categoryId: 'cat-restaurants',
      categoryName: 'Restaurants and Cafes',
      categorySlug: 'restaurants-and-cafes',
      description: 'Test business',
      phone: '+91 9000000000',
      whatsapp: '+91 9000000000',
      address: 'Station Road, Vidisha',
      locality: 'Station Road',
      gallery: [],
      services: [],
      priceRange: '₹',
      approvalStatus: 'approved',
      paymentStatus: 'paid',
      packageId: 'standard_lifetime',
      listingExpiresAt: undefined,
      mapUrl: undefined,
      seoTitle: undefined,
      seoDescription: undefined,
      subscriptionHistory: [
        {
          id: 'sub-1',
          planId: 'standard_lifetime',
          planName: 'Standard Lifetime Listing',
          action: 'activated',
          startDate: '2026-12-21T00:00:00.000Z',
          endDate: null,
          amount: 499,
          notes: undefined,
          recordedAt: '2026-12-21T00:00:00.000Z',
          recordedBy: 'admin@vidishacity.in',
        },
      ],
      isTop10: false,
      isSponsored: false,
      viewCount: 0,
      clickCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    expect('listingExpiresAt' in saved).toBe(false);
    expect('mapUrl' in saved).toBe(false);
    expect('seoTitle' in saved).toBe(false);
    expect('seoDescription' in saved).toBe(false);
    expect('notes' in saved.subscriptionHistory![0]).toBe(false);
  });
});
