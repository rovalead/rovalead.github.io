import { getDb, saveDb } from '../db';
import { Event, EventStatus } from '../types';
import { mockFetch } from '../handlers';
import { getSession } from './auth';

export interface EventInput {
  title: string;
  editionNumber: number;
  startDate: string; // ISO
  endDate: string; // ISO
  provinceId: string;
  manualAddress: string;
  description: string;
  status?: EventStatus;
}

export async function listEvents(filters?: {
  provinceId?: string;
  status?: EventStatus;
  onlyActiveForExhibitor?: boolean;
}): Promise<Event[]> {
  return mockFetch(() => {
    const db = getDb();
    const session = getSession();
    let events = [...db.events];

    // If exhibitor or participant -> NEVER see draft events (FR-010 in 005, SC-004)
    if (session?.activeRole === 'exhibitor' || session?.activeRole === 'rep' || session?.activeRole === 'participant' || filters?.onlyActiveForExhibitor) {
      events = events.filter((e) => e.status !== 'draft');
    }

    if (filters?.provinceId) {
      events = events.filter((e) => e.provinceId === filters.provinceId);
    }
    if (filters?.status) {
      events = events.filter((e) => e.status === filters.status);
    }

    return events;
  });
}

export async function getEvent(id: string): Promise<Event> {
  return mockFetch(() => {
    const db = getDb();
    const ev = db.events.find((e) => e.id === id);
    if (!ev) throw new Error('رویداد پیدا نشد.');
    return ev;
  });
}

export async function createEvent(input: EventInput): Promise<Event> {
  return mockFetch(() => {
    const session = getSession();
    const db = getDb();

    // Permission check
    if (session?.activeRole === 'exhibition_user') {
      if (!session.user.exhibitionPermissions?.canCreate) {
        throw new Error('شما دسترسی ایجاد ایونت را ندارید.');
      }
    }

    const start = new Date(input.startDate).getTime();
    const end = new Date(input.endDate).getTime();
    const now = Date.now();

    if (start < now - 60000) {
      throw new Error('تاریخ شروع ایونت نمی‌تواند در گذشته باشد.');
    }
    if (end <= start) {
      throw new Error('تاریخ پایان باید پس از تاریخ شروع باشد.');
    }

    const newEvent: Event = {
      id: `event-${Date.now()}`,
      title: input.title.trim(),
      editionNumber: Number(input.editionNumber),
      startDate: input.startDate,
      endDate: input.endDate,
      provinceId: input.provinceId,
      manualAddress: input.manualAddress.trim(),
      description: input.description.trim(),
      status: input.status || 'not_started',
      creatorUserId: session?.user.id || 'system',
      createdAt: new Date().toISOString(),
    };

    db.events.push(newEvent);
    saveDb(db);
    return newEvent;
  });
}

export async function updateEvent(id: string, input: Partial<EventInput>): Promise<Event> {
  return mockFetch(() => {
    const session = getSession();
    const db = getDb();
    const ev = db.events.find((e) => e.id === id);
    if (!ev) throw new Error('ایونت پیدا نشد.');

    // If started -> edit is forbidden for normal fields (FR-006)
    if (ev.status === 'started') {
      throw new Error('ویرایش ایونت پس از شروع ممنوع است. فقط جابه‌جایی تاریخ یا تبدیل به پیش‌نویس مجاز است.');
    }

    if (session?.activeRole === 'exhibition_user' && !session.user.exhibitionPermissions?.canEdit) {
      throw new Error('شما دسترسی ویرایش ایونت را ندارید.');
    }

    if (input.startDate) {
      const start = new Date(input.startDate).getTime();
      if (start < Date.now() - 60000) {
        throw new Error('تاریخ شروع نمی‌تواند در گذشته باشد.');
      }
      ev.startDate = input.startDate;
    }
    if (input.endDate) {
      const end = new Date(input.endDate).getTime();
      const start = new Date(ev.startDate).getTime();
      if (end <= start) {
        throw new Error('تاریخ پایان باید پس از تاریخ شروع باشد.');
      }
      ev.endDate = input.endDate;
    }

    if (input.title) ev.title = input.title.trim();
    if (input.editionNumber !== undefined) ev.editionNumber = Number(input.editionNumber);
    if (input.manualAddress) ev.manualAddress = input.manualAddress.trim();
    if (input.description !== undefined) ev.description = input.description.trim();

    saveDb(db);
    return ev;
  });
}

export async function rescheduleEvent(id: string, newStartDate: string, newEndDate: string): Promise<Event> {
  return mockFetch(() => {
    const session = getSession();
    const db = getDb();
    const ev = db.events.find((e) => e.id === id);
    if (!ev) throw new Error('ایونت پیدا نشد.');

    if (session?.activeRole === 'exhibition_user' && !session.user.exhibitionPermissions?.canEdit) {
      throw new Error('شما دسترسی ویرایش/جابه‌جایی تاریخ را ندارید.');
    }

    const start = new Date(newStartDate).getTime();
    const end = new Date(newEndDate).getTime();
    if (start < Date.now() - 60000) {
      throw new Error('تاریخ جدید شروع باید در آینده باشد.');
    }
    if (end <= start) {
      throw new Error('تاریخ پایان باید پس از شروع باشد.');
    }

    ev.startDate = newStartDate;
    ev.endDate = newEndDate;
    ev.status = 'not_started'; // resets to not_started (FR-008)

    // Automatically update booths rental dates (SC-006)
    db.booths.forEach((b) => {
      if (b.eventId === ev.id) {
        b.rentalStartDate = newStartDate;
        b.rentalEndDate = newEndDate;
      }
    });

    saveDb(db);
    return ev;
  });
}

