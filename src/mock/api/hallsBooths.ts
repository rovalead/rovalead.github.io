import { getDb, saveDb } from '../db';
import { Hall, Booth, BoothLeaseRecord } from '../types';
import { mockFetch } from '../handlers';
import { normalizeDigits } from '../../lib/formatters';

export async function listHalls(eventId?: string): Promise<Hall[]> {
  return mockFetch(() => {
    const db = getDb();
    if (eventId) {
      return db.halls.filter((h) => h.eventId === eventId);
    }
    return db.halls;
  });
}

export async function createHall(eventId: string, name: string, activities: string[]): Promise<Hall> {
  return mockFetch(() => {
    const db = getDb();
    const ev = db.events.find((e) => e.id === eventId);
    if (!ev) throw new Error('ایونت پیدا نشد.');

    const newHall: Hall = {
      id: `hall-${Date.now()}`,
      eventId,
      name: name.trim(),
      activities: activities.filter((a) => a.trim().length > 0),
      status: 'active',
    };

    db.halls.push(newHall);
    saveDb(db);
    return newHall;
  });
}

export async function updateHall(id: string, name?: string, activities?: string[]): Promise<Hall> {
  return mockFetch(() => {
    const db = getDb();
    const hall = db.halls.find((h) => h.id === id);
    if (!hall) throw new Error('سالن پیدا نشد.');

    if (name) hall.name = name.trim();
    if (activities) hall.activities = activities.filter((a) => a.trim().length > 0);

    saveDb(db);
    return hall;
  });
}

export async function toggleHallStatus(id: string, active: boolean): Promise<Hall> {
  return mockFetch(() => {
    const db = getDb();
    const hall = db.halls.find((h) => h.id === id);
    if (!hall) throw new Error('سالن پیدا نشد.');

    hall.status = active ? 'active' : 'inactive';

    // FR-004: Deactivating hall deactivates all its booths! (SC-005)
    if (!active) {
      db.booths.forEach((b) => {
        if (b.hallId === hall.id) {
          b.status = 'inactive';
        }
      });
    }

    saveDb(db);
    return hall;
  });
}

export async function deleteHall(id: string): Promise<void> {
  return mockFetch(() => {
    const db = getDb();
    const hallIndex = db.halls.findIndex((h) => h.id === id);
    if (hallIndex === -1) throw new Error('سالن پیدا نشد.');

    const hall = db.halls[hallIndex];
    const ev = db.events.find((e) => e.id === hall.eventId);
    if (ev && ev.status === 'started') {
      throw new Error('ایونت شروع شده است. سالن قابل حذف نیست، فقط می‌توانید آن را غیرفعال کنید.');
    }

    const boothsInHall = db.booths.filter((b) => b.hallId === hall.id);
    if (boothsInHall.length > 0) {
      throw new Error('سالن دارای غرفه است و حذف نمی‌شود. ابتدا غرفه‌ها را حذف یا سالن را غیرفعال کنید.');
    }

    db.halls.splice(hallIndex, 1);
    saveDb(db);
  });
}

export async function listBooths(params?: {
  eventId?: string;
  hallId?: string;
  ownerPhone?: string;
}): Promise<Booth[]> {
  return mockFetch(() => {
    const db = getDb();
    let booths = [...db.booths];

    if (params?.eventId) {
      booths = booths.filter((b) => b.eventId === params.eventId);
    }
    if (params?.hallId) {
      booths = booths.filter((b) => b.hallId === params.hallId);
    }
    if (params?.ownerPhone) {
      const clean = normalizeDigits(params.ownerPhone).replace(/\D/g, '');
      booths = booths.filter((b) => b.ownerPhone === clean);
    }

    return booths;
  });
}

export interface CreateBoothInput {
  hallId: string;
  eventId: string;
  name: string;
  brandName?: string;
  area: number;
  ownerCompany?: string;
  ownerPhone?: string;
  leaseStartDate?: string;
  leaseEndDate?: string;
  ownerCeoName?: string;
  ownerTelephone?: string;
  ownerEmail?: string;
  ownerAddress?: string;
  ownerNationalId?: string;
  ownerEconomicCode?: string;
  ownerActivityField?: string;
}

