export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'changes_requested';
export type PaymentStatus = 'unpaid' | 'paid' | 'pending_verification' | 'expired' | 'rejected';

/**
 * Active VidishaCity Business plans:
 * - standard_lifetime: ₹499 one-time, lifetime validity (subject to platform operation & eligibility), 3 photos
 * - premium_monthly: ₹349 subscription, 30 days validity, 6 photos
 * - premium_yearly: ₹2,499 subscription, 365 days validity, 6 photos
 *
 * Legacy plan IDs ('complete', 'priority', 'basic', 'free', 'premium') are retained in the union
 * strictly for backward compatibility with existing Firestore records.
 */
export type ActivePlanId = 'standard_lifetime' | 'premium_monthly' | 'premium_yearly';
export type ListingPackageId =
  | ActivePlanId
  | 'basic'
  | 'free'
  | 'complete'
  | 'priority'
  | 'premium'
  | 'offer_campaign';

export type PremiumPlanId = 'premium_monthly' | 'premium_yearly';
export type PremiumStatus = 'none' | 'active' | 'expired';

export interface PlanDefinition {
  id: ActivePlanId;
  name: string;
  shortName: string;
  badgeLabel: string;
  price: number;
  billingType: 'one_time' | 'subscription';
  billingLabel: string;
  validityLabel: string;
  validityDays: number | null; // null = lifetime
  priceText: string;
  photoLimit: number;
  includesPermanentListing: boolean;
  includesPremiumBadge: boolean;
  includesPriorityPlacement: boolean;
  includesFeaturedProfile: boolean;
  includesOffersPromotion: boolean;
  description: string;
  features: string[];
  isPopular?: boolean;
}

export const BRAND_NAME = 'VIDISHACITY BUSINESS';
export const BRAND_SHORT_NAME = 'VidishaCity Business';
export const BRAND_TAGLINE = 'Connecting Vidisha with Local Businesses.';

export const BUSINESS_PLANS: Record<ActivePlanId, PlanDefinition> = {
  standard_lifetime: {
    id: 'standard_lifetime',
    name: 'Standard Lifetime Listing',
    shortName: 'Standard Lifetime',
    badgeLabel: 'One-Time Payment',
    price: 499,
    billingType: 'one_time',
    billingLabel: 'One-time',
    validityLabel: 'Lifetime',
    validityDays: null,
    priceText: '₹499 One-time',
    photoLimit: 3,
    includesPermanentListing: true,
    includesPremiumBadge: false,
    includesPriorityPlacement: false,
    includesFeaturedProfile: false,
    includesOffersPromotion: false,
    description:
      'Permanent business listing with up to 3 photos, contact actions, Google Maps location, and a dedicated profile URL. Subject to continued platform operation and listing eligibility.',
    features: [
      'Permanent business listing',
      'Maximum 3 business photos',
      'Business name, category & description',
      'Direct Phone Call & WhatsApp contact',
      'Full business address & locality',
      'Google Maps location directions',
      'Opening hours & weekly off',
      'Standard directory placement',
      'Dedicated business profile URL',
    ],
  },
  premium_monthly: {
    id: 'premium_monthly',
    name: 'Premium Monthly',
    shortName: 'Premium Monthly',
    badgeLabel: '30-Day Subscription',
    price: 349,
    billingType: 'subscription',
    billingLabel: 'Subscription',
    validityLabel: '30 Days',
    validityDays: 30,
    priceText: '₹349 / 30 days',
    photoLimit: 6,
    includesPermanentListing: false,
    includesPremiumBadge: true,
    includesPriorityPlacement: true,
    includesFeaturedProfile: true,
    includesOffersPromotion: true,
    description:
      'High-visibility 30-day Premium listing with 6 photos, Premium badge, priority placement, featured profile & offers promotion. Does not include permanent listing.',
    features: [
      'Business listing active for 30 days',
      'Maximum 6 business photos',
      'Premium badge on card & profile',
      'Priority placement above Standard',
      'Featured business profile',
      'Offers & deals promotion',
      'Enhanced local search visibility',
      'Phone Call, WhatsApp & Google Maps',
      'Business description & timings',
    ],
  },
  premium_yearly: {
    id: 'premium_yearly',
    name: 'Premium Yearly',
    shortName: 'Premium Yearly',
    badgeLabel: 'Best Value • 365 Days',
    price: 2499,
    billingType: 'subscription',
    billingLabel: 'Subscription',
    validityLabel: '365 Days',
    validityDays: 365,
    priceText: '₹2,499 / 365 days',
    photoLimit: 6,
    includesPermanentListing: false,
    includesPremiumBadge: true,
    includesPriorityPlacement: true,
    includesFeaturedProfile: true,
    includesOffersPromotion: true,
    description:
      'Full-year Premium visibility for 365 days — save over ₹1,689 compared to monthly renewal. Includes 6 photos, Premium badge, priority placement & offers promotion. Does not include permanent listing.',
    features: [
      'Business listing active for 365 days',
      'Maximum 6 business photos',
      'Premium badge on card & profile',
      'Priority placement above Standard',
      'Featured business profile',
      'Offers & deals promotion',
      'Enhanced local search visibility',
      'Phone Call, WhatsApp & Google Maps',
      'Business description & timings',
    ],
    isPopular: true,
  },
};

