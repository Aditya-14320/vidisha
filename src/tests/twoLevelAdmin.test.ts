import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { resolveAdminRoleFromAuth, AdminUser } from '../context/AuthContext';
import { StaffService, sanitizeStaffBusinessInput } from '../services/staffService';
import { StorageService } from '../services/storageService';
import { BusinessService } from '../services/businessService';

const mainAdmin: AdminUser = {
  uid: 'owner-uid-1',
  email: 'owner@vidishacity.in',
  name: 'Vidisha Owner',
  role: 'main_admin',
  isActive: true,
};

const staffA: AdminUser = {
  uid: 'staff-uid-a',
  email: 'rahul@vidishacity.in',
  name: 'Rahul Operator',
  role: 'staff',
  isActive: true,
};

const staffB: AdminUser = {
  uid: 'staff-uid-b',
  email: 'amit@vidishacity.in',
  name: 'Amit Operator',
  role: 'staff',
  isActive: true,
};

describe('Two-Level Admin System — Role Resolution', () => {
  it('preserves existing Main Admin with legacy custom claim admin=true', () => {
    const res = resolveAdminRoleFromAuth({ admin: true }, null);
    expect(res.authorized).toBe(true);
    expect(res.role).toBe('main_admin');
  });

  it('preserves existing Main Admin with legacy Firestore role="admin" (no isActive field)', () => {
    const res = resolveAdminRoleFromAuth({}, { role: 'admin', name: 'Legacy Owner' });
    expect(res.authorized).toBe(true);
    expect(res.role).toBe('main_admin');
    expect(res.name).toBe('Legacy Owner');
  });

  it('recognizes explicit main_admin and superadmin roles', () => {
    expect(resolveAdminRoleFromAuth({ role: 'main_admin' }, null).role).toBe('main_admin');
    expect(resolveAdminRoleFromAuth({}, { role: 'superadmin', isActive: true }).role).toBe('superadmin');
  });

  it('authorizes active Staff Admin as role="staff" (never Main Admin)', () => {
    const res = resolveAdminRoleFromAuth(
      { admin: false, staff: true, role: 'staff' },
      { role: 'staff', isActive: true, name: 'Rahul' }
    );
    expect(res.authorized).toBe(true);
    expect(res.role).toBe('staff');
  });

  it('immediately denies deactivated Staff Admin even if cached token claims say staff=true', () => {
    const res = resolveAdminRoleFromAuth(
      { admin: false, staff: true, role: 'staff' },
      { role: 'staff', isActive: false, name: 'Rahul' }
    );
    expect(res.authorized).toBe(false);
    expect(res.role).toBeNull();
  });

  it('denies staff claim from escalating to Main Admin even if admin claim is malformed', () => {
    const res = resolveAdminRoleFromAuth({ admin: true, role: 'staff', staff: true }, { role: 'staff', isActive: true });
    expect(res.authorized).toBe(true);
    expect(res.role).toBe('staff');
  });

  it('denies regular users with no admin claim or doc', () => {
    const res = resolveAdminRoleFromAuth({}, null);
    expect(res.authorized).toBe(false);
    expect(res.role).toBeNull();
  });
});

describe('Two-Level Admin System — Staff Account Management', () => {
  beforeEach(() => {
    StorageService.wipeLocalDatabase(true);
    localStorage.removeItem('vidisha_admin_users_v1');
  });

  it('allows Main Admin to create, deactivate, reactivate, and remove Staff Admin', async () => {
    const created = await StaffService.createStaffAdmin(mainAdmin, {
      name: 'Rahul Operator',
      email: 'rahul@vidishacity.in',
      password: 'StrongPassword123',
    });
    expect(created.role).toBe('staff');
    expect(created.isActive).toBe(true);
    expect(created.createdByUid).toBe(mainAdmin.uid);

    await StaffService.setStaffStatus(mainAdmin, created.uid, false);
    let list = await StaffService.listAdminUsers(mainAdmin);
    expect(list.find((u) => u.uid === created.uid)?.isActive).toBe(false);

    await StaffService.setStaffStatus(mainAdmin, created.uid, true);
    list = await StaffService.listAdminUsers(mainAdmin);
    expect(list.find((u) => u.uid === created.uid)?.isActive).toBe(true);

    // Add a business by this staff member before removing them
    const biz = await StaffService.submitBusinessForStaff(
      { ...staffA, uid: created.uid },
      {
        name: 'Staff Added Bakery',
        categoryId: 'cat-bakeries',
        phone: '9876543210',
        address: 'Main Market, Vidisha',
        locality: 'Bada Bazar',
      }
    );

    await StaffService.removeStaffAdmin(mainAdmin, created.uid);
    list = await StaffService.listAdminUsers(mainAdmin);
    expect(list.find((u) => u.uid === created.uid)).toBeUndefined();

    // Submitted business must remain intact after removing staff account
    const stored = await StorageService.getBusinessByIdOrSlug(biz.id);
    expect(stored).not.toBeNull();
    expect(stored?.name).toBe('Staff Added Bakery');
  });

  it('blocks Staff Admin from managing staff accounts or approving listings', async () => {
    await expect(
      StaffService.createStaffAdmin(staffA, {
        name: 'Rogue Staff',
        email: 'rogue@vidishacity.in',
        password: 'StrongPassword123',
      })
    ).rejects.toThrow(/Main Admin/i);

    await expect(StaffService.listAdminUsers(staffA)).rejects.toThrow(/Main Admin/i);
    await expect(StaffService.setStaffStatus(staffA, staffB.uid, false)).rejects.toThrow(/Main Admin/i);
    await expect(StaffService.removeStaffAdmin(staffA, staffB.uid)).rejects.toThrow(/Main Admin/i);
    await expect(
      StaffService.reviewSubmission(staffA, { businessId: 'biz-1', action: 'approve' })
    ).rejects.toThrow(/Main Admin/i);
  });
});

