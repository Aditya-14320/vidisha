import {
  ActivePlanId,
  BUSINESS_PLANS,
  Business,
  ListingPackageId,
  PaymentRecord,
  PlanDefinition,
  PremiumPlanId,
  SubscriptionHistoryEntry,
} from '../types';

export const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Resolves any active or legacy plan ID to its canonical plan definition.
 * Never trusts client-submitted pricing.
 */
export function resolvePlanId(packageId?: string | null): ActivePlanId {
  const norm = (packageId || '').trim().toLowerCase();
  if (norm === 'premium_yearly' || norm === 'priority' || norm === 'premium') {
    return 'premium_yearly';
  }
  if (norm === 'premium_monthly') {
    return 'premium_monthly';
  }
  return 'standard_lifetime';
}

export function getPlanDefinition(planId: ListingPackageId | string): PlanDefinition {
  return BUSINESS_PLANS[resolvePlanId(planId)];
}

/**
 * Authoritative price lookup — never trust client-submitted amounts.
 */
export function getAuthoritativePlanPrice(planId: ListingPackageId | string): number {
  if (planId === 'offer_campaign') return 299;
  return getPlanDefinition(planId).price;
}

export function isPremiumPlanId(planId?: string | null): planId is PremiumPlanId {
  return planId === 'premium_monthly' || planId === 'premium_yearly';
}

export function isLegacyStandardComplete(biz: Partial<Business>): boolean {
  const pkg = (biz.packageId || '').trim().toLowerCase();
  return pkg === 'complete' || pkg === 'basic' || pkg === 'free';
}

export function isLegacyPriority(biz: Partial<Business>): boolean {
  const pkg = (biz.packageId || '').trim().toLowerCase();
  return pkg === 'priority' || pkg === 'premium';
}

function parseDateSafe(input?: string | Date | null): Date | null {
  if (!input) return null;
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input;
  }
  const str = String(input).trim();
  if (!str) return null;
  // Date-only strings (YYYY-MM-DD) remain active through the end of that UTC day
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const endOfDay = new Date(`${str}T23:59:59.999Z`);
    return Number.isNaN(endOfDay.getTime()) ? null : endOfDay;
  }
  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Computes the complete effective entitlement state for a business at a given instant `now`.
 *
 * Implements all 5 Scenarios cleanly AND stays 100% compatible with legacy Firestore records:
 * - Scenario A: Standard Lifetime only -> active permanently, 3 photos, standard placement
 * - Scenario B: Premium Monthly only -> active for 30 days, inactive after expiry
 * - Scenario C: Premium Yearly only -> active for 365 days, inactive after expiry
 * - Scenario D: Standard Lifetime + Premium -> Premium features while active; auto-downgrades to Standard on expiry
 * - Scenario E: Premium-only later purchases Standard Lifetime -> permanently active even after Premium expires
 */
export interface EffectiveEntitlement {
  /** Whether the business should currently appear as an active public listing */
  isPubliclyActive: boolean;
  /** Whether the business holds an active Standard Lifetime listing */
  hasStandardLifetime: boolean;
  /** Whether the business currently has an active Premium subscription */
  hasActivePremium: boolean;
  /** Whether the business previously had Premium which has now expired */
  hasExpiredPremium: boolean;
  /** Effective display tier: 'premium' | 'standard' | 'inactive' */
  effectiveTier: 'premium' | 'standard' | 'inactive';
  /** Effective active plan label for badges and dashboards */
  effectivePlanLabel: string;
  /** Effective plan ID */
  effectivePlanId: ActivePlanId | null;
  /** Photo upload limit based on current active entitlements (3 for Standard, 6 for Premium) */
  photoLimit: number;
  /** True if eligible for Premium badge, priority placement, featured profile & offers promotion */
  canUsePremiumFeatures: boolean;
  /** Exact Premium expiry Date if applicable */
  premiumExpiresAt: Date | null;
  /** ISO date string (YYYY-MM-DD) of Premium expiry */
  premiumExpiryDateStr: string | null;
  /** Exact remaining whole days until Premium expires (negative if expired, null if no Premium) */
  daysRemaining: number | null;
  /** Expiry reminder state: '2_days' | '7_days' | 'expired' | 'none' */
  reminderUrgency: '2_days' | '7_days' | 'expired' | 'none';
  /** Human-readable status reason for admin/owner dashboards */
  statusSummary: string;
}

