import { initializeApp, getApps } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, updateProfile, signOut } from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
} from 'firebase/firestore';
import { db, functions, firebaseConfig, isFirebaseConfigured } from '../lib/firebase';
import { AdminUserRecord, Business, BUSINESS_PLANS, SubscriptionDurationMonths } from '../types';
import { StorageService } from './storageService';
import { toSlug } from '../utils/seoHelpers';
import { AdminUser, isMainAdminRole } from '../context/AuthContext';
import {
  getAuthoritativePlanPrice,
  normalizeDurationMonths,
  resolvePlanId,
} from '../utils/subscriptionHelpers';

const LOCAL_STAFF_KEY = 'vidisha_admin_users_v1';

const isTestMode = () => import.meta.env.MODE === 'test';
// Cloud Functions require the Firebase Blaze plan.
// Set VITE_USE_ADMIN_FUNCTIONS=true in .env after upgrading to Blaze & deploying functions.
const useCloudFunctions = () =>
  !isTestMode() &&
  isFirebaseConfigured &&
  Boolean(functions) &&
  import.meta.env.VITE_USE_ADMIN_FUNCTIONS === 'true';

/**
 * Isolated secondary Firebase Auth instance so Main Admin can create a new Staff Admin
 * login without signing out of their own primary session (works on free Spark plan).
 * Actual staff privileges are strictly controlled by `adminUsers/{uid}`, which only
 * Main Admin can write under Firestore Security Rules.
 */
function getStaffProvisionerAuth() {
  const existing = getApps().find((a) => a.name === 'vidisha-staff-provisioner');
  const app = existing || initializeApp(firebaseConfig, 'vidisha-staff-provisioner');
  return getAuth(app);
}

const STAFF_EDITABLE_FIELDS = [
  'name',
  'slug',
  'categoryId',
  'categoryName',
  'categorySlug',
  'subcategory',
  'description',
  'phone',
  'whatsapp',
  'email',
  'address',
  'locality',
  'coordinates',
  'mapUrl',
  'logoUrl',
  'coverImageUrl',
  'gallery',
  'openingHours',
  'weeklyOff',
  'services',
  'priceRange',
  'catalog',
  'websiteUrl',
  'socialLinks',
] as const;