describe('Two-Level Admin System — Owner Approval & Activity Tracking', () => {
  beforeEach(() => {
    StorageService.wipeLocalDatabase(true);
  });

  it('forces staff-submitted businesses to pending, unpublished, unpaid with tracking fields', async () => {
    // Attempt to spoof protected fields in input
    const sanitized = sanitizeStaffBusinessInput({
      name: 'Sneaky Shop',
      approvalStatus: 'approved',
      isPublished: true,
      paymentStatus: 'paid',
      hasStandardLifetime: true,
      createdByUid: 'owner-uid-1',
    } as any);
    expect((sanitized as any).approvalStatus).toBeUndefined();
    expect((sanitized as any).isPublished).toBeUndefined();
    expect((sanitized as any).paymentStatus).toBeUndefined();
    expect((sanitized as any).createdByUid).toBeUndefined();

    const created = await StaffService.submitBusinessForStaff(staffA, {
      name: 'Sneaky Shop',
      categoryId: 'cat-restaurants',
      categoryName: 'Restaurants and Cafes',
      categorySlug: 'restaurants-and-cafes',
      phone: '9876500000',
      address: 'Station Road, Vidisha',
      locality: 'Station Road',
      approvalStatus: 'approved',
      isPublished: true,
      paymentStatus: 'paid',
      hasStandardLifetime: true,
      isSponsored: true,
      isTop10: true,
    } as any);

    expect(created.approvalStatus).toBe('pending');
    expect(created.isPublished).toBe(false);
    expect(created.paymentStatus).toBe('unpaid');
    expect(created.hasStandardLifetime).toBe(false);
    expect(created.isSponsored).toBe(false);
    expect(created.isTop10).toBe(false);
    expect(created.createdByUid).toBe(staffA.uid);
    expect(created.createdByName).toBe(staffA.name);
    expect(created.createdByRole).toBe('staff');
    expect(created.createdAt).toBeTruthy();
    expect(created.updatedAt).toBeTruthy();

    // Must NOT appear publicly while pending
    const publicList = await BusinessService.getPublicBusinesses();
    expect(publicList.find((b) => b.id === created.id)).toBeUndefined();
  });

  it('restricts Staff Admin to viewing and editing only their own listings', async () => {
    const bizA = await StaffService.submitBusinessForStaff(staffA, {
      name: 'Staff A Shop',
      categoryId: 'cat-grocery',
      phone: '9000000001',
      address: 'Durga Nagar, Vidisha',
      locality: 'Durga Nagar',
    });

    await StaffService.submitBusinessForStaff(staffB, {
      name: 'Staff B Shop',
      categoryId: 'cat-grocery',
      phone: '9000000002',
      address: 'Civil Lines, Vidisha',
      locality: 'Civil Lines',
    });

    const listA = await StaffService.getMyListings(staffA);
    expect(listA).toHaveLength(1);
    expect(listA[0].id).toBe(bizA.id);

    // Staff A CAN edit own listing, but cannot change approvalStatus
    const edited = await StaffService.submitBusinessForStaff(
      staffA,
      {
        name: 'Staff A Shop Updated',
        categoryId: 'cat-grocery',
        phone: '9000000099',
        address: 'Durga Nagar Main Rd, Vidisha',
        locality: 'Durga Nagar',
        approvalStatus: 'approved',
        isPublished: true,
      } as any,
      bizA.id
    );
    expect(edited.name).toBe('Staff A Shop Updated');
    expect(edited.approvalStatus).toBe('pending');
    expect(edited.isPublished).toBe(false);

    // Staff B CANNOT edit Staff A's listing
    await expect(
      StaffService.submitBusinessForStaff(
        staffB,
        {
          name: 'Hacked Shop Name',
          categoryId: 'cat-grocery',
          phone: '9111111111',
          address: 'Fake Address',
        },
        bizA.id
      )
    ).rejects.toThrow(/only edit listings they created/i);
  });

  it('supports Main Admin approval (publishing publicly) and rejection with reason', async () => {
    const biz1 = await StaffService.submitBusinessForStaff(staffA, {
      name: 'Approve Me Cafe',
      categoryId: 'cat-restaurants',
      categoryName: 'Restaurants and Cafes',
      categorySlug: 'restaurants-and-cafes',
      phone: '9800000001',
      address: 'Madhavganj, Vidisha',
      locality: 'Madhavganj',
    });

    const biz2 = await StaffService.submitBusinessForStaff(staffA, {
      name: 'Reject Me Store',
      categoryId: 'cat-clothing',
      categoryName: 'Clothing and Fashion',
      categorySlug: 'clothing-and-fashion',
      phone: '9800000002',
      address: 'Bada Bazar, Vidisha',
      locality: 'Bada Bazar',
    });

    const approved = await StaffService.reviewSubmission(mainAdmin, {
      businessId: biz1.id,
      action: 'approve',
      activateStandardLifetime: true,
    });
    expect(approved.approvalStatus).toBe('approved');
    expect(approved.isPublished).toBe(true);
    expect(approved.approvedByUid).toBe(mainAdmin.uid);
    expect(approved.approvedAt).toBeTruthy();

    const rejected = await StaffService.reviewSubmission(mainAdmin, {
      businessId: biz2.id,
      action: 'reject',
      reason: 'Wrong phone number provided',
    });
    expect(rejected.approvalStatus).toBe('rejected');
    expect(rejected.isPublished).toBe(false);
    expect(rejected.rejectionReason).toBe('Wrong phone number provided');

    const publicList = await BusinessService.getPublicBusinesses();
    expect(publicList.find((b) => b.id === biz1.id)).toBeDefined();
    expect(publicList.find((b) => b.id === biz2.id)).toBeUndefined();
  });
});