export function getEffectiveEntitlement(
  biz: Partial<Business> | null | undefined,
  now: Date = new Date()
): EffectiveEntitlement {
  if (!biz) {
    return {
      isPubliclyActive: false,
      hasStandardLifetime: false,
      hasActivePremium: false,
      hasExpiredPremium: false,
      effectiveTier: 'inactive',
      effectivePlanLabel: 'Inactive',
      effectivePlanId: null,
      photoLimit: 0,
      canUsePremiumFeatures: false,
      premiumExpiresAt: null,
      premiumExpiryDateStr: null,
      daysRemaining: null,
      reminderUrgency: 'none',
      statusSummary: 'Business record not found.',
    };
  }

  const isApproved = biz.approvalStatus === 'approved';
  const isPublishedFlag = biz.isPublished !== false;
  const isPaid = biz.paymentStatus === 'paid';
  const isExpiredPayment = biz.paymentStatus === 'expired';

  // Determine Standard Lifetime ownership:
  // - Explicit `hasStandardLifetime: true` OR paid `standard_lifetime` -> permanently active (never expires)
  // - Legacy `complete` / `basic` -> active permanently if no expiry date, OR while `listingExpiresAt` is unexpired
  //   (preserving all live Firestore records seamlessly while respecting explicit legacy expiry dates)
  const hasExplicitLifetime = biz.hasStandardLifetime === true;
  const isNewStandardPlan = biz.packageId === 'standard_lifetime';
  const isLegacyStd = isLegacyStandardComplete(biz);
  const legacyStdExpDate = isLegacyStd ? parseDateSafe(biz.listingExpiresAt) : null;
  const isLegacyStdValid =
    isLegacyStd && isPaid && (!legacyStdExpDate || legacyStdExpDate.getTime() >= now.getTime());

  const hasStandardLifetime =
    hasExplicitLifetime || (isNewStandardPlan && isPaid) || isLegacyStdValid;

  // Determine Premium subscription dates (prefer dedicated fields, fall back to legacy listingExpiresAt)
  const rawPremiumExpiry =
    biz.premiumExpiresAt ||
    (isPremiumPlanId(biz.packageId) || isLegacyPriority(biz) ? biz.listingExpiresAt : undefined);
  const premiumExpDate = parseDateSafe(rawPremiumExpiry);
  const hasPremiumRecord =
    biz.premiumStatus === 'active' ||
    biz.premiumStatus === 'expired' ||
    isPremiumPlanId(biz.packageId) ||
    isLegacyPriority(biz);

  let daysRemaining: number | null = null;
  if (premiumExpDate) {
    daysRemaining = Math.ceil((premiumExpDate.getTime() - now.getTime()) / MS_PER_DAY);
  }

  const isPremiumUnexpired = premiumExpDate ? premiumExpDate.getTime() >= now.getTime() : false;
  const hasActivePremium =
    hasPremiumRecord &&
    biz.premiumStatus !== 'expired' &&
    !isExpiredPayment &&
    (isPaid || hasExplicitLifetime || biz.premiumStatus === 'active') &&
    isPremiumUnexpired;

  const hasExpiredPremium =
    hasPremiumRecord && !hasActivePremium && Boolean(premiumExpDate && premiumExpDate.getTime() < now.getTime());

  // Determine effective tier & active status
  let effectiveTier: 'premium' | 'standard' | 'inactive' = 'inactive';
  let effectivePlanId: ActivePlanId | null = null;
  let effectivePlanLabel = 'Inactive';
  let photoLimit = 0;
  let statusSummary = 'Awaiting admin approval and payment verification.';

  if (hasActivePremium) {
    effectiveTier = 'premium';
    const resolvedPrem: ActivePlanId =
      biz.premiumPlan === 'premium_monthly' || biz.packageId === 'premium_monthly'
        ? 'premium_monthly'
        : 'premium_yearly';
    effectivePlanId = resolvedPrem;
    effectivePlanLabel = hasStandardLifetime
      ? `${BUSINESS_PLANS[resolvedPrem].shortName} + Lifetime`
      : BUSINESS_PLANS[resolvedPrem].name;
    photoLimit = 6;
    statusSummary = hasStandardLifetime
      ? `Premium active until ${rawPremiumExpiry?.slice(0, 10)}. Will auto-downgrade to Standard Lifetime after expiry.`
      : `Premium subscription active until ${rawPremiumExpiry?.slice(0, 10)}.`;
  } else if (hasStandardLifetime) {
    effectiveTier = 'standard';
    effectivePlanId = 'standard_lifetime';
    effectivePlanLabel = 'Standard Lifetime';
    photoLimit = 3;
    statusSummary = hasExpiredPremium
      ? 'Premium expired — automatically downgraded to Standard Lifetime (listing remains active).'
      : 'Standard Lifetime active permanently.';
  } else if (hasExpiredPremium) {
    effectiveTier = 'inactive';
    effectivePlanId =
      biz.premiumPlan === 'premium_monthly' || biz.packageId === 'premium_monthly'
        ? 'premium_monthly'
        : 'premium_yearly';
    effectivePlanLabel = 'Premium Expired';
    photoLimit = 6; // retain data; do not delete photos
    statusSummary = 'Premium subscription expired. Listing is inactive until renewed or converted to Standard Lifetime.';
  } else {
    // Unpaid / pending business
    const req = resolvePlanId(biz.packageId);
    effectivePlanId = req;
    effectivePlanLabel = BUSINESS_PLANS[req].shortName;
    photoLimit = BUSINESS_PLANS[req].photoLimit;
    if (biz.paymentStatus === 'pending_verification') {
      statusSummary = 'Payment submitted — awaiting admin verification.';
    } else if (biz.paymentStatus === 'rejected') {
      statusSummary = 'Payment rejected — please resubmit valid transaction reference.';
    } else if (biz.approvalStatus === 'pending') {
      statusSummary = 'Registration submitted — awaiting admin review.';
    } else if (biz.approvalStatus === 'rejected') {
      statusSummary = 'Registration rejected by administrator.';
    }
  }

  // Legacy Standard `complete` with a future/past listingExpiresAt:
  // Per migration safety, existing `complete` records are treated as active Standard Lifetime
  // (never abruptly hiding existing live shops Naveen's, Kalpataru, Blue Lagoon!).
  const isPubliclyActive = isApproved && isPublishedFlag && (hasActivePremium || hasStandardLifetime);

  // Determine reminder urgency for Premium plans
  let reminderUrgency: EffectiveEntitlement['reminderUrgency'] = 'none';
  if (hasExpiredPremium) {
    reminderUrgency = 'expired';
  } else if (hasActivePremium && daysRemaining !== null) {
    if (daysRemaining <= 2) {
      reminderUrgency = '2_days';
    } else if (daysRemaining <= 7) {
      reminderUrgency = '7_days';
    }
  }

  return {
    isPubliclyActive,
    hasStandardLifetime,
    hasActivePremium,
    hasExpiredPremium,
    effectiveTier,
    effectivePlanLabel,
    effectivePlanId,
    photoLimit,
    canUsePremiumFeatures: hasActivePremium,
    premiumExpiresAt: premiumExpDate,
    premiumExpiryDateStr: premiumExpDate ? premiumExpDate.toISOString().split('T')[0] : null,
    daysRemaining,
    reminderUrgency,
    statusSummary,
  };
}

