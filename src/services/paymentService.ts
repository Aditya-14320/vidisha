import { StorageService } from './storageService';
import {
  PaymentRecord,
  Business,
  ActivePlanId,
  BUSINESS_PLANS,
  SubscriptionDurationMonths,
} from '../types';
import {
  applyVerifiedPlanToBusiness,
  computePlanPeriod,
  formatDurationLabel,
  generateReceiptNumber,
  getAuthoritativePlanPrice,
  getEffectiveEntitlement,
  getPendingExpiryReminder,
  normalizeDurationMonths,
  resolvePlanId,
} from '../utils/subscriptionHelpers';

export const PaymentService = {
  /**
   * Get all payment records
   */
  async getPayments(): Promise<PaymentRecord[]> {
    return StorageService.getPayments();
  },

  /**
   * Get payments belonging to a specific business (for owner dashboard & accounting)
   */
  async getPaymentsForBusiness(businessId: string): Promise<PaymentRecord[]> {
    const all = await StorageService.getPayments();
    return all.filter((p) => p.businessId === businessId);
  },

  /**
   * Owner submits a manual payment reference for activation/renewal/upgrade.
   * Status is strictly 'pending' — NEVER activates or extends any plan until Main Admin verifies!
   */
  async submitPaymentRequest(params: {
    businessId: string;
    businessName: string;
    planId: ActivePlanId | string;
    durationMonths?: SubscriptionDurationMonths;
    referenceNumber: string;
    paymentMethod: PaymentRecord['paymentMethod'];
    purpose: NonNullable<PaymentRecord['purpose']>;
    notes?: string;
    submittedBy: string;
  }): Promise<PaymentRecord> {
    const canonical = resolvePlanId(params.planId);
    const months = normalizeDurationMonths(params.durationMonths, params.planId);
    const plan = BUSINESS_PLANS[canonical];
    const customPricing = await StorageService.getPlanPricing().catch(() => null);
    const authoritativeAmount = getAuthoritativePlanPrice(canonical, months, customPricing);
    const todayStr = new Date().toISOString().split('T')[0];

    const pendingRecord = await StorageService.recordPayment({
      businessId: params.businessId,
      businessName: params.businessName,
      amount: authoritativeAmount,
      currency: 'INR',
      packageId: canonical,
      packageName: `${plan.name} (${formatDurationLabel(months)})`,
      planId: canonical,
      planName: plan.name,
      planPrice: authoritativeAmount,
      subscriptionDuration: months,
      validityLabel: formatDurationLabel(months),
      paymentMethod: params.paymentMethod,
      referenceNumber: params.referenceNumber.trim(),
      paymentDate: todayStr,
      periodMonths: months,
      periodStart: todayStr,
      periodEnd: 'Pending Verification',
      status: 'pending',
      purpose: params.purpose,
      recordedBy: params.submittedBy,
      receiptNotes: params.notes,
    });

    return pendingRecord;
  },

  /**
   * Main Admin records a payment directly (verified or pending).
   * Enforces authoritative plan price & calculates exact calendar-month expiry when verified.
   */
  async recordPayment(paymentData: Omit<PaymentRecord, 'id' | 'createdAt'>): Promise<PaymentRecord> {
    const now = new Date();
    const record = await StorageService.recordPayment(paymentData);

    if (!record.receiptNumber) {
      record.receiptNumber = generateReceiptNumber(record.id, record.paymentDate || now.toISOString());
    }

    return record;
  },

  /**
   * Main Admin explicitly verifies a pending payment, activates/renews/upgrades the business plan
   * with exact calendar-month expiry calculated from `activationDate`, and generates a receipt number.
   */
  async verifyAndActivatePayment(
    paymentId: string,
    verifiedBy: string,
    activationDate: Date = new Date()
  ): Promise<{ success: boolean; payment?: PaymentRecord; business?: Business; error?: string }> {
    const allPayments = await StorageService.getPayments();
    const payment = allPayments.find((p) => p.id === paymentId);
    if (!payment) {
      return { success: false, error: 'Payment record not found.' };
    }
    if (payment.status === 'verified') {
      return { success: false, error: 'Payment is already verified.' };
    }

    const biz = await StorageService.getBusinessByIdOrSlug(payment.businessId);
    if (!biz) {
      return { success: false, error: 'Linked business record not found.' };
    }

    const canonical = resolvePlanId(payment.planId || payment.packageId);
    const months = normalizeDurationMonths(
      payment.subscriptionDuration ?? payment.periodMonths,
      payment.packageId
    );
    const plan = BUSINESS_PLANS[canonical];
    const customPricing = await StorageService.getPlanPricing().catch(() => null);
    const authoritativeAmount = getAuthoritativePlanPrice(canonical, months, customPricing);
    const period = computePlanPeriod(canonical, biz, activationDate, months);
    const receiptNumber =
      payment.receiptNumber || generateReceiptNumber(payment.id, activationDate.toISOString());
    const activatedAtIso = activationDate.toISOString();

    const updatedPayment: PaymentRecord = {
      ...payment,
      planId: canonical,
      planName: plan.name,
      planPrice: authoritativeAmount,
      packageId: canonical,
      packageName: `${plan.name} (${period.validityLabel})`,
      subscriptionDuration: months,
      amount: authoritativeAmount,
      periodMonths: months,
      periodStart: period.periodStart,
      periodEnd: period.periodEnd,
      periodDays: period.periodDays,
      activatedAt: activatedAtIso,
      listingExpiresAt: period.periodEnd,
      validityLabel: period.validityLabel,
      receiptNumber,
      status: 'verified',
      verifiedBy,
      verifiedAt: activatedAtIso,
    };

    await StorageService.updatePaymentRecord(updatedPayment, verifiedBy);

    const updatedBiz = applyVerifiedPlanToBusiness(biz, canonical, {
      durationMonths: months,
      referenceNumber: updatedPayment.referenceNumber,
      amount: authoritativeAmount,
      performedBy: verifiedBy,
      activationDate,
      notes: `Receipt #${receiptNumber}`,
      customPricing,
    });

    const savedBiz = await StorageService.saveBusiness(updatedBiz);
    return { success: true, payment: updatedPayment, business: savedBiz };
  },

  /**
   * Main Admin rejects a pending payment WITHOUT activating or changing any live listing entitlement.
   */
  async rejectPayment(
    paymentId: string,
    reason: string,
    rejectedBy: string
  ): Promise<{ success: boolean; payment?: PaymentRecord; error?: string }> {
    const allPayments = await StorageService.getPayments();
    const payment = allPayments.find((p) => p.id === paymentId);
    if (!payment) {
      return { success: false, error: 'Payment record not found.' };
    }

    const updatedPayment: PaymentRecord = {
      ...payment,
      status: 'rejected',
      rejectedReason: reason.trim() || 'Transaction reference could not be verified.',
      verifiedBy: rejectedBy,
      verifiedAt: new Date().toISOString(),
    };

    await StorageService.updatePaymentRecord(updatedPayment, rejectedBy);

    const biz = await StorageService.getBusinessByIdOrSlug(payment.businessId);
    if (biz) {
      const ent = getEffectiveEntitlement(biz);
      const history = Array.isArray(biz.subscriptionHistory) ? [...biz.subscriptionHistory] : [];
      history.unshift({
        id: `sub-${Date.now().toString(36)}`,
        planId: payment.packageId,
        planName: payment.packageName,
        action: 'payment_rejected',
        referenceNumber: payment.referenceNumber,
        notes: updatedPayment.rejectedReason,
        recordedAt: new Date().toISOString(),
        recordedBy: rejectedBy,
      });

      await StorageService.saveBusiness({
        ...biz,
        paymentStatus: ent.isPubliclyActive ? biz.paymentStatus : 'rejected',
        subscriptionHistory: history.slice(0, 50),
      });
    }

    return { success: true, payment: updatedPayment };
  },

  /**
   * Get businesses with active subscription expiring within `thresholdDays`.
   */
  async getExpiringBusinesses(thresholdDays = 7, now: Date = new Date()): Promise<Business[]> {
    const all = await StorageService.getBusinesses();
    return all.filter((b) => {
      const ent = getEffectiveEntitlement(b, now);
      return (
        (ent.hasActivePremium || ent.hasActiveBasicSubscription) &&
        ent.daysRemaining !== null &&
        ent.daysRemaining >= 0 &&
        ent.daysRemaining <= thresholdDays
      );
    });
  },

  /**
   * Get businesses with expired Priority or Basic subscriptions.
   */
  async getExpiredBusinesses(now: Date = new Date()): Promise<Business[]> {
    const all = await StorageService.getBusinesses();
    return all.filter((b) => {
      const ent = getEffectiveEntitlement(b, now);
      return (
        ent.hasExpiredPremium ||
        ent.hasExpiredBasic ||
        b.paymentStatus === 'expired' ||
        b.subscriptionStatus === 'expired'
      );
    });
  },

  /**
   * Identifies all businesses due for 7-day or 2-day expiry reminders.
   */
  async getDueExpiryReminders(now: Date = new Date()) {
    const all = await StorageService.getBusinesses();
    const due: Array<{ business: Business; type: '7_days' | '2_days'; daysRemaining: number; expiryDate: string }> = [];
    for (const biz of all) {
      const check = getPendingExpiryReminder(biz, now);
      if (check.due) {
        due.push({ business: biz, type: check.type, daysRemaining: check.daysRemaining, expiryDate: check.expiryDate });
      }
    }
    return due;
  },

  /**
   * Export payments to CSV format (includes receipt number & validity).
   */
  exportToCSV(payments: PaymentRecord[]): string {
    const headers = [
      'Receipt No',
      'Payment ID',
      'Business Name',
      'Plan',
      'Duration (Months)',
      'Amount (INR)',
      'Method',
      'Reference No',
      'Payment Date',
      'Activated At',
      'Expires At',
      'Status',
      'Recorded By'
    ];

    const rows = payments.map(p => [
      p.receiptNumber || generateReceiptNumber(p.id, p.paymentDate),
      p.id,
      `"${p.businessName.replace(/"/g, '""')}"`,
      `"${(p.planName || p.packageName).replace(/"/g, '""')}"`,
      p.subscriptionDuration || p.periodMonths || '',
      p.amount,
      p.paymentMethod,
      p.referenceNumber,
      p.paymentDate,
      p.activatedAt || p.periodStart,
      p.listingExpiresAt || p.periodEnd,
      p.status,
      `"${p.recordedBy.replace(/"/g, '""')}"`
    ]);

    return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  }
};