describe('Security Rules Static Contract Verification', () => {
  it('firestore.rules enforces Main Admin vs Staff Admin boundaries and hides pending businesses publicly', () => {
    const rules = fs.readFileSync(path.resolve(__dirname, '../../firestore.rules'), 'utf8');
    expect(rules).toContain('function isMainAdmin()');
    expect(rules).toContain('function isStaffAdmin()');
    expect(rules).toContain("resource.data.approvalStatus == 'approved'");
    expect(rules).toContain("request.resource.data.approvalStatus == 'pending'");
    expect(rules).toContain('request.resource.data.isPublished == false');
    expect(rules).toContain('allow delete: if isMainAdmin();');
    expect(rules).toContain('match /payments/{paymentId}');
    expect(rules).toContain('allow read, write: if isMainAdmin();');
    expect(rules).toContain('match /adminUsers/{userId}');
    expect(rules).toContain('allow read: if isMainAdmin() || (isAuthenticated() && request.auth.uid == userId);');
    // Missing custom claims on Spark-plan accounts must use .get() so !isMainAdmin() never throws a CEL error
    expect(rules).not.toContain('request.auth.token.role');
    expect(rules).not.toContain('request.auth.token.admin');
    expect(rules).not.toContain('request.auth.token.staff');
  });

  it('storage.rules restricts Staff Admin uploads to own paths and blocks deletes', () => {
    const rules = fs.readFileSync(path.resolve(__dirname, '../../storage.rules'), 'utf8');
    expect(rules).toContain('function isMainAdmin()');
    expect(rules).toContain('function isStaffAdmin()');
    expect(rules).toContain('match /businesses/staff/{staffUid}/{businessId}/{fileName}');
    expect(rules).toContain('request.auth.uid == staffUid');
    expect(rules).toContain('allow delete: if isMainAdmin();');
    expect(rules).toContain('match /offers/{offerId}/{fileName}');
    expect(rules).not.toContain('request.auth.token.role');
    expect(rules).not.toContain('request.auth.token.admin');
    expect(rules).not.toContain('request.auth.token.staff');
  });
});
