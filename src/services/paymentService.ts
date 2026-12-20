import { StorageService } from './storageService';
import { PaymentRecord, Business, ActivePlanId, BUSINESS_PLANS } from '../types';
import {
  applyVerifiedPlanToBusiness,
  computePlanPeriod,
  generateReceiptNumber,
  getAuthoritativePlanPrice,
  getEffectiveEntitlement,
  getPendingExpiryReminder,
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
   * Owner submits a manual payment reference for renewal / upgrade / lifetime conversion.
   * Status is strictly 'pending' — NEVER activates or extends any plan until admin verifies!
   */
  async submitPaymentRequest(params: {
    businessId: string;
    businessName: string;
    planId: ActivePlanId;
    referenceNumber: string;
    paymentMethod: PaymentRecord['paymentMethod'];
    purpose: NonNullable<PaymentRecord['purpose']>;
    notes?: string;
    submittedBy: string;
  }): Promise<PaymentRecord> {
    const plan = BUSINESS_PLANS[params.planId];
    const authoritativeAmount = getAuthoritativePlanPrice(params.planId);
    const todayStr = new Date().toISOString().split('T')[0];

    const pendingRecord = await StorageService.recordPayment({
      businessId: params.businessId,
      businessName: params.businessName,
      amount: authoritativeAmount,
      currency: 'INR',
      packageId: params.planId,
      packageName: plan.name,
      validityLabel: plan.validityLabel,
      paymentMethod: params.paymentMethod,
      referenceNumber: params.referenceNumber.trim(),
      paymentDate: todayStr,
      periodMonths: plan.validityDays ? Math.round(plan.validityDays / 30) : 0,
      periodDays: plan.validityDays,
      periodStart: todayStr,
      periodEnd: plan.validityDays === null ? 'Lifetime' : 'Pending Verification',
      status: 'pending',
      purpose: params.purpose,
      recordedBy: params.submittedBy,
      receiptNotes: params.notes,
    });

    return pendingRecord;
  },

  /**
   * Admin records a payment directly (verified or pending).
   * Enforces authoritative plan price & activates the right subscription state if verified.
   */
  async recordPayment(paymentData: Omit<PaymentRecord, 'id' | 'createdAt'>): Promise<PaymentRecord> {
    const now = new Date();
    const record = await StorageService.recordPayment(paymentData);

    // Ensure receipt number is attached
    if (!record.receiptNumber) {
      record.receiptNumber = generateReceiptNumber(record.id, record.paymentDate || now.toISOString());
    }

    return record;
  },

  /**
   * Admin explicitly verifies a pending payment, activates/renews/converts the business plan,
   * and generates a receipt number.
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

    const planId: ActivePlanId =
      payment.packageId === 'premium_monthly'
        ? 'premium_monthly'
        : payment.packageId === 'premium_yearly' || payment.packageId === 'priority' || payment.packageId === 'premium'
        ? 'premium_yearly'
        : 'standard_lifetime';

    const authoritativeAmount = getAuthoritativePlanPrice(planId);
    const period = computePlanPeriod(planId, biz, activationDate);
    const receiptNumber = payment.receiptNumber || generateReceiptNumber(payment.id, activationDate.toISOString());

    const updatedPayment: PaymentRecord = {
      ...payment,
      amount: authoritativeAmount, // enforce server-catalog price
      periodStart: period.periodStart,
      periodEnd: period.periodEnd,
      periodDays: period.periodDays,
      validityLabel: period.validityLabel,
      receiptNumber,
      status: 'verified',
      verifiedBy,
      verifiedAt: activationDate.toISOString(),
    };

    await StorageService.updatePaymentRecord(updatedPayment, verifiedBy);

    const updatedBiz = applyVerifiedPlanToBusiness(biz, planId, {
      referenceNumber: updatedPayment.referenceNumber,
      amount: authoritativeAmount,
      performedBy: verifiedBy,
      activationDate,
      notes: `Receipt #${receiptNumber}`,
    });

    const savedBiz = await StorageService.saveBusiness(updatedBiz);
    return { success: true, payment: updatedPayment, business: savedBiz };
  },

  /**
   * Admin rejects a pending payment WITHOUT activating or changing any live listing entitlement.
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

    // Log rejection without deleting business data or activating plan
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
        // Only mark paymentStatus rejected if business has NO active entitlement
        paymentStatus: ent.isPubliclyActive ? biz.paymentStatus : 'rejected',
        subscriptionHistory: history.slice(0, 50),
      });
    }

    return { success: true, payment: updatedPayment };
  },

  /**
   * Get businesses with Premium subscription expiring within the given threshold (in days).
   */
  async getExpiringBusinesses(thresholdDays = 7, now: Date = new Date()): Promise<Business[]> {
    const all = await StorageService.getBusinesses();
    return all.filter((b) => {
      const ent = getEffectiveEntitlement(b, now);
      return ent.hasActivePremium && ent.daysRemaining !== null && ent.daysRemaining >= 0 && ent.daysRemaining <= thresholdDays;
    });
  },

  /**
   * Get businesses with expired Premium subscriptions (both downgraded & inactive Premium-only).
   */
  async getExpiredBusinesses(now: Date = new Date()): Promise<Business[]> {
    const all = await StorageService.getBusinesses();
    return all.filter((b) => {
      const ent = getEffectiveEntitlement(b, now);
      return ent.hasExpiredPremium || b.paymentStatus === 'expired';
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
      'Amount (INR)',
      'Method',
      'Reference No',
      'Payment Date',
      'Validity',
      'Period Start',
      'Period End',
      'Status',
      'Recorded By'
    ];

    const rows = payments.map(p => [
      p.receiptNumber || generateReceiptNumber(p.id, p.paymentDate),
      p.id,
      `"${p.businessName.replace(/"/g, '""')}"`,
      `"${p.packageName.replace(/"/g, '""')}"`,
      p.amount,
      p.paymentMethod,
      p.referenceNumber,
      p.paymentDate,
      `"${(p.validityLabel || '').replace(/"/g, '""')}"`,
      p.periodStart,
      p.periodEnd,
      p.status,
      `"${p.recordedBy.replace(/"/g, '""')}"`
    ]);

    return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  }
};