/**
 * Computes the next start & end dates for a verified plan activation/renewal.
 * - Standard Lifetime: never expires (periodEnd = 'Lifetime')
 * - Premium renewal BEFORE expiry: extends from existing premiumExpiresAt
 * - Premium renewal AFTER expiry or new purchase: starts from `activationDate`
 */
export function computePlanPeriod(
  planId: ActivePlanId,
  existingBusiness?: Partial<Business> | null,
  activationDate: Date = new Date()
): { periodStart: string; periodEnd: string; periodDays: number | null; validityLabel: string } {
  const plan = BUSINESS_PLANS[planId];
  const todayStr = activationDate.toISOString().split('T')[0];

  if (plan.validityDays === null) {
    return {
      periodStart: todayStr,
      periodEnd: 'Lifetime',
      periodDays: null,
      validityLabel: 'Lifetime (One-time)',
    };
  }

  let start = new Date(activationDate.getTime());
  if (existingBusiness) {
    const ent = getEffectiveEntitlement(existingBusiness, activationDate);
    if (ent.hasActivePremium && ent.premiumExpiresAt && ent.premiumExpiresAt.getTime() > activationDate.getTime()) {
      // Renewal BEFORE expiry: stack new validity period onto current expiry date
      start = new Date(ent.premiumExpiresAt.getTime());
    }
  }

  const end = new Date(start.getTime() + plan.validityDays * MS_PER_DAY);
  return {
    periodStart: todayStr,
    periodEnd: end.toISOString().split('T')[0],
    periodDays: plan.validityDays,
    validityLabel: plan.validityLabel,
  };
}