export const ACTIVE_PLAN_LIST: PlanDefinition[] = [
  BUSINESS_PLANS.standard_lifetime,
  BUSINESS_PLANS.premium_monthly,
  BUSINESS_PLANS.premium_yearly,
];

export const PACKAGE_PHOTO_LIMITS: Record<string, number> = {
  standard_lifetime: 3,
  premium_monthly: 6,
  premium_yearly: 6,
  // Legacy compatibility
  basic: 3,
  free: 3,
  complete: 3,
  priority: 6,
  premium: 6,
  offer_campaign: 0,
};

export const MAX_BUSINESSES_PER_CATEGORY = 10;

export type SubscriptionDurationMonths = 1 | 3 | 6 | 12;

export const PAYMENT_INSTRUCTIONS = {
  upiId: '7000845940@ybl',
  payeeName: 'VIDISHACITY BUSINESS',
  supportPhone: '+91 7000845940',
  supportWhatsApp: '917000845940',
  supportEmail: 'contact@vidishacity.in',
  note: 'Do not rely on screenshots alone. Listings are activated only after our admin verifies the actual transaction in our bank/UPI statement.',
};

export interface SubscriptionHistoryEntry {
  id: string;
  planId: ListingPackageId;
  planName: string;
  action: 'activated' | 'renewed' | 'upgraded' | 'downgraded' | 'expired' | 'converted_to_lifetime' | 'payment_rejected';
  previousPlan?: string;
  startDate?: string;
  endDate?: string | null;
  amount?: number;
  referenceNumber?: string;
  notes?: string;
  recordedAt: string;
  recordedBy: string;
}