function stripUndefinedShallow(obj: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export function sanitizeStaffBusinessInput(input: Partial<Business>): Partial<Business> {
  const clean: Record<string, any> = {};
  for (const field of STAFF_EDITABLE_FIELDS) {
    if (input[field] !== undefined) {
      clean[field] = input[field];
    }
  }
  if (typeof clean.name === 'string') clean.name = clean.name.trim();
  if (typeof clean.slug === 'string') clean.slug = clean.slug.trim();
  if (!clean.slug && clean.name) clean.slug = toSlug(clean.name);
  if (typeof clean.mapUrl === 'string' && clean.mapUrl.trim() && !/^https?:\/\//i.test(clean.mapUrl.trim())) {
    clean.mapUrl = `https://${clean.mapUrl.trim()}`;
  }
  if (Array.isArray(clean.gallery)) {
    clean.gallery = clean.gallery.map((u: string) => String(u || '').trim()).filter(Boolean).slice(0, 6);
  }
  if (Array.isArray(clean.services)) {
    clean.services = clean.services.map((s: string) => String(s || '').trim()).filter(Boolean).slice(0, 50);
  }
  if (!clean.coverImageUrl && Array.isArray(clean.gallery) && clean.gallery.length > 0) {
    clean.coverImageUrl = clean.gallery[0];
  }
  return clean;
}

function assertMainAdmin(actor: AdminUser | null | undefined): asserts actor is AdminUser {
  if (!actor || !isMainAdminRole(actor.role)) {
    throw new Error('Permission denied: Only Main Admin can perform this action.');
  }
}

export function getLocalAdminUsers(): AdminUserRecord[] {
  return StorageService.getLocal<AdminUserRecord[]>(LOCAL_STAFF_KEY, []);
}

function setLocalAdminUsers(users: AdminUserRecord[]) {
  StorageService.setLocal(LOCAL_STAFF_KEY, users);
}

export const StaffService = {
  /**
   * Main Admin: List all admin & staff accounts.
   */
  async listAdminUsers(actor: AdminUser | null): Promise<AdminUserRecord[]> {
    assertMainAdmin(actor);

    if (useCloudFunctions() && functions) {
      const fn = httpsCallable<unknown, { users: AdminUserRecord[] }>(functions, 'listStaffAdmins');
      const res = await fn({});
      return res.data.users || [];
    }

    if (!isTestMode() && isFirebaseConfigured && db) {
      const snap = await getDocs(collection(db, 'adminUsers'));
      const users = snap.docs.map((d) => ({ uid: d.id, ...d.data() } as AdminUserRecord));
      return users.sort((a, b) => {
        const aMain = isMainAdminRole(a.role) ? 0 : 1;
        const bMain = isMainAdminRole(b.role) ? 0 : 1;
        if (aMain !== bMain) return aMain - bMain;
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      });
    }

    return getLocalAdminUsers();
  },

  /**
   * Main Admin: Create a new Staff Admin account.
   * - When Cloud Functions are enabled (Blaze plan), uses `createStaffAdmin` (sets custom claims).
   * - On Spark plan, creates the Auth user via an isolated secondary Firebase app instance
   *   (keeping Main Admin signed in) and writes `adminUsers/{uid}` on the primary db
   *   (strictly enforced by `firestore.rules` `isMainAdmin()`).
   */
  async createStaffAdmin(
    actor: AdminUser | null,
    params: { name: string; email: string; password: string }
  ): Promise<AdminUserRecord> {
    assertMainAdmin(actor);

    const name = params.name.trim();
    const email = params.email.trim().toLowerCase();
    const password = params.password;

    if (name.length < 2) throw new Error('Staff name must be at least 2 characters.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
    if (password.length < 8) throw new Error('Password must be at least 8 characters.');

    if (useCloudFunctions() && functions) {
      const fn = httpsCallable<typeof params, { user: AdminUserRecord }>(functions, 'createStaffAdmin');
      const res = await fn({ name, email, password });
      return res.data.user;
    }

    if (!isTestMode() && isFirebaseConfigured && db) {
      const secondaryAuth = getStaffProvisionerAuth();
      let newUid = '';
      let createdCredUser: any = null;
      try {
        const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
        createdCredUser = cred.user;
        newUid = cred.user.uid;
        await updateProfile(cred.user, { displayName: name }).catch(() => {});

        const now = new Date().toISOString();
        const staffDoc: AdminUserRecord = {
          uid: newUid,
          name,
          email,
          role: 'staff',
          isActive: true,
          createdAt: now,
          updatedAt: now,
          createdByUid: actor.uid,
          createdByName: actor.name || actor.email,
        };

        await setDoc(doc(db, 'adminUsers', newUid), staffDoc);

        await StorageService.recordAuditLog({
          action: 'STAFF_CREATED',
          performedBy: actor.name || actor.email,
          performedByUid: actor.uid,
          performedByRole: actor.role,
          targetType: 'staff',
          targetId: newUid,
          targetName: `${name} (${email})`,
          details: { email, role: 'staff', mode: 'firestore_rules' },
        });

        return staffDoc;
      } catch (err: any) {
        // Roll back newly created Auth user if writing adminUsers/{uid} failed
        if (createdCredUser) {
          await createdCredUser.delete().catch(() => {});
        }
        if (err?.code === 'auth/email-already-in-use') {
          throw new Error('An account with this email already exists in Firebase Authentication.');
        }
        throw new Error(err?.message || 'Failed to create Staff Admin account.');
      } finally {
        await signOut(secondaryAuth).catch(() => {});
      }
    }

    // Local test mode only
    const now = new Date().toISOString();
    const newStaff: AdminUserRecord = {
      uid: `staff-${Date.now().toString(36)}`,
      name,
      email,
      role: 'staff',
      isActive: true,
      createdAt: now,
      updatedAt: now,
      createdByUid: actor.uid,
      createdByName: actor.name || actor.email,
    };
    const users = getLocalAdminUsers();
    if (users.some((u) => u.email.toLowerCase() === email)) {
      throw new Error('An account with this email already exists.');
    }
    users.push(newStaff);
    setLocalAdminUsers(users);
    return newStaff;
  },

  /**
   * Main Admin: Activate or deactivate a Staff Admin account.
   */
  async setStaffStatus(
    actor: AdminUser | null,
    targetUid: string,
    isActive: boolean
  ): Promise<void> {
    assertMainAdmin(actor);
    if (targetUid === actor.uid) {
      throw new Error('You cannot deactivate your own Main Admin account.');
    }

    if (useCloudFunctions() && functions) {
      const fn = httpsCallable<{ uid: string; isActive: boolean }, unknown>(
        functions,
        'setStaffAdminStatus'
      );
      await fn({ uid: targetUid, isActive });
      return;
    }

    if (!isTestMode() && isFirebaseConfigured && db) {
      const ref = doc(db, 'adminUsers', targetUid);
      const snap = await getDoc(ref);
      if (!snap.exists()) throw new Error('Staff account not found.');
      if (isMainAdminRole(snap.data().role)) {
        throw new Error('Cannot modify a Main Admin account via staff controls.');
      }
      await updateDoc(ref, {
        isActive,
        updatedAt: new Date().toISOString(),
        updatedByUid: actor.uid,
        updatedByName: actor.name || actor.email,
      });
      await StorageService.recordAuditLog({
        action: isActive ? 'STAFF_ACTIVATED' : 'STAFF_DEACTIVATED',
        performedBy: actor.name || actor.email,
        performedByUid: actor.uid,
        performedByRole: actor.role,
        targetType: 'staff',
        targetId: targetUid,
        targetName: snap.data().name || snap.data().email,
        details: { isActive },
      });
      return;
    }

    const users = getLocalAdminUsers();
    const target = users.find((u) => u.uid === targetUid);
    if (!target) throw new Error('Staff account not found.');
    if (isMainAdminRole(target.role)) throw new Error('Cannot modify a Main Admin account.');
    target.isActive = isActive;
    target.updatedAt = new Date().toISOString();
    setLocalAdminUsers(users);
  },

  /**
   * Main Admin: Permanently remove a Staff Admin account (preserves their submitted businesses).
   */
  async removeStaffAdmin(actor: AdminUser | null, targetUid: string): Promise<void> {
    assertMainAdmin(actor);
    if (targetUid === actor.uid) {
      throw new Error('You cannot remove your own Main Admin account.');
    }

    if (useCloudFunctions() && functions) {
      const fn = httpsCallable<{ uid: string }, unknown>(functions, 'removeStaffAdmin');
      await fn({ uid: targetUid });
      return;
    }

    if (!isTestMode() && isFirebaseConfigured && db) {
      const ref = doc(db, 'adminUsers', targetUid);
      const snap = await getDoc(ref);
      if (!snap.exists()) throw new Error('Staff account not found.');
      if (isMainAdminRole(snap.data().role)) {
        throw new Error('Cannot remove a Main Admin account.');
      }
      await deleteDoc(ref);
      await StorageService.recordAuditLog({
        action: 'STAFF_REMOVED',
        performedBy: actor.name || actor.email,
        performedByUid: actor.uid,
        performedByRole: actor.role,
        targetType: 'staff',
        targetId: targetUid,
        targetName: snap.data().name || snap.data().email,
        details: { email: snap.data().email, note: 'Firestore access revoked immediately.' },
      });
      return;
    }

    const users = getLocalAdminUsers();
    const target = users.find((u) => u.uid === targetUid);
    if (!target) throw new Error('Staff account not found.');
    if (isMainAdminRole(target.role)) throw new Error('Cannot remove a Main Admin account.');
    setLocalAdminUsers(users.filter((u) => u.uid !== targetUid));
  },

  /**
   * Main Admin: Sync Firebase Auth custom claims from authoritative Firestore role doc.
   */
  async syncAdminClaims(actor: AdminUser | null, targetUid?: string): Promise<{ uid: string; role: string }> {
    assertMainAdmin(actor);
    if (useCloudFunctions() && functions) {
      const fn = httpsCallable<{ uid?: string }, { uid: string; role: string }>(
        functions,
        'syncAdminClaims'
      );
      const res = await fn({ uid: targetUid || actor.uid });
      return res.data;
    }
    if (!isTestMode() && isFirebaseConfigured) {
      throw new Error(
        'Custom claim sync requires Cloud Functions (Firebase Blaze plan). Your account is already securely enforced by live Firestore Security Rules.'
      );
    }
    return { uid: targetUid || actor.uid, role: actor.role };
  },

  /**
   * Staff Admin: Fetch ONLY businesses created by this staff member.
   */
  async getMyListings(staffUser: AdminUser | null): Promise<Business[]> {
    if (!staffUser) throw new Error('Authentication required.');
    const list = await StorageService.getBusinesses({ createdByUid: staffUser.uid });
    return list.sort(
      (a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
    );
  },

  /**
   * Staff Admin: Create a new business listing (strictly forced to pending, unpublished, unpaid)
   * or edit ONLY an existing business created by this staff member (cannot change approval/publish/payment).
   */
  async submitBusinessForStaff(
    actor: AdminUser | null,
    input: Partial<Business>,
    existingBusinessId?: string
  ): Promise<Business> {
    if (!actor || (actor.role !== 'staff' && !isMainAdminRole(actor.role))) {
      throw new Error('Authentication required.');
    }

    const cleanProfile = sanitizeStaffBusinessInput(input);
    if (!cleanProfile.name || !cleanProfile.categoryId || !cleanProfile.phone || !cleanProfile.address) {
      throw new Error('Business name, category, phone, and address are required.');
    }

    // Use server-side Cloud Function when deployed (Blaze plan)
    if (useCloudFunctions() && functions) {
      const fn = httpsCallable<
        { business: Partial<Business>; businessId?: string },
        { business: Business }
      >(functions, 'submitBusinessByStaff');
      const res = await fn({
        business: {
          ...cleanProfile,
          ...(!existingBusinessId
            ? {
                planId: resolvePlanId(input.planId || input.packageId),
                packageId: resolvePlanId(input.planId || input.packageId),
                subscriptionDuration: normalizeDurationMonths(
                  input.subscriptionDuration,
                  input.packageId
                ),
              }
            : {}),
        },
        businessId: existingBusinessId,
      });
      return res.data.business;
    }

    const now = new Date().toISOString();

    if (existingBusinessId) {
      // Editing existing listing — verify ownership first
      let existing: Business | null = null;
      if (!isTestMode() && isFirebaseConfigured && db) {
        const snap = await getDoc(doc(db, 'businesses', existingBusinessId));
        if (snap.exists()) existing = { id: snap.id, ...snap.data() } as Business;
      } else {
        existing = await StorageService.getBusinessByIdOrSlug(existingBusinessId);
      }

      if (!existing) {
        throw new Error('Business listing not found.');
      }
      if (actor.role === 'staff' && existing.createdByUid !== actor.uid) {
        throw new Error('Permission denied: Staff Admin can only edit listings they created.');
      }

      const updateFields = stripUndefinedShallow({
        ...cleanProfile,
        updatedAt: now,
      });

      if (!isTestMode() && isFirebaseConfigured && db) {
        await updateDoc(doc(db, 'businesses', existingBusinessId), updateFields);
      }

      const merged: Business = { ...existing, ...updateFields } as Business;
      const localList = StorageService.getLocal<Business[]>('vidisha_businesses_v1', []);
      const idx = localList.findIndex((b) => b.id === existingBusinessId);
      if (idx >= 0) {
        localList[idx] = merged;
        StorageService.setLocal('vidisha_businesses_v1', localList);
      }

      await StorageService.recordAuditLog({
        action: 'STAFF_BUSINESS_UPDATED',
        performedBy: actor.name || actor.email,
        performedByUid: actor.uid,
        performedByRole: actor.role,
        targetType: 'business',
        targetId: existingBusinessId,
        targetName: merged.name,
        details: { approvalStatus: merged.approvalStatus },
      });

      return merged;
    }

    // Creating a new Staff submission — strictly forced to pending, unpublished, unpaid
    // Staff may select requested plan (basic | priority) and duration (3 | 6 | 12 months),
    // but price is ALWAYS computed authoritatively and subscription is NEVER auto-activated.
    const requestedPlanId = resolvePlanId(input.planId || input.packageId);
    const requestedDuration: SubscriptionDurationMonths = normalizeDurationMonths(
      input.subscriptionDuration,
      input.packageId
    );
    const customPricing = await StorageService.getPlanPricing().catch(() => null);
    const authoritativePrice = getAuthoritativePlanPrice(requestedPlanId, requestedDuration, customPricing);

    const newId =
      input.id && input.id.startsWith('biz-')
        ? input.id
        : `biz-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const newBusiness: Business = stripUndefinedShallow({
      ...cleanProfile,
      id: newId,
      slug: cleanProfile.slug || toSlug(cleanProfile.name || newId),
      categoryName: cleanProfile.categoryName || '',
      categorySlug: cleanProfile.categorySlug || '',
      description: cleanProfile.description || '',
      phone: cleanProfile.phone || '',
      whatsapp: cleanProfile.whatsapp || cleanProfile.phone || '',
      address: cleanProfile.address || '',
      locality: cleanProfile.locality || 'Station Road',
      gallery: cleanProfile.gallery || [],
      services: cleanProfile.services || [],
      catalog: cleanProfile.catalog || [],
      priceRange: cleanProfile.priceRange || '₹₹',
      openingHours: cleanProfile.openingHours || '09:00 AM - 08:30 PM',
      weeklyOff: cleanProfile.weeklyOff || 'None',
      // Non-negotiable Owner Approval & Payment Verification controls
      approvalStatus: 'pending',
      paymentStatus: 'unpaid',
      subscriptionStatus: 'pending',
      isPublished: false,
      packageId: requestedPlanId,
      planId: requestedPlanId,
      planName: BUSINESS_PLANS[requestedPlanId].name,
      planPrice: authoritativePrice,
      subscriptionDuration: requestedDuration,
      hasStandardLifetime: false,
      premiumStatus: 'none',
      premiumPlan: null,
      isTop10: false,
      isSponsored: false,
      viewCount: 0,
      clickCount: 0,
      // Automatic Activity Tracking
      createdByUid: actor.uid,
      createdByName: actor.name || actor.email || 'Staff Admin',
      createdByRole: actor.role === 'staff' ? 'staff' : 'main_admin',
      createdAt: now,
      updatedAt: now,
    }) as Business;

    if (!isTestMode() && isFirebaseConfigured && db) {
      await setDoc(doc(db, 'businesses', newId), newBusiness);
    }

    const localList = StorageService.getLocal<Business[]>('vidisha_businesses_v1', []);
    localList.unshift(newBusiness);
    StorageService.setLocal('vidisha_businesses_v1', localList);

    await StorageService.recordAuditLog({
      action: 'STAFF_BUSINESS_CREATED',
      performedBy: actor.name || actor.email,
      performedByUid: actor.uid,
      performedByRole: actor.role,
      targetType: 'business',
      targetId: newId,
      targetName: newBusiness.name,
      details: { locality: newBusiness.locality, approvalStatus: 'pending' },
    });

    return newBusiness;
  },

  /**
   * Main Admin: Approve or Reject a staff-submitted business listing.
   */
  async reviewSubmission(
    actor: AdminUser | null,
    params: {
      businessId: string;
      action: 'approve' | 'reject';
      reason?: string;
      activateStandardLifetime?: boolean;
    }
  ): Promise<Business> {
    assertMainAdmin(actor);

    if (useCloudFunctions() && functions) {
      const fn = httpsCallable<typeof params, { business: Business }>(
        functions,
        'reviewStaffBusiness'
      );
      const res = await fn(params);
      return res.data.business;
    }

    const now = new Date().toISOString();
    const existing = await StorageService.getBusinessByIdOrSlug(params.businessId);
    if (!existing) throw new Error('Business listing not found.');

    let updated: Business;
    if (params.action === 'approve') {
      updated = {
        ...existing,
        approvalStatus: 'approved',
        isPublished: true,
        approvedByUid: actor.uid,
        approvedByName: actor.name || actor.email,
        approvedAt: now,
        rejectionReason: undefined,
        rejectedByUid: undefined,
        rejectedByName: undefined,
        rejectedAt: undefined,
        updatedAt: now,
        ...(params.activateStandardLifetime
          ? {
              paymentStatus: 'paid' as const,
              packageId: 'standard_lifetime' as const,
              hasStandardLifetime: true,
              standardActivatedAt: existing.standardActivatedAt || now,
              listingStartAt: existing.listingStartAt || now,
            }
          : {}),
      };

      if (!isTestMode() && isFirebaseConfigured && db) {
        await updateDoc(doc(db, 'businesses', params.businessId), {
          approvalStatus: 'approved',
          isPublished: true,
          approvedByUid: actor.uid,
          approvedByName: actor.name || actor.email,
          approvedAt: now,
          rejectionReason: deleteField(),
          rejectedByUid: deleteField(),
          rejectedByName: deleteField(),
          rejectedAt: deleteField(),
          updatedAt: now,
          ...(params.activateStandardLifetime
            ? {
                paymentStatus: 'paid',
                packageId: 'standard_lifetime',
                hasStandardLifetime: true,
                standardActivatedAt: existing.standardActivatedAt || now,
                listingStartAt: existing.listingStartAt || now,
              }
            : {}),
        });
      }
    } else {
      const reason = params.reason?.trim() || 'Rejected by Main Admin during review.';
      updated = {
        ...existing,
        approvalStatus: 'rejected',
        isPublished: false,
        rejectedByUid: actor.uid,
        rejectedByName: actor.name || actor.email,
        rejectedAt: now,
        rejectionReason: reason,
        updatedAt: now,
      };

      if (!isTestMode() && isFirebaseConfigured && db) {
        await updateDoc(doc(db, 'businesses', params.businessId), {
          approvalStatus: 'rejected',
          isPublished: false,
          rejectedByUid: actor.uid,
          rejectedByName: actor.name || actor.email,
          rejectedAt: now,
          rejectionReason: reason,
          updatedAt: now,
        });
      }
    }

    const localList = StorageService.getLocal<Business[]>('vidisha_businesses_v1', []);
    const idx = localList.findIndex((b) => b.id === params.businessId);
    if (idx >= 0) {
      localList[idx] = updated;
      StorageService.setLocal('vidisha_businesses_v1', localList);
    }

    await StorageService.recordAuditLog({
      action: params.action === 'approve' ? 'BUSINESS_APPROVED' : 'BUSINESS_REJECTED',
      performedBy: actor.name || actor.email,
      performedByUid: actor.uid,
      performedByRole: actor.role,
      targetType: 'business',
      targetId: params.businessId,
      targetName: existing.name,
      details: {
        previousStatus: existing.approvalStatus,
        newStatus: updated.approvalStatus,
        createdByName: existing.createdByName || null,
        activateStandardLifetime: Boolean(params.activateStandardLifetime),
        reason: params.action === 'reject' ? updated.rejectionReason : undefined,
      },
    });

    return updated;
  },
};
