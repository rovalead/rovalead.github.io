import { describe, it, expect, beforeEach } from 'vitest';
import { resetDb, getDb } from '../db';
import {
  listProvinceManagers,
  listExhibitionStaff,
  createExhibitionManager,
  createExhibitionStaff,
  updateExhibitionStaff,
} from '../api/exhibitionUsers';

describe('Feature 001 Architecture: Superadmin Province Manager vs Exhibition Staff Definition', () => {
  beforeEach(() => {
    resetDb();
  });

  it('Superadmin defines an Exhibition Manager for a province without permission ticks', async () => {
    const manager = await createExhibitionManager({
      name: 'بهرام',
      family: 'افشار',
      phone: '09131112233',
      provinceId: 'isfahan',
    });

    expect(manager.id).toBeDefined();
    expect(manager.name).toBe('بهرام');
    expect(manager.family).toBe('افشار');
    expect(manager.phone).toBe('09131112233');
    expect(manager.provinceId).toBe('isfahan');
    expect(manager.title).toBe('مدیر نمایشگاه استان');
    expect(manager.ownerId).toBeUndefined();
    // Default full permissions for province manager
    expect(manager.exhibitionPermissions?.canCreate).toBe(true);
    expect(manager.exhibitionPermissions?.canView).toBe(true);

    const managers = await listProvinceManagers();
    const found = managers.find((m) => m.id === manager.id);
    expect(found).toBeDefined();
  });

  it('Exhibition Manager defines a staff member with job title and 5 permission checkboxes', async () => {
    const staff = await createExhibitionStaff({
      title: 'مدیر ثبت‌نام و پذیرش',
      name: 'محسن',
      family: 'کریمی',
      phone: '09145556677',
      provinceId: 'azarbaijan-sharghi',
      ownerId: 'user-exh-001',
      permissions: {
        canCreate: true,
        canView: true,
        canEdit: false,
        canDelete: false,
        canDeactivate: false,
      },
    });

    expect(staff.id).toBeDefined();
    expect(staff.title).toBe('مدیر ثبت‌نام و پذیرش');
    expect(staff.name).toBe('محسن');
    expect(staff.family).toBe('کریمی');
    expect(staff.phone).toBe('09145556677');
    expect(staff.ownerId).toBe('user-exh-001');
    expect(staff.provinceId).toBe('azarbaijan-sharghi');
    expect(staff.exhibitionPermissions?.canCreate).toBe(true);
    expect(staff.exhibitionPermissions?.canEdit).toBe(false);
    expect(staff.exhibitionPermissions?.canDelete).toBe(false);

    // List staff for this exhibition/province
    const staffList = await listExhibitionStaff('azarbaijan-sharghi', 'user-exh-001');
    const foundStaff = staffList.find((s) => s.id === staff.id);
    expect(foundStaff).toBeDefined();
    expect(foundStaff?.title).toBe('مدیر ثبت‌نام و پذیرش');
  });

  it('Exhibition Manager can update staff title and permission checkboxes', async () => {
    const updated = await updateExhibitionStaff('user-exh-staff-1', {
      title: 'مدیر ارشد رویدادها',
      permissions: {
        canCreate: true,
        canView: true,
        canEdit: true,
        canDelete: true,
        canDeactivate: true,
      },
    });

    expect(updated.title).toBe('مدیر ارشد رویدادها');
    expect(updated.exhibitionPermissions?.canDelete).toBe(true);
    expect(updated.exhibitionPermissions?.canDeactivate).toBe(true);
  });
});