export async function toggleEventDraft(id: string, toDraft: boolean): Promise<Event> {
  return mockFetch(() => {
    const session = getSession();
    const db = getDb();
    const ev = db.events.find((e) => e.id === id);
    if (!ev) throw new Error('ایونت پیدا نشد.');

    if (session?.activeRole === 'exhibition_user' && !session.user.exhibitionPermissions?.canDeactivate) {
      throw new Error('شما دسترسی غیرفعال‌سازی یا پیش‌نویس کردن ایونت را ندارید.');
    }

    if (toDraft) {
      ev.status = 'draft';
    } else {
      // Returning to active -> must have valid present/future dates (FR-011)
      const start = new Date(ev.startDate).getTime();
      if (start < Date.now()) {
        throw new Error('تاریخ ایونت منقضی شده است. ابتدا تاریخ جدید تعیین کنید.');
      }
      ev.status = 'not_started';
    }

    saveDb(db);
    return ev;
  });
}

export async function deleteEvent(id: string): Promise<void> {
  return mockFetch(() => {
    const session = getSession();
    const db = getDb();
    const index = db.events.findIndex((e) => e.id === id);
    if (index === -1) throw new Error('ایونت پیدا نشد.');

    const ev = db.events[index];
    if (ev.status === 'started') {
      throw new Error('حذف ایونت پس از شروع ممنوع است.');
    }

    if (session?.activeRole === 'exhibition_user' && !session.user.exhibitionPermissions?.canDelete) {
      throw new Error('شما دسترسی حذف ایونت را ندارید.');
    }

    db.events.splice(index, 1);
    saveDb(db);
  });
}

export async function copyEvent(
  id: string,
  newTitle: string,
  newStartDate: string,
  newEndDate: string,
  copyBoothOwners: boolean
): Promise<Event> {
  return mockFetch(() => {
    const db = getDb();
    const source = db.events.find((e) => e.id === id);
    if (!source) throw new Error('ایونت مبدأ یافت نشد.');

    const start = new Date(newStartDate).getTime();
    const end = new Date(newEndDate).getTime();
    if (start < Date.now() - 60000) {
      throw new Error('تاریخ شروع ایونت جدید باید در آینده باشد.');
    }
    if (end <= start) {
      throw new Error('تاریخ پایان باید پس از شروع باشد.');
    }

    const newEventId = `event-${Date.now()}`;
    const newEvent: Event = {
      id: newEventId,
      title: newTitle.trim(),
      editionNumber: source.editionNumber + 1,
      startDate: newStartDate,
      endDate: newEndDate,
      provinceId: source.provinceId,
      manualAddress: source.manualAddress,
      description: source.description,
      status: 'not_started',
      creatorUserId: getSession()?.user.id || 'system',
      createdAt: new Date().toISOString(),
    };
    db.events.push(newEvent);

    // Copy halls
    const sourceHalls = db.halls.filter((h) => h.eventId === source.id);
    const hallIdMap: Record<string, string> = {};

    sourceHalls.forEach((sh, idx) => {
      const newHallId = `hall-copy-${Date.now()}-${idx}`;
      hallIdMap[sh.id] = newHallId;
      db.halls.push({
        id: newHallId,
        eventId: newEventId,
        name: sh.name,
        activities: [...sh.activities],
        status: 'active',
      });
    });

    // Copy booths (FR-012, FR-013)
    const sourceBooths = db.booths.filter((b) => b.eventId === source.id);
    sourceBooths.forEach((sb, idx) => {
      const targetHallId = hallIdMap[sb.hallId] || sourceHalls[0]?.id;
      db.booths.push({
        id: `booth-copy-${Date.now()}-${idx}`,
        hallId: targetHallId,
        eventId: newEventId,
        name: sb.name,
        brandName: sb.brandName,
        area: sb.area,
        // If copyBoothOwners is true, copy owner details; otherwise leave blank (FR-013)
        ownerPhone: copyBoothOwners ? sb.ownerPhone : '',
        ownerCompany: copyBoothOwners ? sb.ownerCompany : '',
        ownerCeoName: copyBoothOwners ? sb.ownerCeoName : undefined,
        ownerTelephone: copyBoothOwners ? sb.ownerTelephone : undefined,
        ownerAddress: copyBoothOwners ? sb.ownerAddress : undefined,
        ownerNationalId: copyBoothOwners ? sb.ownerNationalId : undefined,
        ownerEconomicCode: copyBoothOwners ? sb.ownerEconomicCode : undefined,
        status: 'active',
        rentalStartDate: newStartDate,
        rentalEndDate: newEndDate,
      });
    });

    saveDb(db);
    return newEvent;
  });
}
