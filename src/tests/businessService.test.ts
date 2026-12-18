import { describe, it, expect, beforeEach } from 'vitest';
import {
  BusinessService,
  sortBusinessesByPlan,
  resetPageShuffleSeed,
} from '../services/businessService';
import { ApplicationService } from '../services/applicationService';
import { StorageService } from '../services/storageService';
import { Business, PACKAGE_PHOTO_LIMITS, PACKAGE_PRICING } from '../types';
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

  it('defines updated subscription pricing, photo limits, and duration tiers', async () => {
    expect(PACKAGE_PHOTO_LIMITS.complete).toBe(3);
    expect(PACKAGE_PHOTO_LIMITS.priority).toBe(6);

    expect(PACKAGE_PRICING.complete.name).toBe('Basic Business Listing');
    expect(PACKAGE_PRICING.complete.durations[3].price).toBe(1499);
    expect(PACKAGE_PRICING.complete.durations[6].price).toBe(2499);
    expect(PACKAGE_PRICING.complete.durations[12].price).toBe(4499);

    expect(PACKAGE_PRICING.priority.name).toBe('Priority Listing');
    expect(PACKAGE_PRICING.priority.durations[3].price).toBe(2499);
    expect(PACKAGE_PRICING.priority.durations[6].price).toBe(3999);
    expect(PACKAGE_PRICING.priority.durations[12].price).toBe(6499);

    const basicSeed = SEED_PACKAGES.find(p => p.id === 'complete');
    const prioritySeed = SEED_PACKAGES.find(p => p.id === 'priority');
    expect(basicSeed?.photoLimit).toBe(3);
    expect(basicSeed?.annualPrice).toBe(4499);
    expect(prioritySeed?.photoLimit).toBe(6);
    expect(prioritySeed?.annualPrice).toBe(6499);

    const appRes = await ApplicationService.submitApplication({
      businessName: 'Vidisha Subscription Test Shop',
      ownerName: 'Ramesh Gupta',
      phone: '9826011223',
      whatsapp: '9826011223',
      categoryId: 'cat-home-repair',
      address: 'Bada Bazar, Vidisha',
      locality: 'Bada Bazar',
      description: 'Testing 6-month priority application.',
      services: ['Retail'],
      requestedPackage: 'priority',
      requestedDurationMonths: 6,
      consentTerms: true,
    });
    expect(appRes.success).toBe(true);
    expect(appRes.application?.requestedDurationMonths).toBe(6);
  });

  it('sorts public listings strictly Priority -> Complete -> Basic and never mixes Priority/Complete into Basic rotation', async () => {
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
      isTop10: packageId === 'priority',
      isSponsored: packageId === 'priority',
      viewCount: 0,
      clickCount: 0,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });

    const mixedInput: Business[] = [
      makeTestBiz('b-basic-1', 'Basic Zeta', 'basic'),
      makeTestBiz('b-complete-2', 'Complete Beta', 'complete'),
      makeTestBiz('b-basic-2', 'Basic Alpha', 'basic'),
      makeTestBiz('b-priority-2', 'Priority Omega', 'priority'),
      makeTestBiz('b-basic-3', 'Basic Gamma', 'basic'),
      makeTestBiz('b-complete-1', 'Complete Alpha', 'complete'),
      makeTestBiz('b-priority-1', 'Priority Alpha', 'priority'),
      makeTestBiz('b-basic-4', 'Basic Delta', 'basic'),
      makeTestBiz('b-basic-5', 'Basic Epsilon', 'basic'),
    ];

    const basicOrders = new Set<string>();

    for (const seed of [101, 202, 303, 404, 505, 606, 707, 808]) {
      const sorted = sortBusinessesByPlan(mixedInput, seed);
      expect(sorted.map((b) => b.packageId)).toEqual([
        'priority',
        'priority',
        'complete',
        'complete',
        'basic',
        'basic',
        'basic',
        'basic',
        'basic',
      ]);

      // Priority and Complete remain in fixed deterministic order and never rotate into Basic
      expect(sorted.slice(0, 2).map((b) => b.id)).toEqual(['b-priority-1', 'b-priority-2']);
      expect(sorted.slice(2, 4).map((b) => b.id)).toEqual(['b-complete-1', 'b-complete-2']);

      basicOrders.add(sorted.slice(4).map((b) => b.id).join(','));
    }

    expect(basicOrders.size).toBeGreaterThan(1);
  });

  it('applies Priority -> Complete -> Basic (random on refresh) across All Businesses, category filters, and locality filters', async () => {
    const assertTierOrder = (list: Business[]) => {
      const tierRank = (pkg: string) =>
        pkg === 'priority' ? 0 : pkg === 'complete' ? 1 : 2;
      for (let i = 1; i < list.length; i++) {
        expect(tierRank(list[i].packageId)).toBeGreaterThanOrEqual(
          tierRank(list[i - 1].packageId)
        );
      }
    };

    const observedBasicOrders = new Set<string>();

    for (let i = 1; i <= 8; i++) {
      resetPageShuffleSeed(i * 9973);

      const allPublic = await BusinessService.getPublicBusinesses();
      expect(allPublic.length).toBeGreaterThan(0);
      assertTierOrder(allPublic);

      const doctorsOnly = await BusinessService.getPublicBusinesses({
        categoryId: 'cat-doctors',
      });
      expect(doctorsOnly.length).toBeGreaterThan(0);
      assertTierOrder(doctorsOnly);

      const stationRoadOnly = await BusinessService.getPublicBusinesses({
        locality: 'Station Road',
      });
      expect(stationRoadOnly.length).toBeGreaterThan(0);
      assertTierOrder(stationRoadOnly);

      const basicInAll = allPublic
        .filter((b) => b.packageId === 'basic')
        .map((b) => b.id)
        .join(',');
      observedBasicOrders.add(basicInAll);
    }

    expect(observedBasicOrders.size).toBeGreaterThan(1);
  });
});
