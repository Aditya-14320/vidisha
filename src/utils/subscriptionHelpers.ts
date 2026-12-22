import {
  ActivePlanId,
  BUSINESS_PLANS,
  Business,
  CorePlanId,
  ListingPackageId,
  OFFICIAL_PLAN_PRICING,
  PaymentRecord,
  PlanDefinition,
  SubscriptionDurationMonths,
  SubscriptionHistoryEntry,
} from '../types';

export const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Adds exact calendar months to a Date (UTC), clamping month-end days cleanly.
 * Examples:
 * - 2026-01-31 + 3 months -> 2026-04-30
 * - 2026-08-31 + 6 months -> 2027-02-28
 * - 2024-02-29 + 12 months -> 2025-02-28
 * Never uses fixed 30-day or 365-day approximations.
 */
export function addCalendarMonths(baseDate: Date, months: number): Date {
  const result = new Date(Date.UTC(
    baseDate.getUTCFullYear(),
    baseDate.getUTCMonth(),
    baseDate.getUTCDate(),
    baseDate.getUTCHours(),
    baseDate.getUTCMinutes(),
    baseDate.getUTCSeconds(),
    baseDate.getUTCMilliseconds()
  ));
  const targetDay = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDayOfTargetMonth = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)
  ).getUTCDate();
  result.setUTCDate(Math.min(targetDay, lastDayOfTargetMonth));
  return result;
}

export function normalizeDurationMonths(
  duration?: number | string | null,
  fallbackPackageId?: string | null
): SubscriptionDurationMonths {
  const num = Number(duration);
  if (num === 3 || num === 6 || num === 12) return num;
  // Legacy package ID fallback
  const pkg = String(fallbackPackageId || '').trim().toLowerCase();
  if (pkg === 'premium_yearly') return 12;
  return 3;
}

export function formatDurationLabel(months: SubscriptionDurationMonths | number): string {
  if (Number(months) === 12) return '1 Year';
  if (Number(months) === 6) return '6 Months';
  if (Number(months) === 3) return '3 Months';
  return `${months} Month${Number(months) === 1 ? '' : 's'}`;
}

/**
 * Resolves any active or legacy plan ID to canonical CorePlanId ('basic' | 'priority').
 * Never trusts client-submitted pricing.
 */
export function resolvePlanId(packageId?: string | null): CorePlanId {
  const norm = (packageId || '').trim().toLowerCase();
  if (
    norm === 'priority' ||
    norm === 'premium' ||
    norm === 'premium_monthly' ||
    norm === 'premium_yearly'
  ) {
    return 'priority';
  }
  return 'basic';
}

export function getPlanDefinition(planId: ListingPackageId | string): PlanDefinition {
  return BUSINESS_PLANS[resolvePlanId(planId)];
}

/**
 * Authoritative price lookup — never trusts client-submitted amounts.
 * Optionally accepts Main Admin custom pricing from Firestore appSettings/pricing.
 */
export function getAuthoritativePlanPrice(
  planId: ListingPackageId | string,
  durationMonths?: SubscriptionDurationMonths | number | null,
  customPricing?: Partial<Record<CorePlanId, Partial<Record<SubscriptionDurationMonths, number>>>> | null
): number {
  if (planId === 'offer_campaign') return 299;
  const canonical = resolvePlanId(planId);
  const months = normalizeDurationMonths(durationMonths, planId);
  const override = customPricing?.[canonical]?.[months];
  if (typeof override === 'number' && Number.isFinite(override) && override > 0) {
    return Math.round(override);
  }
  return OFFICIAL_PLAN_PRICING[canonical][months];
}

export function isPremiumPlanId(planId?: string | null): boolean {
  const norm = (planId || '').trim().toLowerCase();
  return (
    norm === 'priority' ||
    norm === 'premium' ||
    norm === 'premium_monthly' ||
    norm === 'premium_yearly'
  );
}

export function isLegacyStandardComplete(biz: Partial<Business>): boolean {
  const pkg = (biz.planId || biz.packageId || '').trim().toLowerCase();
  return pkg === 'complete' || pkg === 'standard_lifetime' || pkg === 'free';
}

