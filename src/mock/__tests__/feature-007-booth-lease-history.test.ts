import { describe, it, expect, beforeEach } from 'vitest';
import { getBoothLeaseHistory, addBoothLeaseRecord, listBooths, listHalls, createBooth } from '../api/hallsBooths';
import { resetDb } from '../db';

describe('Feature 007: Booth Lease History & Management', () => {
  beforeEach(() => {
    resetDb();
  });

  it('FR-015: Retrieves multi-period lease history for a booth including company, manager name, phone, and date range', async () => {
    const booths = await listBooths();
    expect(booths.length).toBeGreaterThan(0);

    const booth1 = booths[0];
    const history = await getBoothLeaseHistory(booth1.id);

    expect(history.length).toBeGreaterThanOrEqual(1);

    // Check that each record contains the required historical fields
    const currentLease = history[0];
    expect(currentLease.companyName).toBeTruthy();
    expect(currentLease.ceoName).toBeTruthy();
    expect(currentLease.managerPhone).toMatch(/^09\d{9}$/);
    expect(currentLease.startDate).toBeTruthy();
    expect(currentLease.endDate).toBeTruthy();
    expect(new Date(currentLease.endDate).getTime()).toBeGreaterThan(new Date(currentLease.startDate).getTime());
  });

  it('FR-015: Adds a new lease record, sets status to active, and updates booth owner details', async () => {
    const booths = await listBooths();
    const targetBooth = booths[0];

    const newLease = await addBoothLeaseRecord(targetBooth.id, {
      companyName: 'شرکت فناوری نوین هوش پارس',
      ceoName: 'دکتر علیرضا سلیمانی',
      managerPhone: '09129998877',
      brandName: 'هوش پارس',
      startDate: new Date('2026-12-01T08:00:00Z').toISOString(),
      endDate: new Date('2026-12-08T18:00:00Z').toISOString(),
      contractNumber: 'CTR-TEST-999',
      eventName: 'نمایشگاه بین‌المللی تبریز',
      editionNumber: 29,
      area: targetBooth.area,
      status: 'active',
    });

    expect(newLease.id).toBeTruthy();
    expect(newLease.companyName).toBe('شرکت فناوری نوین هوش پارس');
    expect(newLease.ceoName).toBe('دکتر علیرضا سلیمانی');
    expect(newLease.managerPhone).toBe('09129998877');

    // Verify history now includes this as first/active lease
    const updatedHistory = await getBoothLeaseHistory(targetBooth.id);
    expect(updatedHistory[0].companyName).toBe('شرکت فناوری نوین هوش پارس');
    expect(updatedHistory[0].status).toBe('active');

    // Previous active lease must now be marked as completed
    if (updatedHistory.length > 1) {
      expect(updatedHistory[1].status).toBe('completed');
    }

    // Verify booth's current owner fields updated
    const refreshedBooths = await listBooths();
    const updatedBooth = refreshedBooths.find((b) => b.id === targetBooth.id);
    expect(updatedBooth?.ownerCompany).toBe('شرکت فناوری نوین هوش پارس');
    expect(updatedBooth?.ownerCeoName).toBe('دکتر علیرضا سلیمانی');
    expect(updatedBooth?.ownerPhone).toBe('09129998877');
  });

  it('FR-015: Rejects new lease with invalid phone number or empty company name', async () => {
    const booths = await listBooths();
    const targetBooth = booths[0];

    // Invalid phone
    await expect(
      addBoothLeaseRecord(targetBooth.id, {
        companyName: 'شرکت آزمایشی',
        ceoName: 'مدیر تستی',
        managerPhone: '02112345678', // Not starting with 09
        startDate: new Date().toISOString(),
        endDate: new Date().toISOString(),
        status: 'active',
      })
    ).rejects.toThrow('شماره تماس مدیر باید ۱۱ رقم با پیش‌شماره ۰۹ باشد');

    // Empty company
    await expect(
      addBoothLeaseRecord(targetBooth.id, {
        companyName: '   ',
        ceoName: 'مدیر تستی',
        managerPhone: '09121112233',
        startDate: new Date().toISOString(),
        endDate: new Date().toISOString(),
        status: 'active',
      })
    ).rejects.toThrow('نام شرکت اجاره‌کننده الزامی است');
  });

  it('FR-005 & FR-009: Allows creating an empty booth without owner, and requires lease dates when owner is provided', async () => {
    const halls = await listHalls();
    expect(halls.length).toBeGreaterThan(0);
    const hall = halls[0];

    // 1. Empty booth without owner or lease dates succeeds
    const emptyBooth = await createBooth({
      hallId: hall.id,
      eventId: hall.eventId,
      name: 'غرفه خالی ۹۹',
      area: 18,
    });
    expect(emptyBooth.name).toBe('غرفه خالی ۹۹');
    expect(emptyBooth.ownerCompany).toBe('');
    expect(emptyBooth.ownerPhone).toBe('');

    // 2. Owner provided without lease dates is rejected
    await expect(
      createBooth({
        hallId: hall.id,
        eventId: hall.eventId,
        name: 'غرفه دارای صاحب ۱۰۰',
        area: 24,
        ownerCompany: 'شرکت تستی',
        ownerPhone: '09128887766',
      })
    ).rejects.toThrow('تاریخ شروع و پایان اجاره الزامی است');

    // 3. Owner provided with valid lease dates succeeds
    const assignedBooth = await createBooth({
      hallId: hall.id,
      eventId: hall.eventId,
      name: 'غرفه دارای صاحب ۱۰۱',
      area: 24,
      ownerCompany: 'شرکت تستی',
      ownerPhone: '09128887766',
      leaseStartDate: '2026-12-01',
      leaseEndDate: '2026-12-05',
    });
    expect(assignedBooth.ownerCompany).toBe('شرکت تستی');
    expect(assignedBooth.leaseHistory?.length).toBe(1);
  });
});
