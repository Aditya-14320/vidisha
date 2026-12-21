import { describe, it, expect, beforeEach } from 'vitest';
import {
  BUSINESS_PLANS,
  Business,
  PACKAGE_PHOTO_LIMITS,
} from '../types';
import {
  applyVerifiedPlanToBusiness,
  computePlanPeriod,
  generateReceiptNumber,
  getAuthoritativePlanPrice,
  getEffectiveEntitlement,
  getPendingExpiryReminder,
} from '../utils/subscriptionHelpers';
import { PaymentService } from '../services/paymentService';
import { ApplicationService } from '../services/applicationService';
import { StorageService } from '../services/storageService';
import { isBusinessPublished } from '../utils/seoHelpers';

function makeBiz(overrides: Partial<Business> = {}): Business {
  return {
    id: `biz-${Math.random().toString(36).slice(2, 8)}`,
    name: 'Test Vidisha Shop',
    slug: 'test-vidisha-shop',
    categoryId: 'cat-restaurants',
    categoryName: 'Restaurants and Cafes',
    categorySlug: 'restaurants-and-cafes',
    description: 'Local Vidisha business for subscription tests.',
    phone: '9826012345',
    whatsapp: '9826012345',
    address: 'Station Road, Vidisha',
    locality: 'Station Road',
    gallery: [],
    services: ['Service'],
    priceRange: '₹₹',
    approvalStatus: 'approved',
    paymentStatus: 'unpaid',
    isPublished: false,
    packageId: 'standard_lifetime',
    isTop10: false,
    isSponsored: false,
    viewCount: 0,
    clickCount: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('VIDISHACITY BUSINESS — 3-Plan Model, Expiry, Payments & Receipts', () => {
  beforeEach(() => {
    StorageService.wipeLocalDatabase(true);
    StorageService.resetToDefaultSeed();
    StorageService.wipeLocalDatabase(true);
  });

  it('defines exact pricing, validity, and photo limits for all 3 plans', () => {
    expect(BUSINESS_PLANS.standard_lifetime.price).toBe(499);
    expect(BUSINESS_PLANS.standard_lifetime.validityDays).toBeNull();
    expect(BUSINESS_PLANS.standard_lifetime.photoLimit).toBe(3);

    expect(BUSINESS_PLANS.premium_monthly.price).toBe(349);
    expect(BUSINESS_PLANS.premium_monthly.validityDays).toBe(30);
    expect(BUSINESS_PLANS.premium_monthly.photoLimit).toBe(6);

    expect(BUSINESS_PLANS.premium_yearly.price).toBe(2499);
    expect(BUSINESS_PLANS.premium_yearly.validityDays).toBe(365);
    expect(BUSINESS_PLANS.premium_yearly.photoLimit).toBe(6);

    expect(PACKAGE_PHOTO_LIMITS.standard_lifetime).toBe(3);
    expect(PACKAGE_PHOTO_LIMITS.premium_monthly).toBe(6);
    expect(PACKAGE_PHOTO_LIMITS.premium_yearly).toBe(6);

    expect(getAuthoritativePlanPrice('standard_lifetime')).toBe(499);
    expect(getAuthoritativePlanPrice('premium_monthly')).toBe(349);
    expect(getAuthoritativePlanPrice('premium_yearly')).toBe(2499);
  });

  it('Scenario A: Standard Lifetime purchase stays permanently active with 3-photo limit', () => {
    const start = new Date('2026-01-10T10:00:00.000Z');
    const biz = applyVerifiedPlanToBusiness(makeBiz(), 'standard_lifetime', {
      performedBy: 'admin@vidishacity.in',
      referenceNumber: 'UTR-STD-001',
      activationDate: start,
    });

    const fiveYearsLater = new Date('2031-01-10T10:00:00.000Z');
    const ent = getEffectiveEntitlement(biz, fiveYearsLater);
    expect(ent.isPubliclyActive).toBe(true);
    expect(ent.hasStandardLifetime).toBe(true);
    expect(ent.effectiveTier).toBe('standard');
    expect(ent.photoLimit).toBe(3);
    expect(ent.canUsePremiumFeatures).toBe(false);
    expect(isBusinessPublished(biz, fiveYearsLater)).toBe(true);
    expect('listingExpiresAt' in biz).toBe(false);
  });

  it('Scenario B: Premium Monthly direct purchase activates 30 days, expires cleanly, data preserved', () => {
    const start = new Date('2026-06-01T10:00:00.000Z');
    const biz = applyVerifiedPlanToBusiness(makeBiz({ gallery: ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg'] }), 'premium_monthly', {
      performedBy: 'admin@vidishacity.in',
      referenceNumber: 'UTR-PM-001',
      activationDate: start,
    });

    const day15 = new Date('2026-06-16T10:00:00.000Z');
    const activeEnt = getEffectiveEntitlement(biz, day15);
    expect(activeEnt.isPubliclyActive).toBe(true);
    expect(activeEnt.effectiveTier).toBe('premium');
    expect(activeEnt.photoLimit).toBe(6);
    expect(activeEnt.canUsePremiumFeatures).toBe(true);
    expect(isBusinessPublished(biz, day15)).toBe(true);

    const day32 = new Date('2026-07-03T10:00:00.000Z');
    const expiredEnt = getEffectiveEntitlement(biz, day32);
    expect(expiredEnt.isPubliclyActive).toBe(false);
    expect(expiredEnt.hasExpiredPremium).toBe(true);
    expect(expiredEnt.effectiveTier).toBe('inactive');
    expect(isBusinessPublished(biz, day32)).toBe(false);
    // Data is NEVER deleted
    expect(biz.gallery.length).toBe(4);
  });

  it('Scenario C: Premium Yearly direct purchase activates 365 days and expires after 365 days', () => {
    const start = new Date('2026-01-01T00:00:00.000Z');
    const biz = applyVerifiedPlanToBusiness(makeBiz(), 'premium_yearly', {
      performedBy: 'admin@vidishacity.in',
      referenceNumber: 'UTR-PY-001',
      activationDate: start,
    });

    expect(getEffectiveEntitlement(biz, new Date('2026-12-20T00:00:00.000Z')).isPubliclyActive).toBe(true);
    expect(getEffectiveEntitlement(biz, new Date('2026-12-20T00:00:00.000Z')).canUsePremiumFeatures).toBe(true);

    const afterExpiry = new Date('2027-01-05T00:00:00.000Z');
    expect(getEffectiveEntitlement(biz, afterExpiry).isPubliclyActive).toBe(false);
    expect(getEffectiveEntitlement(biz, afterExpiry).hasExpiredPremium).toBe(true);
  });

  it('Scenario D: Standard Lifetime + Premium auto-downgrades to Standard on Premium expiry', () => {
    const t0 = new Date('2026-01-01T00:00:00.000Z');
    let biz = applyVerifiedPlanToBusiness(makeBiz(), 'standard_lifetime', {
      performedBy: 'admin',
      activationDate: t0,
    });
    biz = applyVerifiedPlanToBusiness(biz, 'premium_monthly', {
      performedBy: 'admin',
      activationDate: t0,
    });

    // During Premium month
    const active = getEffectiveEntitlement(biz, new Date('2026-01-15T00:00:00.000Z'));
    expect(active.effectiveTier).toBe('premium');
    expect(active.photoLimit).toBe(6);
    expect(active.hasStandardLifetime).toBe(true);

    // After Premium expiry -> auto-downgrade to Standard Lifetime
    const downgraded = getEffectiveEntitlement(biz, new Date('2026-02-15T00:00:00.000Z'));
    expect(downgraded.isPubliclyActive).toBe(true);
    expect(downgraded.effectiveTier).toBe('standard');
    expect(downgraded.canUsePremiumFeatures).toBe(false);
    expect(downgraded.photoLimit).toBe(3);
  });

  it('Scenario E: Premium-only business converts to Standard Lifetime and stays active after expiry', () => {
    const t0 = new Date('2026-01-01T00:00:00.000Z');
    let biz = applyVerifiedPlanToBusiness(makeBiz(), 'premium_monthly', {
      performedBy: 'admin',
      activationDate: t0,
    });
    biz = applyVerifiedPlanToBusiness(biz, 'standard_lifetime', {
      performedBy: 'admin',
      activationDate: new Date('2026-01-10T00:00:00.000Z'),
    });

    expect(biz.hasStandardLifetime).toBe(true);
    // Still Premium while unexpired
    expect(getEffectiveEntitlement(biz, new Date('2026-01-15T00:00:00.000Z')).effectiveTier).toBe('premium');
    // Stays active as Standard Lifetime after Premium expires
    const after = getEffectiveEntitlement(biz, new Date('2026-03-01T00:00:00.000Z'));
    expect(after.isPubliclyActive).toBe(true);
    expect(after.effectiveTier).toBe('standard');
  });

  it('handles renewal before expiry (stacks days) and renewal after expiry (starts fresh)', () => {
    const start = new Date('2026-01-01T00:00:00.000Z');
    const biz = applyVerifiedPlanToBusiness(makeBiz(), 'premium_monthly', {
      performedBy: 'admin',
      activationDate: start,
    });

    // Renew BEFORE expiry (day 20 -> stacks 30 days on top of 2026-01-31 = 2026-03-02)
    const beforePeriod = computePlanPeriod('premium_monthly', biz, new Date('2026-01-21T00:00:00.000Z'));
    expect(beforePeriod.periodEnd).toBe('2026-03-02');

    // Renew AFTER expiry (2026-03-10 -> starts fresh 30 days = 2026-04-09)
    const afterPeriod = computePlanPeriod('premium_monthly', biz, new Date('2026-03-10T00:00:00.000Z'));
    expect(afterPeriod.periodEnd).toBe('2026-04-09');
  });

  it('enforces photo upload limits (3 for Standard, 6 for Premium) and independent direct Premium registration', async () => {
    const stdTooMany = await ApplicationService.submitApplication({
      businessName: 'Standard Photo Test',
      ownerName: 'Owner',
      phone: '9826012345',
      whatsapp: '9826012345',
      categoryId: 'cat-restaurants',
      address: 'Station Road, Vidisha',
      locality: 'Station Road',
      description: 'Testing photo limit',
      services: [],
      requestedPackage: 'standard_lifetime',
      gallery: ['1.jpg', '2.jpg', '3.jpg', '4.jpg'],
      consentTerms: true,
    });
    expect(stdTooMany.success).toBe(false);

    const premOk = await ApplicationService.submitApplication({
      businessName: 'Premium Direct Test',
      ownerName: 'Owner',
      phone: '9826012346',
      whatsapp: '9826012346',
      categoryId: 'cat-restaurants',
      address: 'Civil Lines, Vidisha',
      locality: 'Civil Lines',
      description: 'Direct Premium purchase without Standard Lifetime',
      services: [],
      requestedPackage: 'premium_monthly',
      gallery: ['1.jpg', '2.jpg', '3.jpg', '4.jpg', '5.jpg', '6.jpg'],
      consentTerms: true,
    });
    expect(premOk.success).toBe(true);
    expect(premOk.application?.expectedAmount).toBe(349);
    expect(premOk.application?.status).toBe('pending');
  });

  it('admin payment approval activates plan with receipt; rejected payment does NOT activate', async () => {
    const biz = await StorageService.saveBusiness(makeBiz({ id: 'biz-pay-test', paymentStatus: 'unpaid', isPublished: false }));

    const pendingReq = await PaymentService.submitPaymentRequest({
      businessId: biz.id,
      businessName: biz.name,
      planId: 'premium_yearly',
      referenceNumber: 'UTR-999999',
      paymentMethod: 'upi',
      purpose: 'new_listing',
      submittedBy: 'owner@test.in',
    });

    // Pending request must NOT activate business
    const beforeApproval = await StorageService.getBusinessByIdOrSlug(biz.id);
    expect(isBusinessPublished(beforeApproval)).toBe(false);

    // Reject a bogus request
    const badReq = await PaymentService.submitPaymentRequest({
      businessId: biz.id,
      businessName: biz.name,
      planId: 'premium_monthly',
      referenceNumber: 'FAKE-REF',
      paymentMethod: 'upi',
      purpose: 'new_listing',
      submittedBy: 'owner@test.in',
    });
    const rejRes = await PaymentService.rejectPayment(badReq.id, 'Not received in bank', 'admin@vidishacity.in');
    expect(rejRes.success).toBe(true);
    const afterReject = await StorageService.getBusinessByIdOrSlug(biz.id);
    expect(isBusinessPublished(afterReject)).toBe(false);

    // Approve genuine payment
    const verifyRes = await PaymentService.verifyAndActivatePayment(pendingReq.id, 'admin@vidishacity.in');
    expect(verifyRes.success).toBe(true);
    expect(verifyRes.payment?.receiptNumber).toMatch(/^VCB-\d{4}-/);
    expect(verifyRes.payment?.amount).toBe(2499);
    expect(isBusinessPublished(verifyRes.business)).toBe(true);
    expect(generateReceiptNumber('pay-abc123', '2026-12-20')).toBe('VCB-2026-ABC123');
  });

  it('triggers 7-day and 2-day expiry reminders accurately', () => {
    const start = new Date('2026-01-01T00:00:00.000Z');
    const biz = applyVerifiedPlanToBusiness(makeBiz(), 'premium_monthly', {
      performedBy: 'admin',
      activationDate: start,
    });
    // Expires 2026-01-31 -> 25 days left: no reminder
    expect(getPendingExpiryReminder(biz, new Date('2026-01-06T00:00:00.000Z')).due).toBe(false);
    // 6 days left -> 7_days reminder
    const rem7 = getPendingExpiryReminder(biz, new Date('2026-01-25T12:00:00.000Z'));
    expect(rem7.due).toBe(true);
    if (rem7.due) expect(rem7.type).toBe('7_days');
    // Expires end of 2026-01-31 -> ~1.5 days left on 2026-01-30 noon -> 2_days reminder
    const rem2 = getPendingExpiryReminder(biz, new Date('2026-01-30T12:00:00.000Z'));
    expect(rem2.due).toBe(true);
    if (rem2.due) expect(rem2.type).toBe('2_days');
  });

  it('preserves legacy Firestore records (complete -> active Standard Lifetime, priority -> active Premium)', () => {
    const legacyComplete = makeBiz({
      id: 'biz-mw65il2s',
      name: "Naveen's Bapu ki kutia",
      packageId: 'complete',
      approvalStatus: 'approved',
      paymentStatus: 'paid',
      isPublished: true,
      listingExpiresAt: '2027-11-07',
    });
    const legacyEnt = getEffectiveEntitlement(legacyComplete, new Date('2026-12-20T00:00:00.000Z'));
    expect(legacyEnt.isPubliclyActive).toBe(true);
    expect(legacyEnt.effectiveTier).toBe('standard');
    expect(legacyEnt.hasStandardLifetime).toBe(true);

    const legacyPriority = makeBiz({
      id: 'biz-mxli0mwe',
      name: 'Raj Pets Vidsha',
      packageId: 'priority',
      approvalStatus: 'approved',
      paymentStatus: 'paid',
      isPublished: true,
      listingExpiresAt: '2027-12-13',
    });
    const prioEnt = getEffectiveEntitlement(legacyPriority, new Date('2026-12-20T00:00:00.000Z'));
    expect(prioEnt.isPubliclyActive).toBe(true);
    expect(prioEnt.effectiveTier).toBe('premium');
    expect(prioEnt.canUsePremiumFeatures).toBe(true);
  });
});
