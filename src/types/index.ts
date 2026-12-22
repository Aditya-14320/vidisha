export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'changes_requested';
export type PaymentStatus = 'unpaid' | 'paid' | 'pending_verification' | 'expired' | 'rejected';

export type AdminRole = 'main_admin' | 'admin' | 'superadmin' | 'staff';

export interface AdminUserRecord {
  uid: string;
  email: string;
  name: string;
  role: AdminRole;
  isActive: boolean;
  createdAt: string;
  createdByUid?: string;
  createdByName?: string;
  updatedAt?: string;
  updatedByUid?: string;
  updatedByName?: string;
  lastLoginAt?: string;
}

/**
 * Official VidishaCity Business Listing Plans:
 * - basic: Standard Directory Listing (3 photos)
 *   - 3 Months: ₹1,499 | 6 Months: ₹2,499 | 1 Year (12 Months): ₹4,499
 * - priority: Priority Listing (6 photos, priority placement, gold badge, offers & 7-day banner)
 *   - 3 Months: ₹2,499 | 6 Months: ₹3,999 | 1 Year (12 Months): ₹6,499
 *
 * Legacy plan IDs ('standard_lifetime', 'premium_monthly', 'premium_yearly', 'complete', 'free', 'premium')
 * are retained strictly for backward compatibility with existing Firestore records.
 */
export type SubscriptionDurationMonths = 3 | 6 | 12;
export type LegacyDurationMonths = 1 | 3 | 6 | 12;
export type CorePlanId = 'basic' | 'priority';
export type SubscriptionStatus = 'inactive' | 'pending' | 'active' | 'expired';

export type ActivePlanId = CorePlanId;
export type ListingPackageId =
  | CorePlanId
  | 'standard_lifetime'
  | 'premium_monthly'
  | 'premium_yearly'
  | 'free'
  | 'complete'
  | 'premium'
  | 'offer_campaign';

export type PremiumPlanId = 'priority' | 'premium_monthly' | 'premium_yearly';
export type PremiumStatus = 'none' | 'active' | 'expired';

export interface DurationOption {
  months: SubscriptionDurationMonths;
  label: string;
  shortLabel: string;
  price: number;
  priceText: string;
}

