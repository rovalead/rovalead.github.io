import { getDb, saveDb } from '../db';
import { EventAttendee, User, UserRole, SmsLog } from '../types';
import { mockFetch } from '../handlers';
import { getSession } from './auth';
import { normalizeDigits } from '../../lib/formatters';

/**
 * Returns all attendees for an event.
 * FR-013: Strictly exclusive to Superadmin only.
 */
export async function listEventAttendees(
  eventId: string,
  search?: string
): Promise<EventAttendee[]> {
  return mockFetch(() => {
    const session = getSession();
    if (!session || session.activeRole !== 'superadmin') {
      throw new Error('دسترسی به لیست حاضران نمایشگاه فقط برای سوپرادمین مجاز است.');
    }

    const db = getDb();
    let attendees = (db.eventAttendees || []).filter((a) => a.eventId === eventId);

    if (search) {
      const q = normalizeDigits(search).toLowerCase().trim();
      attendees = attendees.filter(
        (a) =>
          a.participantName.toLowerCase().includes(q) ||
          normalizeDigits(a.participantPhone).includes(q) ||
          (a.currentHallName && a.currentHallName.toLowerCase().includes(q))
      );
    }

    return [...attendees].reverse();
  });
}

/**
 * Returns count of attendees for an event.
 */
export async function getEventAttendeesCount(eventId: string): Promise<number> {
  return mockFetch(() => {
    const db = getDb();
    return (db.eventAttendees || []).filter((a) => a.eventId === eventId).length;
  });
}

/**
 * Scans a visitor QR at the onsite registration desk.
 * FR-001 to FR-006: Only for started exhibition events, conducted by Superadmin.
 */
export async function scanOnsiteParticipantQr(
  eventId: string,
  qrCode: string
): Promise<{ attendee: EventAttendee; isDuplicate: boolean; message: string }> {
  return mockFetch(() => {
    const session = getSession();
    if (!session || session.activeRole !== 'superadmin') {
      throw new Error('اسکن در محل ثبت‌نام فقط توسط سوپرادمین مجاز است.');
    }

    const db = getDb();
    const event = db.events.find((e) => e.id === eventId);
    if (!event) throw new Error('ایونت یافت نشد.');

    // SC-003: Must be started
    if (event.status !== 'started') {
      throw new Error('ثبت‌نام و اسکن در محل فقط در زمان برگزاری ایونت (شروع‌شده) امکان‌پذیر است.');
    }

    const cleanQr = qrCode.trim().toLowerCase();
    let participant: User | undefined = undefined;

    // Check physical cards
    const card = db.physicalCards.find((c) => c.qrCode.toLowerCase() === cleanQr);
    if (card && card.registeredUserId) {
      participant = db.users.find((u) => u.id === card.registeredUserId);
    }

    if (!participant) {
      participant = db.users.find((u) => u.qrCode.toLowerCase() === cleanQr);
    }

    if (!participant) {
      throw new Error('بازدیدکننده‌ای با این کد QR یافت نشد. لطفا با شماره موبایل ثبت‌نام نمایید.');
    }

    if (!db.eventAttendees) db.eventAttendees = [];

    // Check if already in attendees list (FR-005, SC-002)
    const existing = db.eventAttendees.find(
      (a) => a.eventId === eventId && a.participantUserId === participant!.id
    );

    if (existing) {
      return {
        attendee: existing,
        isDuplicate: true,
        message: 'این بازدیدکننده قبلاً در لیست حاضران این ایونت ثبت شده است.',
      };
    }

    const newAttendee: EventAttendee = {
      id: `att-${Date.now()}`,
      eventId,
      eventName: event.title,
      participantUserId: participant.id,
      participantName: `${participant.name} ${participant.family || ''}`.trim() || 'بدون نام',
      participantPhone: participant.phone,
      qrCode: participant.qrCode || qrCode,
      currentHallId: undefined,
      currentHallName: undefined,
      entryTime: new Date().toISOString(),
      source: 'onsite_scan',
    };

    db.eventAttendees.push(newAttendee);
    saveDb(db);

    return {
      attendee: newAttendee,
      isDuplicate: false,
      message: 'ورود بازدیدکننده با موفقیت در لیست حاضران ثبت گردید.',
    };
  });
}

/**
 * Registers an unregistered visitor by phone at onsite desk and adds to attendees list.
 * Can also assign a physical card / QR code, province, and city.
 * FR-004, FR-005, FR-016.
 */