export interface RenewalReminderLog {
  type: '7_days' | '2_days';
  sentAt: string;
  forExpiry: string;
  channel?: 'dashboard' | 'whatsapp' | 'email';
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  order: number;
  isActive: boolean;
  businessCount?: number;
  h1?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoIntro?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LocalityConfig {
  id: string;
  name: string;
  slug: string;
  description?: string;
  h1?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoIntro?: string;
  landmarks?: string[];
  pincode?: string;
  isActive: boolean;
  isCore?: boolean;
  businessCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface BusinessHours {
  open: string;
  close: string;
  isClosed: boolean;
}

export interface Business {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  subcategory?: string;
  description: string;
  phone: string;
  whatsapp: string;
  email?: string;
  address: string;
  locality: string;
  coordinates?: {
    lat: number;
    lng: number;
  };
  mapUrl?: string;
  logoUrl?: string;
  coverImageUrl?: string;
  gallery: string[];
  openingHours?: Record<string, BusinessHours> | string;
  weeklyOff?: string;
  services: string[];
  priceRange: '₹' | '₹₹' | '₹₹₹' | '₹₹₹₹';
  catalog?: Array<{
    name: string;
    price?: number;
    description?: string;
  }>;
  websiteUrl?: string;
  socialLinks?: {
    facebook?: string;
    instagram?: string;
    youtube?: string;
  };
  approvalStatus: ApprovalStatus;
  paymentStatus: PaymentStatus;
  isPublished?: boolean;
  packageId: ListingPackageId;
  /** Separate Standard Lifetime & Premium subscription tracking (Scenarios A–E) */
  hasStandardLifetime?: boolean;
  standardActivatedAt?: string;
  premiumStatus?: PremiumStatus;
  premiumPlan?: PremiumPlanId | null;
  premiumStartAt?: string;
  premiumExpiresAt?: string;
  lastPlanChangeAt?: string;
  subscriptionHistory?: SubscriptionHistoryEntry[];
  renewalRemindersSent?: RenewalReminderLog[];
  /** Business owner identity linking for owner dashboard */
  ownerUid?: string;
  ownerEmail?: string;
  listingStartAt?: string;
  listingExpiresAt?: string;
  isTop10: boolean;
  top10Position?: number; // 1 to 10
  isSponsored: boolean;
  rating?: number;
  reviewCount?: number;
  seoTitle?: string;
  seoDescription?: string;
  lastVerifiedAt?: string;
  viewCount: number;
  clickCount: number;
  callClicks?: number;
  whatsappClicks?: number;
  mapsClicks?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ListingApplication {
  id: string;
  businessName: string;
  ownerName: string;
  ownerUid?: string;
  phone: string;
  whatsapp: string;
  email?: string;
  categoryId: string;
  address: string;
  locality: string;
  mapUrl?: string;
  description: string;
  services: string[];
  openingHours?: string;
  weeklyOff?: string;
  priceRange?: '₹' | '₹₹' | '₹₹₹' | '₹₹₹₹';
  websiteUrl?: string;
  requestedPackage: ListingPackageId;
  requestedDurationMonths?: SubscriptionDurationMonths;
  /** Payment metadata submitted for manual admin verification (NEVER auto-activates) */
  paymentReference?: string;
  paymentMethod?: 'upi' | 'bank_transfer' | 'cash' | 'cheque';
  expectedAmount?: number;
  paymentScreenshotUrl?: string;
  paymentVerificationStatus?: 'unpaid' | 'pending_verification' | 'verified' | 'rejected';
  logoUrl?: string;
  gallery?: string[];
  consentTerms: boolean;
  status: ApprovalStatus;
  adminNotes?: string;
  rejectionReason?: string;
  submittedAt: string;
  updatedAt: string;
  assignedBusinessId?: string;
}

export interface Top10Slot {
  id: string;
  categoryId: string;
  categoryName?: string;
  slotNumber: number; // 1 to 10
  businessId?: string | null;
  businessName?: string | null;
  businessSlug?: string | null;
  assignedAt?: string | null;
  expiresAt?: string | null;
  status: 'active' | 'vacant' | 'expired';
}

export interface PaymentRecord {
  id: string;
  receiptNumber?: string;
  businessId: string;
  businessName: string;
  applicationId?: string;
  amount: number;
  currency: 'INR';
  packageId: ListingPackageId;
  packageName: string;
  validityLabel?: string;
  paymentMethod: 'upi' | 'bank_transfer' | 'cash' | 'cheque';
  referenceNumber: string;
  paymentDate: string;
  periodMonths: number;
  periodDays?: number | null; // null = lifetime
  periodStart: string;
  periodEnd: string;
  status: 'verified' | 'pending' | 'rejected';
  purpose?: 'new_listing' | 'renewal' | 'upgrade_to_premium' | 'convert_to_lifetime' | 'offer_campaign';
  recordedBy: string;
  verifiedBy?: string;
  verifiedAt?: string;
  rejectedReason?: string;
  receiptNotes?: string;
  createdAt: string;
}

export interface Offer {
  id: string;
  businessId: string;
  businessName: string;
  businessSlug?: string;
  businessPhone?: string;
  businessWhatsapp?: string;
  businessAddress?: string;
  businessLocality?: string;
  businessMapUrl?: string;
  isBusinessVerified?: boolean;
  categoryId: string;
  categoryName?: string;
  title: string;
  description: string;
  discountBadge?: string;
  couponCode?: string;
  termsAndConditions: string;
  eligibilityConditions?: string;
  minimumSpend?: number;
  eligibleProducts?: string;
  startDate: string;
  expiryDate: string;
  approvalStatus: ApprovalStatus;
  status: 'active' | 'scheduled' | 'paused' | 'expired';
  isSponsored: boolean;
  businessConfirmed?: boolean;
  redemptionMethod: string;
  bannerUrl?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface OfferClaim {
  id: string;
  claimReference: string;
  offerId: string;
  offerTitle: string;
  businessId: string;
  businessName: string;
  issuedAt: string;
  status: 'issued' | 'confirmed_at_store' | 'cancelled';
  confirmedAt?: string;
  confirmedBy?: string;
  userId?: string;
}

export interface ReportItem {
  id: string;
  businessId: string;
  businessName: string;
  reporterName?: string;
  reporterContact?: string;
  issueType: 'wrong_phone' | 'closed_down' | 'wrong_address' | 'wrong_hours' | 'fraud' | 'other';
  details: string;
  status: 'open' | 'investigating' | 'resolved' | 'dismissed';
  createdAt: string;
  resolvedAt?: string;
  adminNotes?: string;
}

export interface AuditLog {
  id: string;
  action: string;
  performedBy: string;
  targetType: 'business' | 'category' | 'slot' | 'payment' | 'application' | 'offer' | 'settings' | 'banner';
  targetId: string;
  targetName?: string;
  details?: Record<string, any>;
  timestamp: string;
}

export interface ListingPackageConfig {
  id: ListingPackageId;
  name: string;
  pricePerMonth: number;
  annualPrice?: number;
  description: string;
  features: string[];
  photoLimit?: number;
  isPopular?: boolean;
}

export interface AppSettings {
  id: string;
  siteName: string;
  supportPhone: string;
  supportEmail: string;
  supportWhatsApp: string;
  address: string;
  packages: ListingPackageConfig[];
  maintenanceMode: boolean;
  announcement?: {
    active: boolean;
    text: string;
  };
}

export interface SearchFilters {
  query?: string;
  categoryId?: string;
  locality?: string;
  priceRange?: string;
  openNow?: boolean;
  hasOffers?: boolean;
  isSponsored?: boolean;
}

export * from './banner';