export interface PlanDefinition {
  id: CorePlanId;
  name: string;
  shortName: string;
  badgeLabel: string;
  /** Default 3-month entry price */
  price: number;
  pricing: Record<SubscriptionDurationMonths, number>;
  durations: DurationOption[];
  billingType: 'subscription';
  billingLabel: string;
  validityLabel: string;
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

export const SUBSCRIPTION_DURATIONS: Array<{
  months: SubscriptionDurationMonths;
  label: string;
  shortLabel: string;
}> = [
  { months: 3, label: '3 Months', shortLabel: '3 Months' },
  { months: 6, label: '6 Months', shortLabel: '6 Months' },
  { months: 12, label: '1 Year', shortLabel: '1 Year' },
];

export const OFFICIAL_PLAN_PRICING: Record<CorePlanId, Record<SubscriptionDurationMonths, number>> = {
  basic: {
    3: 1499,
    6: 2499,
    12: 4499,
  },
  priority: {
    3: 2499,
    6: 3999,
    12: 6499,
  },
};

export const BUSINESS_PLANS: Record<CorePlanId, PlanDefinition> = {
  basic: {
    id: 'basic',
    name: 'Basic Listing',
    shortName: 'Basic',
    badgeLabel: 'Verified Merchant',
    price: 1499,
    pricing: OFFICIAL_PLAN_PRICING.basic,
    durations: [
      { months: 3, label: '3 Months', shortLabel: '3M', price: 1499, priceText: '₹1,499' },
      { months: 6, label: '6 Months', shortLabel: '6M', price: 2499, priceText: '₹2,499' },
      { months: 12, label: '1 Year', shortLabel: '1Y', price: 4499, priceText: '₹4,499' },
    ],
    billingType: 'subscription',
    billingLabel: 'Subscription',
    validityLabel: '3 / 6 / 12 Months',
    photoLimit: 3,
    includesPermanentListing: false,
    includesPremiumBadge: false,
    includesPriorityPlacement: false,
    includesFeaturedProfile: false,
    includesOffersPromotion: false,
    description:
      'Complete standard business listing on VidishaCity with verified badge, direct Call & WhatsApp buttons, address, Google Maps location, and custom profile URL.',
    features: [
      '3 Business Photos',
      'Standard Directory Listing',
      'Verified Merchant Badge',
      'Call Button',
      'WhatsApp Button',
      'Full Business Address',
      'Locality and Google Maps Location',
      'Business Opening Hours',
      'Business Description',
      'Custom Business Profile URL',
    ],
  },
  priority: {
    id: 'priority',
    name: 'Priority Listing',
    shortName: 'Priority',
    badgeLabel: 'Gold Priority • Paid Placement',
    price: 2499,
    pricing: OFFICIAL_PLAN_PRICING.priority,
    durations: [
      { months: 3, label: '3 Months', shortLabel: '3M', price: 2499, priceText: '₹2,499' },
      { months: 6, label: '6 Months', shortLabel: '6M', price: 3999, priceText: '₹3,999' },
      { months: 12, label: '1 Year', shortLabel: '1Y', price: 6499, priceText: '₹6,499' },
    ],
    billingType: 'subscription',
    billingLabel: 'Subscription',
    validityLabel: '3 / 6 / 12 Months',
    photoLimit: 6,
    includesPermanentListing: false,
    includesPremiumBadge: true,
    includesPriorityPlacement: true,
    includesFeaturedProfile: true,
    includesOffersPromotion: true,
    description:
      'High-visibility paid placement above standard listings with 6 photos, Gold Priority Badge, Offers Page promotion, eligible in-store campaign, and a 7-day homepage slide banner.',
    features: [
      '6 Business Photos',
      'Priority Placement Above Standard Paid Listings',
      'Gold Priority Badge',
      'All Basic Listing Features',
      '1 Month Offers Page Promotion',
      '1 Eligible In-Store Offer/Campaign',
      '7-Day Homepage Slide Banner',
    ],
    isPopular: true,
  },
};

// Priority prominently listed first
export const ACTIVE_PLAN_LIST: PlanDefinition[] = [
  BUSINESS_PLANS.priority,
  BUSINESS_PLANS.basic,
];

export const PACKAGE_PHOTO_LIMITS: Record<string, number> = {
  basic: 3,
  priority: 6,
  // Legacy compatibility
  standard_lifetime: 3,
  premium_monthly: 6,
  premium_yearly: 6,
  free: 3,
  complete: 3,
  premium: 6,
  offer_campaign: 0,
};

export const MAX_BUSINESSES_PER_CATEGORY = 10;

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
  /** Canonical restored subscription fields */
  planId?: CorePlanId;
  planName?: string;
  planPrice?: number;
  subscriptionDuration?: SubscriptionDurationMonths;
  activatedAt?: string;
  subscriptionStatus?: SubscriptionStatus;
  /** Legacy / separate Standard Lifetime & Premium subscription tracking (preserved for existing records) */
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
  /** Admin / Staff submission & approval activity tracking */
  createdByUid?: string;
  createdByName?: string;
  createdByRole?: 'main_admin' | 'staff';
  approvedByUid?: string;
  approvedByName?: string;
  approvedAt?: string;
  rejectedByUid?: string;
  rejectedByName?: string;
  rejectedAt?: string;
  rejectionReason?: string;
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
  requestedDurationMonths?: LegacyDurationMonths;
  subscriptionDuration?: SubscriptionDurationMonths;
  planId?: CorePlanId;
  planName?: string;
  planPrice?: number;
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
  planId?: CorePlanId;
  planName?: string;
  planPrice?: number;
  subscriptionDuration?: SubscriptionDurationMonths;
  activatedAt?: string;
  listingExpiresAt?: string;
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
  performedByUid?: string;
  performedByRole?: AdminRole;
  targetType: 'business' | 'category' | 'slot' | 'payment' | 'application' | 'offer' | 'settings' | 'banner' | 'staff' | 'admin';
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