export async function registerOnsiteParticipant(
  eventId: string,
  data: {
    phone: string;
    name?: string;
    family?: string;
    provinceId?: string;
    city?: string;
    qrCode?: string;
  }
): Promise<{ attendee: EventAttendee; isDuplicate: boolean; message: string }> {
  return mockFetch(() => {
    const session = getSession();
    if (!session || session.activeRole !== 'superadmin') {
      throw new Error('ثبت‌نام در محل نمایشگاه فقط توسط سوپرادمین مجاز است.');
    }

    const db = getDb();
    const event = db.events.find((e) => e.id === eventId);
    if (!event) throw new Error('ایونت یافت نشد.');

    if (event.status !== 'started') {
      throw new Error('ثبت‌نام در محل فقط در زمان برگزاری ایونت (شروع‌شده) امکان‌پذیر است.');
    }

    const cleanPhone = normalizeDigits(data.phone).replace(/\D/g, '');
    if (!/^09\d{9}$/.test(cleanPhone)) {
      throw new Error('شماره موبایل نامعتبر است (باید ۱۱ رقم و با ۰۹ شروع شود).');
    }

    let participant = db.users.find((u) => u.phone === cleanPhone);

    const cleanQr = data.qrCode?.trim();

    if (participant) {
      if (!participant.roles.includes('participant')) {
        participant.roles.push('participant');
      }
      if (data.name) participant.name = data.name.trim();
      if (data.family) participant.family = data.family.trim();
      if (data.provinceId) participant.provinceId = data.provinceId;
      if (data.city) participant.city = data.city.trim();
      if (cleanQr) participant.qrCode = cleanQr;
      if (participant.name && participant.provinceId) {
        participant.isProfileComplete = true;
      }
    } else {
      participant = {
        id: `part-${Date.now()}`,
        phone: cleanPhone,
        name: data.name?.trim() || 'بازدیدکننده',
        family: data.family?.trim() || '',
        provinceId: data.provinceId,
        city: data.city?.trim(),
        roles: ['participant' as UserRole],
        qrCode: cleanQr || `QR-${cleanPhone}`,
        isProfileComplete: !!(data.name?.trim() && data.provinceId),
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      db.users.push(participant);

      // Send SMS welcoming to platform (FR-004 in 016 & Feature 002)
      db.smsLogs.push({
        id: `sms-reg-${Date.now()}`,
        phone: cleanPhone,
        text: 'به سامانه نمایشگاهی روالید خوش آمدید. کارت ویزیت دیجیتال شما فعال شد.',
        sender: 'سامانه روالید',
        date: new Date().toISOString(),
        type: 'otp',
        status: 'delivered',
      });
    }

    // Mark physical card as registered if exists
    if (cleanQr && db.physicalCards) {
      const card = db.physicalCards.find(
        (c) => c.qrCode.toLowerCase() === cleanQr.toLowerCase()
      );
      if (card) {
        card.isRegistered = true;
      }
    }

    if (!db.eventAttendees) db.eventAttendees = [];

    // Check if already in attendees list (FR-005)
    const existing = db.eventAttendees.find(
      (a) => a.eventId === eventId && a.participantUserId === participant!.id
    );

    if (existing) {
      saveDb(db);
      return {
        attendee: existing,
        isDuplicate: true,
        message: 'این بازدیدکننده قبلاً در لیست حاضران این ایونت ثبت شده است.',
      };
    }

    const newAttendee: EventAttendee = {
      id: `att-${Date.now()}`,
      eventId,
      eventName: event.title,
      participantUserId: participant.id,
      participantName: `${participant.name} ${participant.family || ''}`.trim() || 'بدون نام',
      participantPhone: participant.phone,
      qrCode: participant.qrCode,
      currentHallId: undefined,
      currentHallName: undefined,
      entryTime: new Date().toISOString(),
      source: 'onsite_register',
    };

    db.eventAttendees.push(newAttendee);
    saveDb(db);

    return {
      attendee: newAttendee,
      isDuplicate: false,
      message: 'بازدیدکننده با موفقیت ثبت‌نام و ورود او ثبت گردید.',
    };
  });
}

/**
 * Looks up existing participant by phone number for quick auto-fill at desk.
 */
export async function lookupParticipantByPhone(phone: string): Promise<User | null> {
  return mockFetch(() => {
    const cleanPhone = normalizeDigits(phone).replace(/\D/g, '');
    if (!/^09\d{9}$/.test(cleanPhone)) return null;
    const db = getDb();
    const user = db.users.find((u) => u.phone === cleanPhone);
    return user || null;
  });
}

/**
 * Handles automatic attendee registration and hall tracking when an exhibitor scans a QR card.
 * FR-012 in Feature 016: Visitors scanned by exhibitor are automatically added to event attendees list.
 * FR-003 to FR-005 & FR-008 in Feature 015: Updates current hall and dispatches visit invite SMS.
 */
export function recordAttendeeFromExhibitorScan(
  eventId: string,
  boothId: string,
  participant: User
): void {
  const db = getDb();
  if (!db.eventAttendees) db.eventAttendees = [];

  const event = db.events.find((e) => e.id === eventId);
  if (!event || event.status !== 'started') {
    // Only applies to started exhibition events
    return;
  }

  const booth = db.booths.find((b) => b.id === boothId);
  if (!booth) return;

  const hall = db.halls.find((h) => h.id === booth.hallId);
  const hallName = hall ? hall.name : undefined;
  const hallId = hall ? hall.id : undefined;

  let attendee = db.eventAttendees.find(
    (a) => a.eventId === eventId && a.participantUserId === participant.id
  );

  const nowIso = new Date().toISOString();

  if (!attendee) {
    // FR-012: Auto-add to attendees list
    attendee = {
      id: `att-${Date.now()}`,
      eventId,
      eventName: event.title,
      participantUserId: participant.id,
      participantName: `${participant.name} ${participant.family || ''}`.trim() || 'بدون نام',
      participantPhone: participant.phone,
      qrCode: participant.qrCode || `QR-${participant.phone}`,
      currentHallId: hallId,
      currentHallName: hallName,
      entryTime: nowIso,
      source: 'exhibitor_scan',
    };
    db.eventAttendees.push(attendee);
  } else {
    // FR-005 in 015: Update current hall
    attendee.currentHallId = hallId;
    attendee.currentHallName = hallName;
  }

  // Feature 015: Dispatch Visit Invite SMS to eligible booths in the same hall
  // FR-014: Check visitor opt-out
  if (participant.optOutVisitInviteSms) {
    saveDb(db);
    return;
  }

  if (hallId && hall && hall.status === 'active') {
    // Find all other active booths in the same hall (excluding the scanning booth itself, FR-008, Assumption 138)
    const eligibleBooths = db.booths.filter(
      (b) => b.hallId === hallId && b.status === 'active' && b.id !== boothId
    );

    // Get invite template
    const inviteTemplate = db.smsTemplates.find((t) => t.type === 'invite') || {
      id: 'tpl-invite',
      type: 'invite' as const,
      title: 'پیامک دعوت به بازدید از غرفه',
      text: 'بازدیدکننده گرامی، غرفه {booth_name} در {hall_name} (کد {booth_code}) مقدم شما را گرامی می‌دارد.',
    };

    for (const otherBooth of eligibleBooths) {
      // Find exhibitor of this booth
      const exhibitorUser = db.users.find(
        (u) =>
          u.phone === otherBooth.ownerPhone ||
          (otherBooth.ownerCompany && u.companyName === otherBooth.ownerCompany)
      );
      const exhibitorId = exhibitorUser?.id || `exh-${otherBooth.id}`;

      // FR-006: Check if visit invite is enabled by exhibitor
      const smsSettings = db.smsPanelSettings.find((s) => s.exhibitorId === exhibitorId);
      if (!smsSettings || !smsSettings.isVisitInviteEnabled) {
        continue;
      }

      // FR-007, FR-012: Check if exhibitor has remaining Pro quota
      const purchasedQuota = db.purchases
        .filter((p) => p.exhibitorId === exhibitorId && p.status === 'success')
        .reduce((sum, p) => sum + p.leadsCount, 0);

      // If no purchases and free quota exhausted, do not send
      const leadsCount = db.leads.filter((l) => l.ownerExhibitorId === exhibitorId).length;
      if (purchasedQuota === 0 && leadsCount >= 50) {
        continue;
      }

      // FR-009: Max 1 invite SMS per booth per visitor
      const alreadySent = db.smsLogs.some(
        (log) =>
          log.type === 'invite' &&
          log.eventId === eventId &&
          log.phone === participant.phone &&
          (log.exhibitorName === otherBooth.name || log.exhibitorId === exhibitorId)
      );

      if (alreadySent) {
        continue;
      }

      // Send invite SMS!
      const formattedText = inviteTemplate.text
        .replace('{booth_name}', otherBooth.name || otherBooth.brandName)
        .replace('{hall_name}', hallName || '')
        .replace('{booth_code}', otherBooth.brandName || otherBooth.name);

      const log: SmsLog = {
        id: `sms-inv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        phone: participant.phone,
        text: formattedText,
        sender: 'سامانه پیامک روالید',
        date: new Date().toISOString(),
        type: 'invite',
        eventId,
        eventName: event.title,
        exhibitorId,
        exhibitorName: otherBooth.name,
        status: 'delivered',
      };

      db.smsLogs.push(log);
    }
  }

  saveDb(db);
}
