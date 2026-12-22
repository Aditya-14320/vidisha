import { describe, it, expect, beforeEach } from 'vitest';
import {
  BUSINESS_PLANS,
  Business,
  OFFICIAL_PLAN_PRICING,
  PACKAGE_PHOTO_LIMITS,
  SubscriptionDurationMonths,
} from '../types';
import {
  addCalendarMonths,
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
    subscriptionStatus: 'pending',
    isPublished: false,
    packageId: 'basic',
    isTop10: false,
    isSponsored: false,
    viewCount: 0,
    clickCount: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('VIDISHACITY BUSINESS — Restored Basic & Priority Plans (All 6 Combinations)', () => {
  beforeEach(() => {
    StorageService.wipeLocalDatabase(true);
    localStorage.removeItem('vidisha_plan_pricing_v1');
  });

  it('defines exact official pricing and photo limits for all 6 plan × duration combinations', () => {
    expect(OFFICIAL_PLAN_PRICING.basic[3]).toBe(1499);
    expect(OFFICIAL_PLAN_PRICING.basic[6]).toBe(2499);
    expect(OFFICIAL_PLAN_PRICING.basic[12]).toBe(4499);

    expect(OFFICIAL_PLAN_PRICING.priority[3]).toBe(2499);
    expect(OFFICIAL_PLAN_PRICING.priority[6]).toBe(3999);
    expect(OFFICIAL_PLAN_PRICING.priority[12]).toBe(6499);

    expect(getAuthoritativePlanPrice('basic', 3)).toBe(1499);
    expect(getAuthoritativePlanPrice('basic', 6)).toBe(2499);
    expect(getAuthoritativePlanPrice('basic', 12)).toBe(4499);

    expect(getAuthoritativePlanPrice('priority', 3)).toBe(2499);
    expect(getAuthoritativePlanPrice('priority', 6)).toBe(3999);
    expect(getAuthoritativePlanPrice('priority', 12)).toBe(6499);

    expect(BUSINESS_PLANS.basic.photoLimit).toBe(3);
    expect(BUSINESS_PLANS.priority.photoLimit).toBe(6);
    expect(PACKAGE_PHOTO_LIMITS.basic).toBe(3);
    expect(PACKAGE_PHOTO_LIMITS.priority).toBe(6);
  });

  it('calculates exact calendar-month expiry (no 30-day or 365-day approximations)', () => {
    // Jan 31 + 3 calendar months -> Apr 30 (NOT May 1)
    expect(addCalendarMonths(new Date('2026-01-31T00:00:00.000Z'), 3).toISOString().split('T')[0]).toBe('2026-04-30');
    // Aug 31 + 6 calendar months -> Feb 28, 2027 (non-leap year)
    expect(addCalendarMonths(new Date('2026-08-31T00:00:00.000Z'), 6).toISOString().split('T')[0]).toBe('2027-02-28');
    // Feb 29, 2024 + 12 calendar months -> Feb 28, 2025
    expect(addCalendarMonths(new Date('2024-02-29T00:00:00.000Z'), 12).toISOString().split('T')[0]).toBe('2025-02-28');
    // Mar 15 + 3 months -> Jun 15 (92 days, NOT 90 days)
    expect(addCalendarMonths(new Date('2026-03-15T00:00:00.000Z'), 3).toISOString().split('T')[0]).toBe('2026-06-15');
  });

  it.each<[ 'basic' | 'priority', SubscriptionDurationMonths, number ]>([
    ['basic', 3, 1499],
    ['basic', 6, 2499],
    ['basic', 12, 4499],
    ['priority', 3, 2499],
    ['priority', 6, 3999],
    ['priority', 12, 6499],
  ])('activates %s (%i months) at ₹%i from actual activation date with all required fields', (planId, months, expectedPrice) => {
    // Created earlier on 2026-01-01, but activated later on 2026-03-15
    const activationDate = new Date('2026-03-15T10:00:00.000Z');
    const expectedExpiry = addCalendarMonths(activationDate, months).toISOString().split('T')[0];

    const biz = applyVerifiedPlanToBusiness(
      makeBiz({ createdAt: '2026-01-01T00:00:00.000Z' }),
      planId,
      {
        durationMonths: months,
        performedBy: 'owner@vidishacity.in',
        referenceNumber: `UTR-${planId}-${months}`,
        activationDate,
      }
    );

    expect(biz.planId).toBe(planId);
    expect(biz.planName).toBe(planId === 'priority' ? 'Priority Listing' : 'Basic Listing');
    expect(biz.planPrice).toBe(expectedPrice);
    expect(biz.subscriptionDuration).toBe(months);
    expect(biz.activatedAt).toBe(activationDate.toISOString());
    expect(biz.listingExpiresAt).toBe(expectedExpiry);
    expect(biz.paymentStatus).toBe('paid');
    expect(biz.subscriptionStatus).toBe('active');
    expect(isBusinessPublished(biz, new Date('2026-04-01T00:00:00.000Z'))).toBe(true);

    const ent = getEffectiveEntitlement(biz, new Date('2026-04-01T00:00:00.000Z'));
    expect(ent.photoLimit).toBe(planId === 'priority' ? 6 : 3);
    expect(ent.canUsePremiumFeatures).toBe(planId === 'priority');

    // After expiry -> inactive (data never deleted)
    const afterExpiry = addCalendarMonths(activationDate, months + 1);
    expect(isBusinessPublished(biz, afterExpiry)).toBe(false);
    expect(getEffectiveEntitlement(biz, afterExpiry).effectiveTier).toBe('inactive');
  });

  it('stacks calendar months on early renewal and resets from activation date after expiry', () => {
    const start = new Date('2026-01-15T00:00:00.000Z');
    const biz = applyVerifiedPlanToBusiness(makeBiz(), 'priority', {
      durationMonths: 3,
      performedBy: 'owner@vidishacity.in',
      activationDate: start,
    });
    expect(biz.listingExpiresAt).toBe('2026-04-15');

    // Renew early (before 2026-04-15) -> extends from 2026-04-15 + 6 months = 2026-10-15
    const early = computePlanPeriod('priority', biz, new Date('2026-03-01T00:00:00.000Z'), 6);
    expect(early.periodEnd).toBe('2026-10-15');

    // Renew after expiry (2026-05-10) -> starts fresh from 2026-05-10 + 6 months = 2026-11-10
    const late = computePlanPeriod('priority', biz, new Date('2026-05-10T00:00:00.000Z'), 6);
    expect(late.periodEnd).toBe('2026-11-10');
  });

  it('enforces photo limits (3 Basic, 6 Priority) and authoritative pricing on registration', async () => {
    const basicTooMany = await ApplicationService.submitApplication({
      businessName: 'Basic Photo Limit Test',
      ownerName: 'Owner',
      phone: '9826012345',
      whatsapp: '9826012345',
      categoryId: 'cat-restaurants',
      address: 'Station Road, Vidisha',
      locality: 'Station Road',
      description: 'Testing photo limit',
      services: [],
      requestedPackage: 'basic',
      subscriptionDuration: 6,
      gallery: ['1.jpg', '2.jpg', '3.jpg', '4.jpg'],
      consentTerms: true,
    });
    expect(basicTooMany.success).toBe(false);

    const priorityOk = await ApplicationService.submitApplication({
      businessName: 'Priority 6 Photo Test',
      ownerName: 'Owner',
      phone: '9826012346',
      whatsapp: '9826012346',
      categoryId: 'cat-restaurants',
      address: 'Civil Lines, Vidisha',
      locality: 'Civil Lines',
      description: 'Testing Priority 1 Year registration',
      services: [],
      requestedPackage: 'priority',
      subscriptionDuration: 12,
      expectedAmount: 1, // attempt to spoof price!
      gallery: ['1.jpg', '2.jpg', '3.jpg', '4.jpg', '5.jpg', '6.jpg'],
      consentTerms: true,
    });
    expect(priorityOk.success).toBe(true);
    expect(priorityOk.application?.planId).toBe('priority');
    expect(priorityOk.application?.planPrice).toBe(6499);
    expect(priorityOk.application?.expectedAmount).toBe(6499);
    expect(priorityOk.application?.subscriptionDuration).toBe(12);
    expect(priorityOk.application?.status).toBe('pending');
  });

  it('requires manual Main Admin payment verification before activating subscription & issuing receipt', async () => {
    const biz = await StorageService.saveBusiness(
      makeBiz({ id: 'biz-pay-test', paymentStatus: 'unpaid', subscriptionStatus: 'pending', isPublished: false })
    );

    const pendingReq = await PaymentService.submitPaymentRequest({
      businessId: biz.id,
      businessName: biz.name,
      planId: 'priority',
      durationMonths: 6,
      referenceNumber: 'UTR-999999',
      paymentMethod: 'upi',
      purpose: 'new_listing',
      submittedBy: 'owner@test.in',
    });

    expect(pendingReq.amount).toBe(3999);
    expect(isBusinessPublished(await StorageService.getBusinessByIdOrSlug(biz.id))).toBe(false);

    // Reject a bogus request
    const badReq = await PaymentService.submitPaymentRequest({
      businessId: biz.id,
      businessName: biz.name,
      planId: 'basic',
      durationMonths: 3,
      referenceNumber: 'FAKE-REF',
      paymentMethod: 'upi',
      purpose: 'new_listing',
      submittedBy: 'owner@test.in',
    });
    const rejRes = await PaymentService.rejectPayment(badReq.id, 'Not received in bank', 'owner@vidishacity.in');
    expect(rejRes.success).toBe(true);
    expect(isBusinessPublished(await StorageService.getBusinessByIdOrSlug(biz.id))).toBe(false);

    // Verify genuine payment with explicit activation date
    const activation = new Date('2026-06-01T00:00:00.000Z');
    const verifyRes = await PaymentService.verifyAndActivatePayment(pendingReq.id, 'owner@vidishacity.in', activation);
    expect(verifyRes.success).toBe(true);
    expect(verifyRes.payment?.amount).toBe(3999);
    expect(verifyRes.payment?.receiptNumber).toMatch(/^VCB-\d{4}-/);
    expect(verifyRes.business?.planId).toBe('priority');
    expect(verifyRes.business?.subscriptionDuration).toBe(6);
    expect(verifyRes.business?.activatedAt).toBe(activation.toISOString());
    expect(verifyRes.business?.listingExpiresAt).toBe('2026-12-01');
    expect(verifyRes.business?.subscriptionStatus).toBe('active');
    expect(isBusinessPublished(verifyRes.business, new Date('2026-07-01T00:00:00.000Z'))).toBe(true);
    expect(generateReceiptNumber('pay-abc123', '2026-12-20')).toBe('VCB-2026-ABC123');
  });

  it('triggers 7-day and 2-day expiry reminders accurately', () => {
    const start = new Date('2026-01-01T00:00:00.000Z');
    const biz = applyVerifiedPlanToBusiness(makeBiz(), 'basic', {
      durationMonths: 3,
      performedBy: 'owner',
      activationDate: start,
    });
    // Expires 2026-04-01
    expect(getPendingExpiryReminder(biz, new Date('2026-03-01T00:00:00.000Z')).due).toBe(false);
    const rem7 = getPendingExpiryReminder(biz, new Date('2026-03-26T12:00:00.000Z'));
    expect(rem7.due).toBe(true);
    if (rem7.due) expect(rem7.type).toBe('7_days');
    const rem2 = getPendingExpiryReminder(biz, new Date('2026-03-31T12:00:00.000Z'));
    expect(rem2.due).toBe(true);
    if (rem2.due) expect(rem2.type).toBe('2_days');
  });

  it('preserves ALL legacy Firestore records (complete, standard_lifetime, premium_monthly, premium_yearly)', () => {
    const legacyComplete = makeBiz({
      id: 'biz-mw65il2s',
      name: "Naveen's Bapu ki kutia",
      packageId: 'complete',
      approvalStatus: 'approved',
      paymentStatus: 'paid',
      isPublished: true,
      listingExpiresAt: '2027-11-07',
    });
    const completeEnt = getEffectiveEntitlement(legacyComplete, new Date('2026-12-20T00:00:00.000Z'));
    expect(completeEnt.isPubliclyActive).toBe(true);
    expect(completeEnt.effectiveTier).toBe('standard');
    expect(completeEnt.hasStandardLifetime).toBe(true);

    const legacyStdLifetime = makeBiz({
      id: 'biz-legacy-std',
      packageId: 'standard_lifetime',
      hasStandardLifetime: true,
      approvalStatus: 'approved',
      paymentStatus: 'paid',
      isPublished: true,
    });
    expect(getEffectiveEntitlement(legacyStdLifetime, new Date('2030-01-01T00:00:00.000Z')).isPubliclyActive).toBe(true);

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

    const legacyPremYearly = makeBiz({
      id: 'biz-legacy-py',
      packageId: 'premium_yearly',
      approvalStatus: 'approved',
      paymentStatus: 'paid',
      isPublished: true,
      premiumStatus: 'active',
      premiumExpiresAt: '2027-12-01',
    });
    expect(getEffectiveEntitlement(legacyPremYearly, new Date('2026-12-20T00:00:00.000Z')).canUsePremiumFeatures).toBe(true);
  });

  it('guarantees Priority downgrades cleanly to legacy Standard Lifetime when owned', () => {
    let biz = makeBiz({ hasStandardLifetime: true, standardActivatedAt: '2026-01-01T00:00:00.000Z' });
    biz = applyVerifiedPlanToBusiness(biz, 'priority', {
      durationMonths: 3,
      performedBy: 'owner',
      activationDate: new Date('2026-01-01T00:00:00.000Z'),
    });
    expect(getEffectiveEntitlement(biz, new Date('2026-02-01T00:00:00.000Z')).effectiveTier).toBe('premium');
    const downgraded = getEffectiveEntitlement(biz, new Date('2026-05-01T00:00:00.000Z'));
    expect(downgraded.isPubliclyActive).toBe(true);
    expect(downgraded.effectiveTier).toBe('standard');
    expect(downgraded.canUsePremiumFeatures).toBe(false);
  });
});