export function isLegacyPriority(biz: Partial<Business>): boolean {
  const pkg = (biz.packageId || '').trim().toLowerCase();
  return pkg === 'premium_monthly' || pkg === 'premium_yearly' || pkg === 'premium';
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

export interface EffectiveEntitlement {
  /** Whether the business should currently appear as an active public listing */
  isPubliclyActive: boolean;
  /** Whether the business holds a permanent legacy Standard Lifetime listing */
  hasStandardLifetime: boolean;
  /** Whether the business currently has an active Priority / Premium subscription */
  hasActivePremium: boolean;
  /** Whether the business previously had Priority / Premium which has now expired */
  hasExpiredPremium: boolean;
  /** Whether the business has an active Basic paid subscription */
  hasActiveBasicSubscription: boolean;
  /** Whether a Basic subscription has expired */
  hasExpiredBasic: boolean;
  /** Effective display tier: 'premium' (Priority) | 'standard' (Basic) | 'inactive' */
  effectiveTier: 'premium' | 'standard' | 'inactive';
  /** Effective active plan label for badges and dashboards */
  effectivePlanLabel: string;
  /** Effective canonical plan ID */
  effectivePlanId: ActivePlanId | null;
  /** Photo upload limit based on current active entitlements (3 for Basic, 6 for Priority) */
  photoLimit: number;
  /** True if eligible for Gold Priority Badge, priority placement & offers promotion */
  canUsePremiumFeatures: boolean;
  /** Exact subscription expiry Date if applicable */
  premiumExpiresAt: Date | null;
  /** ISO date string (YYYY-MM-DD) of expiry */
  premiumExpiryDateStr: string | null;
  /** Exact remaining whole days until expiry (negative if expired, null if no expiry) */
  daysRemaining: number | null;
  /** Expiry reminder state: '2_days' | '7_days' | 'expired' | 'none' */
  reminderUrgency: '2_days' | '7_days' | 'expired' | 'none';
  /** Human-readable status reason for admin/owner dashboards */
  statusSummary: string;
}

/**
 * Computes the complete effective entitlement state for a business at `now`.
 * Preserves 100% compatibility with ALL existing Firestore records:
 * - Legacy `standard_lifetime` / `complete` / `hasStandardLifetime: true` -> active Basic permanently
 * - Legacy `premium_monthly` / `premium_yearly` / `premium` -> active Priority until expiry
 * - Restored `basic` (3/6/12 calendar months) -> active Basic until expiry
 * - Restored `priority` (3/6/12 calendar months) -> active Priority until expiry
 * - Standard Lifetime + Priority -> auto-downgrades to Basic when Priority expires
 */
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
      hasActiveBasicSubscription: false,
      hasExpiredBasic: false,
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
  const isExplicitlyInactive = biz.subscriptionStatus === 'inactive';
  const isExplicitlyExpired = biz.subscriptionStatus === 'expired' || isExpiredPayment;

  const pkgNorm = String(biz.planId || biz.packageId || '').trim().toLowerCase();

  // 1. Check permanent legacy Standard Lifetime ownership (never disrupts existing live businesses)
  const hasExplicitLifetime = biz.hasStandardLifetime === true;
  const isLegacyStdLifetime =
    biz.packageId === 'standard_lifetime' || isLegacyStandardComplete(biz);
  const legacyStdExpDate = isLegacyStdLifetime ? parseDateSafe(biz.listingExpiresAt) : null;
  const isLegacyStdValid =
    isLegacyStdLifetime &&
    isPaid &&
    !isExplicitlyInactive &&
    (!legacyStdExpDate || legacyStdExpDate.getTime() >= now.getTime());

  const hasStandardLifetime =
    !isExplicitlyInactive && (hasExplicitLifetime || isLegacyStdValid);

  // 2. Check Priority / Premium subscription
  const isPriorityPkg = isPremiumPlanId(biz.planId) || isPremiumPlanId(biz.packageId) || isLegacyPriority(biz);
  const rawPriorityExpiry =
    biz.listingExpiresAt || biz.premiumExpiresAt;
  const hasPriorityRecord =
    isPriorityPkg || biz.premiumStatus === 'active' || biz.premiumStatus === 'expired';
  const priorityExpDate = hasPriorityRecord ? parseDateSafe(rawPriorityExpiry) : null;

  const isPriorityUnexpired = priorityExpDate ? priorityExpDate.getTime() >= now.getTime() : false;
  const hasActivePremium =
    hasPriorityRecord &&
    !isExplicitlyInactive &&
    !isExplicitlyExpired &&
    biz.premiumStatus !== 'expired' &&
    (isPaid || hasExplicitLifetime || biz.premiumStatus === 'active' || biz.subscriptionStatus === 'active') &&
    isPriorityUnexpired;

  const hasExpiredPremium =
    hasPriorityRecord &&
    !hasActivePremium &&
    Boolean(priorityExpDate && priorityExpDate.getTime() < now.getTime());

  // 3. Check Basic subscription (restored 3/6/12 month plan OR legacy `basic` record)
  const isBasicPkg = pkgNorm === 'basic' || (!isPriorityPkg && !isLegacyStdLifetime && biz.planId === 'basic');
  const basicExpDate = isBasicPkg ? parseDateSafe(biz.listingExpiresAt) : null;
  const hasActiveBasicSubscription =
    isBasicPkg &&
    isPaid &&
    !isExplicitlyInactive &&
    !isExplicitlyExpired &&
    (!basicExpDate || basicExpDate.getTime() >= now.getTime());

  const hasExpiredBasic =
    isBasicPkg &&
    !hasActiveBasicSubscription &&
    Boolean(basicExpDate && basicExpDate.getTime() < now.getTime());

  // Compute remaining days from whichever expiry applies
  const relevantExpDate = hasPriorityRecord ? priorityExpDate : basicExpDate;
  const relevantExpStr = relevantExpDate ? relevantExpDate.toISOString().split('T')[0] : null;
  let daysRemaining: number | null = null;
  if (relevantExpDate) {
    daysRemaining = Math.ceil((relevantExpDate.getTime() - now.getTime()) / MS_PER_DAY);
  }

  // 4. Determine effective tier, label, photo limit & status summary
  let effectiveTier: 'premium' | 'standard' | 'inactive' = 'inactive';
  let effectivePlanId: ActivePlanId | null = null;
  let effectivePlanLabel = 'Inactive';
  let photoLimit = 0;
  let statusSummary = 'Awaiting Main Admin approval and payment verification.';

  if (hasActivePremium) {
    effectiveTier = 'premium';
    effectivePlanId = 'priority';
    const durLabel = biz.subscriptionDuration ? ` (${formatDurationLabel(biz.subscriptionDuration)})` : '';
    effectivePlanLabel = `Priority Listing${durLabel}`;
    photoLimit = 6;
    statusSummary = `Priority Listing active until ${relevantExpStr}.`;
  } else if (hasActiveBasicSubscription) {
    effectiveTier = 'standard';
    effectivePlanId = 'basic';
    const durLabel = biz.subscriptionDuration ? ` (${formatDurationLabel(biz.subscriptionDuration)})` : '';
    effectivePlanLabel = `Basic Listing${durLabel}`;
    photoLimit = 3;
    statusSummary = basicExpDate
      ? `Basic Listing active until ${relevantExpStr}.`
      : 'Basic Listing active.';
  } else if (hasStandardLifetime) {
    effectiveTier = 'standard';
    effectivePlanId = 'basic';
    effectivePlanLabel = 'Basic (Legacy Lifetime)';
    photoLimit = 3;
    statusSummary = hasExpiredPremium
      ? 'Priority expired — automatically downgraded to legacy Standard Lifetime listing.'
      : 'Legacy Standard Lifetime listing active.';
  } else if (hasExpiredPremium) {
    effectiveTier = 'inactive';
    effectivePlanId = 'priority';
    effectivePlanLabel = 'Priority Expired';
    photoLimit = 6; // retain photos; never delete data
    statusSummary = 'Priority Listing expired. Renew to restore public visibility.';
  } else if (hasExpiredBasic) {
    effectiveTier = 'inactive';
    effectivePlanId = 'basic';
    effectivePlanLabel = 'Basic Expired';
    photoLimit = 3;
    statusSummary = 'Basic Listing expired. Renew to restore public visibility.';
  } else {
    const req = resolvePlanId(biz.planId || biz.packageId);
    effectivePlanId = req;
    effectivePlanLabel = BUSINESS_PLANS[req].name;
    photoLimit = BUSINESS_PLANS[req].photoLimit;
    if (biz.paymentStatus === 'pending_verification') {
      statusSummary = 'Payment submitted — awaiting Main Admin verification.';
    } else if (biz.paymentStatus === 'rejected') {
      statusSummary = 'Payment rejected — please resubmit valid transaction reference.';
    } else if (biz.approvalStatus === 'pending') {
      statusSummary = 'Registration submitted — awaiting Main Admin review.';
    } else if (biz.approvalStatus === 'rejected') {
      statusSummary = 'Registration rejected by Main Admin.';
    }
  }

  const isPubliclyActive =
    isApproved &&
    isPublishedFlag &&
    (hasActivePremium || hasActiveBasicSubscription || hasStandardLifetime);

  let reminderUrgency: EffectiveEntitlement['reminderUrgency'] = 'none';
  if (hasExpiredPremium || hasExpiredBasic) {
    reminderUrgency = 'expired';
  } else if (relevantExpDate && daysRemaining !== null && (hasActivePremium || hasActiveBasicSubscription)) {
    if (daysRemaining <= 2) reminderUrgency = '2_days';
    else if (daysRemaining <= 7) reminderUrgency = '7_days';
  }

  return {
    isPubliclyActive,
    hasStandardLifetime,
    hasActivePremium,
    hasExpiredPremium,
    hasActiveBasicSubscription,
    hasExpiredBasic,
    effectiveTier,
    effectivePlanLabel,
    effectivePlanId,
    photoLimit,
    canUsePremiumFeatures: hasActivePremium,
    premiumExpiresAt: relevantExpDate,
    premiumExpiryDateStr: relevantExpStr,
    daysRemaining,
    reminderUrgency,
    statusSummary,
  };
}