export async function createBooth(input: CreateBoothInput): Promise<Booth> {
  return mockFetch(() => {
    const db = getDb();
    const hall = db.halls.find((h) => h.id === input.hallId);
    if (!hall) throw new Error('سالن انتخاب‌شده پیدا نشد.');
    const ev = db.events.find((e) => e.id === input.eventId);
    if (!ev) throw new Error('ایونت پیدا نشد.');

    if (!input.name.trim()) {
      throw new Error('نام غرفه الزامی است.');
    }

    const company = (input.ownerCompany || '').trim();
    const brand = (input.brandName || '').trim();
    const rawPhone = (input.ownerPhone || '').trim();
    const ceoName = (input.ownerCeoName || '').trim();
    const hasOwnerInfo = Boolean(company || rawPhone || brand || ceoName);

    let cleanPhone = '';
    let initialLease: BoothLeaseRecord | null = null;
    let rentalStartDate = input.leaseStartDate || ev.startDate;
    let rentalEndDate = input.leaseEndDate || ev.endDate;

    if (hasOwnerInfo) {
      cleanPhone = normalizeDigits(rawPhone).replace(/\D/g, '');
      if (!cleanPhone.startsWith('09') || cleanPhone.length !== 11) {
        throw new Error('شماره موبایل صاحب غرفه باید ۱۱ رقم معتبر با پیش‌شماره ۰۹ باشد.');
      }
      if (!company) {
        throw new Error('نام شرکت صاحب غرفه الزامی است.');
      }
      if (!input.leaseStartDate || !input.leaseEndDate) {
        throw new Error('در صورت تعریف صاحب غرفه، تاریخ شروع و پایان اجاره الزامی است.');
      }
      if (new Date(input.leaseEndDate).getTime() < new Date(input.leaseStartDate).getTime()) {
        throw new Error('تاریخ پایان اجاره نمی‌تواند قبل از تاریخ شروع باشد.');
      }

      rentalStartDate = new Date(input.leaseStartDate).toISOString();
      rentalEndDate = new Date(input.leaseEndDate).toISOString();

      // Connect or create exhibitor user account
      let ownerUser = db.users.find((u) => u.phone === cleanPhone);
      if (ownerUser) {
        if (!ownerUser.roles.includes('exhibitor')) {
          ownerUser.roles.push('exhibitor');
        }
        if (!ownerUser.companyName) ownerUser.companyName = company;
      } else {
        ownerUser = {
          id: `user-exh-${Date.now()}`,
          phone: cleanPhone,
          name: ceoName || company,
          companyName: company,
          roles: ['exhibitor'],
          qrCode: `QR-EXH-${cleanPhone}`,
          isProfileComplete: true,
          status: 'active',
          createdAt: new Date().toISOString(),
        };
        db.users.push(ownerUser);
      }

      const newBoothIdPreview = `booth-${Date.now()}`;
      initialLease = {
        id: `lease-${Date.now()}-1`,
        boothId: newBoothIdPreview,
        contractNumber: `CTR-${Date.now().toString().slice(-6)}`,
        companyName: company,
        brandName: brand,
        ceoName: ceoName || 'مدیر شرکت',
        managerPhone: cleanPhone,
        startDate: rentalStartDate,
        endDate: rentalEndDate,
        eventName: ev.title,
        editionNumber: ev.editionNumber,
        area: Number(input.area),
        status: 'active',
        assignedAt: new Date().toISOString(),
      };
    }

    // FR-007: Created in inactive hall -> created inactive
    const status = hall.status === 'inactive' ? 'inactive' : 'active';
    const newBoothId = initialLease ? initialLease.boothId : `booth-${Date.now()}`;

    const newBooth: Booth = {
      id: newBoothId,
      hallId: input.hallId,
      eventId: input.eventId,
      name: input.name.trim(),
      brandName: brand,
      area: Number(input.area),
      ownerPhone: cleanPhone,
      ownerCompany: company,
      ownerCeoName: ceoName || undefined,
      ownerTelephone: input.ownerTelephone?.trim(),
      ownerEmail: input.ownerEmail?.trim(),
      ownerAddress: input.ownerAddress?.trim(),
      ownerNationalId: input.ownerNationalId?.trim(),
      ownerEconomicCode: input.ownerEconomicCode?.trim(),
      ownerActivityField: input.ownerActivityField?.trim(),
      status,
      rentalStartDate,
      rentalEndDate,
      leaseHistory: initialLease ? [initialLease] : [],
    };

    db.booths.push(newBooth);
    saveDb(db);
    return newBooth;
  });
}

