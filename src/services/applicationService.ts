import { StorageService } from './storageService';
import { ListingApplication, Business, BUSINESS_PLANS } from '../types';
import { getAuthoritativePlanPrice, getPlanDefinition, resolvePlanId } from '../utils/subscriptionHelpers';

export const ApplicationService = {
  /**
   * Public: submit a new listing application.
   * Allows independent selection of any of the 3 plans:
   * - standard_lifetime (₹499 one-time, max 3 photos)
   * - premium_monthly (₹349 / 30 days, max 6 photos)
   * - premium_yearly (₹2,499 / 365 days, max 6 photos)
   *
   * NEVER auto-activates a listing upon submission or payment screenshot upload.
   */
  async submitApplication(data: Omit<ListingApplication, 'id' | 'status' | 'submittedAt' | 'updatedAt'>): Promise<{ success: boolean; application?: ListingApplication; error?: string }> {
    // Validation
    if (!data.businessName || data.businessName.trim().length < 2) {
      return { success: false, error: 'Business name is required (min 2 characters).' };
    }
    if (!data.phone || data.phone.trim().length < 10) {
      return { success: false, error: 'Valid phone number is required (min 10 digits).' };
    }
    if (!data.categoryId) {
      return { success: false, error: 'Please select a business category.' };
    }
    if (!data.address || data.address.trim().length < 5) {
      return { success: false, error: 'Please enter a complete business address.' };
    }
    if (!data.consentTerms) {
      return { success: false, error: 'You must agree to the listing policy and terms.' };
    }

    // Disallow free bypass
    if (data.requestedPackage === 'free' || (data.requestedPackage as string) === 'basic_free') {
      return {
        success: false,
        error: 'Please select one of our three plans: Standard Lifetime Listing (₹499), Premium Monthly (₹349), or Premium Yearly (₹2,499).'
      };
    }

    // Resolve plan & enforce authoritative server-safe pricing and photo limits
    const planId = resolvePlanId(data.requestedPackage);
    const plan = getPlanDefinition(planId);
    const gallery = (data.gallery || []).filter(Boolean);
    if (gallery.length > plan.photoLimit) {
      return {
        success: false,
        error: `${plan.name} allows a maximum of ${plan.photoLimit} business photo(s). You submitted ${gallery.length}.`,
      };
    }

    const sanitizedPayload: Omit<ListingApplication, 'id' | 'status' | 'submittedAt' | 'updatedAt'> = {
      ...data,
      requestedPackage: planId,
      // Always compute expectedAmount from authoritative plan catalog (never trust client input)
      expectedAmount: getAuthoritativePlanPrice(planId),
      paymentVerificationStatus: data.paymentReference?.trim()
        ? 'pending_verification'
        : 'unpaid',
      gallery: gallery.slice(0, plan.photoLimit),
    };

    try {
      const app = await StorageService.submitApplication(sanitizedPayload);
      return { success: true, application: app };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to submit application. Please try again.' };
    }
  },

  /**
   * Admin: Get all applications
   */
  async getApplications(): Promise<ListingApplication[]> {
    return StorageService.getApplications();
  },

  /**
   * Public: Track application status by phone number or application ID
   */
  async trackApplication(searchTerm: string): Promise<ListingApplication[]> {
    return StorageService.getApplicationByPhoneOrId(searchTerm);
  },

  /**
   * Admin: Update status
   */
  async updateStatus(
    appId: string,
    status: ListingApplication['status'],
    adminNotes: string,
    performedBy: string
  ): Promise<ListingApplication | null> {
    return StorageService.updateApplicationStatus(appId, status, adminNotes, performedBy);
  },

  /**
   * Admin: Convert an approved application into a business profile (with initial unpaid status)
   */
  async convertToBusiness(application: ListingApplication, performedBy: string): Promise<Business> {
    const slug = application.businessName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const categories = await StorageService.getCategories();
    const category = categories.find(c => c.id === application.categoryId);

    const planId = resolvePlanId(application.requestedPackage);
    const plan = BUSINESS_PLANS[planId];
    const filteredGallery = (application.gallery || []).filter(Boolean).slice(0, plan.photoLimit);

    const newBusiness: Business = {
      id: 'biz-' + Date.now().toString(36),
      name: application.businessName,
      slug: slug || 'business-' + Date.now(),
      categoryId: application.categoryId,
      categoryName: category ? category.name : 'General',
      categorySlug: category ? category.slug : 'general',
      description: application.description || '',
      phone: application.phone,
      whatsapp: application.whatsapp || application.phone,
      email: application.email,
      ownerUid: application.ownerUid,
      ownerEmail: application.email,
      address: application.address,
      locality: application.locality || 'Vidisha',
      mapUrl: application.mapUrl,
      logoUrl: application.logoUrl || undefined,
      coverImageUrl: filteredGallery[0] || undefined,
      gallery: filteredGallery,
      openingHours: application.openingHours || '09:00 AM - 08:00 PM',
      weeklyOff: application.weeklyOff || 'None',
      services: application.services || [],
      priceRange: application.priceRange || '₹₹',
      websiteUrl: application.websiteUrl,
      approvalStatus: 'approved',
      // NEVER activate automatically — must pass explicit admin payment verification
      paymentStatus: application.paymentReference?.trim() ? 'pending_verification' : 'unpaid',
      isPublished: false,
      packageId: planId,
      hasStandardLifetime: false,
      premiumStatus: 'none',
      premiumPlan: null,
      isTop10: false,
      isSponsored: false,
      lastVerifiedAt: new Date().toISOString().split('T')[0],
      viewCount: 0,
      clickCount: 0,
      callClicks: 0,
      whatsappClicks: 0,
      mapsClicks: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const saved = await StorageService.saveBusiness(newBusiness);

    // Update application to approved and link businessId
    await StorageService.updateApplicationStatus(
      application.id,
      'approved',
      `Converted to business ID ${saved.id}. Awaiting admin payment verification for ${plan.name} (₹${plan.price}).`,
      performedBy
    );

    return saved;
  }
};