/**
 * Computes exact calendar-month subscription start & end dates from actual activation date.
 * - Renewing BEFORE expiry stacks the calendar months onto the existing expiry date.
 * - Renewing AFTER expiry or activating fresh starts from `activationDate`.
 */
export function computePlanPeriod(
  planId: ListingPackageId | string,
  existingBusiness?: Partial<Business> | null,
  activationDate: Date = new Date(),
  durationMonths?: SubscriptionDurationMonths | number | null
): {
  planId: CorePlanId;
  durationMonths: SubscriptionDurationMonths;
  periodStart: string;
  periodEnd: string;
  periodDays: number;
  validityLabel: string;
} {
  const canonical = resolvePlanId(planId);
  const months = normalizeDurationMonths(durationMonths || existingBusiness?.subscriptionDuration, planId);
  const activationDateStr = activationDate.toISOString().split('T')[0];

  let start = new Date(activationDate.getTime());
  if (existingBusiness) {
    const existingExp = parseDateSafe(existingBusiness.listingExpiresAt || existingBusiness.premiumExpiresAt);
    const sameActiveTier =
      (canonical === 'priority' && getEffectiveEntitlement(existingBusiness, activationDate).hasActivePremium) ||
      (canonical === 'basic' && getEffectiveEntitlement(existingBusiness, activationDate).hasActiveBasicSubscription);
    if (sameActiveTier && existingExp && existingExp.getTime() > activationDate.getTime()) {
      // Renewal before expiry: extend from current expiry date
      start = new Date(
        Date.UTC(
          existingExp.getUTCFullYear(),
          existingExp.getUTCMonth(),
          existingExp.getUTCDate()
        )
      );
    }
  }

  const end = addCalendarMonths(start, months);
  const endStr = end.toISOString().split('T')[0];
  const periodDays = Math.round((end.getTime() - start.getTime()) / MS_PER_DAY);

  return {
    planId: canonical,
    durationMonths: months,
    periodStart: activationDateStr,
    periodEnd: endStr,
    periodDays,
    validityLabel: formatDurationLabel(months),
  };
}