export async function getBoothLeaseHistory(boothId: string): Promise<BoothLeaseRecord[]> {
  return mockFetch(() => {
    const db = getDb();
    const booth = db.booths.find((b) => b.id === boothId);
    if (!booth) throw new Error('غرفه مورد نظر یافت نشد.');

    if (!booth.leaseHistory || booth.leaseHistory.length === 0) {
      const ev = db.events.find((e) => e.id === booth.eventId);
      return [
        {
          id: `lease-${booth.id}-curr`,
          boothId: booth.id,
          contractNumber: `CTR-1405-${booth.id.replace(/\D/g, '') || '01'}`,
          companyName: booth.ownerCompany,
          brandName: booth.brandName,
          ceoName: booth.ownerCeoName || 'مدیر شرکت',
          managerPhone: booth.ownerPhone,
          startDate: booth.rentalStartDate || ev?.startDate || new Date().toISOString(),
          endDate: booth.rentalEndDate || ev?.endDate || new Date().toISOString(),
          eventName: ev?.title || 'رویداد نمایشگاهی',
          editionNumber: ev?.editionNumber || 1,
          area: booth.area,
          status: 'active',
          assignedAt: new Date().toISOString(),
        },
      ];
    }

    return booth.leaseHistory;
  });
}

export async function addBoothLeaseRecord(
  boothId: string,
  record: Omit<BoothLeaseRecord, 'id' | 'boothId'>
): Promise<BoothLeaseRecord> {
  return mockFetch(() => {
    const db = getDb();
    const booth = db.booths.find((b) => b.id === boothId);
    if (!booth) throw new Error('غرفه مورد نظر یافت نشد.');

    if (!booth.leaseHistory) {
      booth.leaseHistory = [];
    }

    const cleanPhone = normalizeDigits(record.managerPhone).replace(/\D/g, '');
    if (!cleanPhone.startsWith('09') || cleanPhone.length !== 11) {
      throw new Error('شماره تماس مدیر باید ۱۱ رقم با پیش‌شماره ۰۹ باشد.');
    }
    if (!record.companyName.trim()) {
      throw new Error('نام شرکت اجاره‌کننده الزامی است.');
    }

    const newRecord: BoothLeaseRecord = {
      ...record,
      id: `lease-${Date.now()}`,
      boothId,
      managerPhone: cleanPhone,
      contractNumber: record.contractNumber?.trim() || `CTR-${Date.now().toString().slice(-6)}`,
      assignedAt: new Date().toISOString(),
    };

    if (newRecord.status === 'active') {
      booth.leaseHistory.forEach((l) => {
        if (l.status === 'active') l.status = 'completed';
      });
      booth.ownerCompany = newRecord.companyName;
      booth.ownerCeoName = newRecord.ceoName;
      booth.ownerPhone = cleanPhone;
      if (newRecord.brandName) booth.brandName = newRecord.brandName;
      booth.rentalStartDate = newRecord.startDate;
      booth.rentalEndDate = newRecord.endDate;
    }

    booth.leaseHistory.unshift(newRecord);
    saveDb(db);
    return newRecord;
  });
}

export async function updateBooth(id: string, input: Partial<CreateBoothInput>): Promise<Booth> {
  return mockFetch(() => {
    const db = getDb();
    const booth = db.booths.find((b) => b.id === id);
    if (!booth) throw new Error('غرفه پیدا نشد.');

    if (input.name) booth.name = input.name.trim();
    if (input.brandName) booth.brandName = input.brandName.trim();
    if (input.area !== undefined) booth.area = Number(input.area);
    if (input.ownerCompany) booth.ownerCompany = input.ownerCompany.trim();
    if (input.ownerCeoName !== undefined) booth.ownerCeoName = input.ownerCeoName.trim();
    if (input.ownerTelephone !== undefined) booth.ownerTelephone = input.ownerTelephone.trim();
    if (input.ownerEmail !== undefined) booth.ownerEmail = input.ownerEmail.trim();
    if (input.ownerAddress !== undefined) booth.ownerAddress = input.ownerAddress.trim();
    if (input.ownerNationalId !== undefined) booth.ownerNationalId = input.ownerNationalId.trim();
    if (input.ownerEconomicCode !== undefined) booth.ownerEconomicCode = input.ownerEconomicCode.trim();

    if (input.ownerPhone) {
      const cleanPhone = normalizeDigits(input.ownerPhone).replace(/\D/g, '');
      if (!cleanPhone.startsWith('09') || cleanPhone.length !== 11) {
        throw new Error('شماره موبایل صاحب غرفه نامعتبر است.');
      }
      booth.ownerPhone = cleanPhone;
    }

    saveDb(db);
    return booth;
  });
}