/**
 * Applies a verified payment to a business record, handling all 5 scenarios cleanly
 * and recording an immutable subscription history entry.
 */
export function applyVerifiedPlanToBusiness(
  business: Business,
  planId: ActivePlanId,
  options: {
    referenceNumber?: string;
    amount?: number;
    performedBy: string;
    activationDate?: Date;
    notes?: string;
  }
): Business {
  const now = options.activationDate || new Date();
  const nowIso = now.toISOString();
  const entBefore = getEffectiveEntitlement(business, now);
  const plan = BUSINESS_PLANS[planId];
  const period = computePlanPeriod(planId, business, now);

  const previousPlanLabel = entBefore.effectivePlanLabel;
  const history = Array.isArray(business.subscriptionHistory) ? [...business.subscriptionHistory] : [];

  let updated: Business = {
    ...business,
    approvalStatus: business.approvalStatus === 'pending' ? 'approved' : business.approvalStatus,
    paymentStatus: 'paid',
    isPublished: true,
    lastPlanChangeAt: nowIso,
    updatedAt: nowIso,
  };

  let action: SubscriptionHistoryEntry['action'] = 'activated';

  if (planId === 'standard_lifetime') {
    // Scenario A or Scenario E (Premium-only converting to Standard Lifetime)
    const wasPremiumOnly = (entBefore.hasActivePremium || entBefore.hasExpiredPremium) && !entBefore.hasStandardLifetime;
    action = wasPremiumOnly ? 'converted_to_lifetime' : 'activated';

    updated.hasStandardLifetime = true;
    updated.standardActivatedAt = updated.standardActivatedAt || nowIso;

    if (entBefore.hasActivePremium) {
      // Keep active Premium intact while adding permanent Standard Lifetime safety net
      updated.isSponsored = true;
    } else {
      updated.packageId = 'standard_lifetime';
      updated.isSponsored = false;
      updated.isTop10 = false;
      updated.listingStartAt = period.periodStart;
      updated.listingExpiresAt = undefined; // Lifetime — no expiry
    }
  } else {
    // Premium Monthly (30 days) or Premium Yearly (365 days)
    if (entBefore.hasActivePremium) {
      action = 'renewed';
    } else if (entBefore.hasStandardLifetime) {
      action = 'upgraded';
    } else if (entBefore.hasExpiredPremium) {
      action = 'renewed';
    } else {
      action = 'activated';
    }

    const effectiveStart =
      entBefore.hasActivePremium && business.premiumStartAt ? business.premiumStartAt : period.periodStart;

    updated.packageId = planId;
    updated.premiumPlan = planId;
    updated.premiumStatus = 'active';
    updated.premiumStartAt = effectiveStart;
    updated.premiumExpiresAt = period.periodEnd;
    updated.listingStartAt = effectiveStart;
    updated.listingExpiresAt = period.periodEnd;
    updated.isSponsored = true;
    updated.hasStandardLifetime = entBefore.hasStandardLifetime || business.hasStandardLifetime === true;
  }

  history.unshift({
    id: `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    planId,
    planName: plan.name,
    action,
    previousPlan: previousPlanLabel,
    startDate: period.periodStart,
    endDate: plan.validityDays === null ? null : period.periodEnd,
    amount: options.amount ?? plan.price,
    referenceNumber: options.referenceNumber,
    notes: options.notes,
    recordedAt: nowIso,
    recordedBy: options.performedBy,
  });

  updated.subscriptionHistory = history.slice(0, 50);
  return updated;
}

/**
 * Generates a clean sequential-style receipt number for verified payments.
 */
export function generateReceiptNumber(paymentId: string, dateStr?: string): string {
  const year = dateStr ? dateStr.slice(0, 4) : String(new Date().getFullYear());
  const suffix = (paymentId || '0000')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(-6)
    .padStart(6, '0');
  return `VCB-${year}-${suffix}`;
}

/**
 * Enforces exact photo limit for a plan (3 for Standard Lifetime, 6 for Premium).
 */
export function getPhotoLimitForPlan(packageId?: string | null, biz?: Partial<Business>): number {
  if (biz) {
    const ent = getEffectiveEntitlement(biz);
    if (ent.photoLimit > 0) return ent.photoLimit;
  }
  return getPlanDefinition(packageId || 'standard_lifetime').photoLimit;
}

/**
 * Checks whether a business needs a 7-day or 2-day expiry reminder that hasn't already been logged.
 */
export function getPendingExpiryReminder(
  biz: Business,
  now: Date = new Date()
): { due: false } | { due: true; type: '7_days' | '2_days'; daysRemaining: number; expiryDate: string } {
  const ent = getEffectiveEntitlement(biz, now);
  if (!ent.hasActivePremium || !ent.premiumExpiryDateStr || ent.daysRemaining === null) {
    return { due: false };
  }
  const type: '7_days' | '2_days' | null =
    ent.daysRemaining <= 2 ? '2_days' : ent.daysRemaining <= 7 ? '7_days' : null;
  if (!type) return { due: false };

  const alreadySent = (biz.renewalRemindersSent || []).some(
    (r) => r.type === type && r.forExpiry === ent.premiumExpiryDateStr
  );
  if (alreadySent) return { due: false };

  return {
    due: true,
    type,
    daysRemaining: Math.max(0, ent.daysRemaining),
    expiryDate: ent.premiumExpiryDateStr,
  };
}

/**
 * Convenience helper to format a payment receipt summary.
 */
export function getReceiptDisplayData(payment: PaymentRecord) {
  return {
    receiptNumber: payment.receiptNumber || generateReceiptNumber(payment.id, payment.paymentDate),
    businessName: payment.businessName,
    planName: payment.packageName || getPlanDefinition(payment.packageId).name,
    amountFormatted: `₹${Number(payment.amount || 0).toLocaleString('en-IN')}`,
    paymentDate: payment.paymentDate,
    referenceNumber: payment.referenceNumber,
    paymentMethod: payment.paymentMethod.replace('_', ' ').toUpperCase(),
    validityLabel:
      payment.validityLabel ||
      (payment.periodEnd === 'Lifetime'
        ? 'Lifetime (One-time)'
        : `${payment.periodStart} to ${payment.periodEnd}`),
    status: payment.status.toUpperCase(),
  };
}