/**
 * Applies a verified payment to a business record, saving ALL required subscription fields:
 * planId, planName, planPrice, subscriptionDuration, activatedAt, listingExpiresAt,
 * paymentStatus, subscriptionStatus — with ZERO undefined fields.
 */
export function applyVerifiedPlanToBusiness(
  business: Business,
  planIdInput: ListingPackageId | string,
  options: {
    durationMonths?: SubscriptionDurationMonths | number;
    referenceNumber?: string;
    amount?: number;
    performedBy: string;
    activationDate?: Date;
    notes?: string;
    customPricing?: Partial<Record<CorePlanId, Partial<Record<SubscriptionDurationMonths, number>>>> | null;
  }
): Business {
  const now = options.activationDate || new Date();
  const nowIso = now.toISOString();
  const canonical = resolvePlanId(planIdInput);
  const plan = BUSINESS_PLANS[canonical];
  const durationMonths = normalizeDurationMonths(
    options.durationMonths ?? business.subscriptionDuration,
    planIdInput
  );
  const authoritativePrice = getAuthoritativePlanPrice(canonical, durationMonths, options.customPricing);
  const period = computePlanPeriod(canonical, business, now, durationMonths);
  const entBefore = getEffectiveEntitlement(business, now);
  const history = Array.isArray(business.subscriptionHistory) ? [...business.subscriptionHistory] : [];

  const isSameTierRenewal =
    (canonical === 'priority' && entBefore.hasActivePremium) ||
    (canonical === 'basic' && entBefore.hasActiveBasicSubscription);
  const action: SubscriptionHistoryEntry['action'] = isSameTierRenewal
    ? 'renewed'
    : entBefore.isPubliclyActive && canonical === 'priority'
    ? 'upgraded'
    : entBefore.isPubliclyActive && canonical === 'basic'
    ? 'downgraded'
    : 'activated';

  const effectiveActivatedAt = isSameTierRenewal && business.activatedAt ? business.activatedAt : nowIso;

  const updated: Business = {
    ...business,
    approvalStatus: business.approvalStatus === 'pending' ? 'approved' : business.approvalStatus,
    paymentStatus: 'paid',
    subscriptionStatus: 'active',
    isPublished: true,
    // Canonical restored fields
    planId: canonical,
    planName: plan.name,
    planPrice: authoritativePrice,
    subscriptionDuration: durationMonths,
    activatedAt: effectiveActivatedAt,
    listingStartAt: period.periodStart,
    listingExpiresAt: period.periodEnd,
    // Synchronized legacy fields for full compatibility
    packageId: canonical,
    lastPlanChangeAt: nowIso,
    updatedAt: nowIso,
  };

  if (canonical === 'priority') {
    updated.isSponsored = true;
    updated.premiumStatus = 'active';
    updated.premiumPlan = 'priority';
    updated.premiumStartAt = effectiveActivatedAt;
    updated.premiumExpiresAt = period.periodEnd;
  } else {
    updated.isSponsored = false;
    updated.isTop10 = false;
    // Preserve permanent legacy safety net flag only if the business already owned one
    if (business.hasStandardLifetime === true) {
      updated.hasStandardLifetime = true;
    }
    updated.premiumStatus = 'none';
    updated.premiumPlan = null;
    delete updated.premiumExpiresAt;
    delete updated.premiumStartAt;
  }

  const historyEntry: SubscriptionHistoryEntry = {
    id: `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    planId: canonical,
    planName: `${plan.name} (${period.validityLabel})`,
    action,
    previousPlan: entBefore.effectivePlanLabel,
    startDate: period.periodStart,
    endDate: period.periodEnd,
    amount: options.amount ?? authoritativePrice,
    recordedAt: nowIso,
    recordedBy: options.performedBy,
  };
  if (options.referenceNumber) historyEntry.referenceNumber = options.referenceNumber;
  if (options.notes) historyEntry.notes = options.notes;

  history.unshift(historyEntry);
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
 * Enforces exact photo limit for a plan (3 for Basic, 6 for Priority).
 */
export function getPhotoLimitForPlan(packageId?: string | null, biz?: Partial<Business>): number {
  if (biz) {
    const ent = getEffectiveEntitlement(biz);
    if (ent.photoLimit > 0) return ent.photoLimit;
  }
  return getPlanDefinition(packageId || 'basic').photoLimit;
}

/**
 * Checks whether a business needs a 7-day or 2-day expiry reminder that hasn't already been logged.
 */
export function getPendingExpiryReminder(
  biz: Business,
  now: Date = new Date()
): { due: false } | { due: true; type: '7_days' | '2_days'; daysRemaining: number; expiryDate: string } {
  const ent = getEffectiveEntitlement(biz, now);
  if ((!ent.hasActivePremium && !ent.hasActiveBasicSubscription) || !ent.premiumExpiryDateStr || ent.daysRemaining === null) {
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
    planName: payment.planName || payment.packageName || getPlanDefinition(payment.packageId).name,
    amountFormatted: `₹${Number(payment.amount || 0).toLocaleString('en-IN')}`,
    paymentDate: payment.paymentDate,
    referenceNumber: payment.referenceNumber,
    paymentMethod: payment.paymentMethod.replace('_', ' ').toUpperCase(),
    validityLabel:
      payment.validityLabel ||
      (payment.subscriptionDuration ? formatDurationLabel(payment.subscriptionDuration) : null) ||
      (payment.periodEnd === 'Lifetime'
        ? 'Lifetime (Legacy)'
        : `${payment.periodStart} to ${payment.periodEnd}`),
    status: payment.status.toUpperCase(),
  };
}