export async function toggleBoothStatus(id: string, active: boolean): Promise<Booth> {
  return mockFetch(() => {
    const db = getDb();
    const booth = db.booths.find((b) => b.id === id);
    if (!booth) throw new Error('غرفه پیدا نشد.');

    booth.status = active ? 'active' : 'inactive';
    saveDb(db);
    return booth;
  });
}

export async function deleteBooth(id: string): Promise<void> {
  return mockFetch(() => {
    const db = getDb();
    const index = db.booths.findIndex((b) => b.id === id);
    if (index === -1) throw new Error('غرفه پیدا نشد.');

    const booth = db.booths[index];
    const ev = db.events.find((e) => e.id === booth.eventId);
    if (ev && ev.status === 'started') {
      throw new Error('ایونت شروع شده است. غرفه قابل حذف نیست، فقط می‌توانید آن را غیرفعال کنید.');
    }

    const hasLeads = db.leads.some((l) => l.boothId === booth.id);
    if (hasLeads) {
      throw new Error('این غرفه لید ثبت‌شده دارد و قابل حذف نیست. فقط می‌توانید آن را غیرفعال کنید.');
    }

    db.booths.splice(index, 1);
    saveDb(db);
  });
}

export interface ExcelImportRow {
  boothName: string;
  brandName: string;
  area: number;
  hallName: string;
  ownerCompany: string;
  ownerPhone: string;
  ownerCeoName?: string;
}

export interface ExcelImportResult {
  totalRows: number;
  importedCount: number;
  rejectedRows: {
    rowNumber: number;
    ownerPhone?: string;
    company?: string;
    reason: string;
  }[];
}

export async function importBoothsFromExcel(eventId: string, rows: ExcelImportRow[]): Promise<ExcelImportResult> {
  return mockFetch(() => {
    const db = getDb();
    const ev = db.events.find((e) => e.id === eventId);
    if (!ev) throw new Error('ایونت پیدا نشد.');

    let importedCount = 0;
    const rejectedRows: ExcelImportResult['rejectedRows'] = [];

    rows.forEach((row, index) => {
      const rowNum = index + 1;
      const cleanPhone = normalizeDigits(row.ownerPhone || '').replace(/\D/g, '');

      if (!cleanPhone || !cleanPhone.startsWith('09') || cleanPhone.length !== 11) {
        rejectedRows.push({
          rowNumber: rowNum,
          ownerPhone: row.ownerPhone,
          company: row.ownerCompany,
          reason: 'شماره موبایل نامعتبر یا خالی است.',
        });
        return;
      }

      if (!row.ownerCompany || !row.ownerCompany.trim()) {
        rejectedRows.push({
          rowNumber: rowNum,
          ownerPhone: cleanPhone,
          company: row.ownerCompany,
          reason: 'نام شرکت خالی است.',
        });
        return;
      }

      let hall = db.halls.find((h) => h.eventId === eventId && h.name.toLowerCase() === (row.hallName || '').trim().toLowerCase());
      if (!hall) {
        // Fallback to first hall in event or create
        hall = db.halls.find((h) => h.eventId === eventId) || db.halls[0];
      }

      // Connect or create exhibitor user account
      let ownerUser = db.users.find((u) => u.phone === cleanPhone);
      if (ownerUser) {
        if (!ownerUser.roles.includes('exhibitor')) ownerUser.roles.push('exhibitor');
      } else {
        ownerUser = {
          id: `user-exh-${Date.now()}-${rowNum}`,
          phone: cleanPhone,
          name: row.ownerCeoName || row.ownerCompany,
          companyName: row.ownerCompany,
          roles: ['exhibitor'],
          qrCode: `QR-EXH-${cleanPhone}`,
          isProfileComplete: true,
          status: 'active',
          createdAt: new Date().toISOString(),
        };
        db.users.push(ownerUser);
      }

      db.booths.push({
        id: `booth-imp-${Date.now()}-${rowNum}`,
        hallId: hall ? hall.id : 'hall-1',
        eventId,
        name: row.boothName || `غرفه ${importedCount + 101}`,
        brandName: row.brandName || row.ownerCompany,
        area: Number(row.area) || 24,
        ownerPhone: cleanPhone,
        ownerCompany: row.ownerCompany.trim(),
        ownerCeoName: row.ownerCeoName?.trim(),
        status: 'active',
        rentalStartDate: ev.startDate,
        rentalEndDate: ev.endDate,
      });

      importedCount++;
    });

    saveDb(db);
    return {
      totalRows: rows.length,
      importedCount,
      rejectedRows,
    };
  });
}
