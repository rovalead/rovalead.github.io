import { getDb, saveDb } from '../db';
import { Lead, BadgeType, FollowupStatus, User, UserRole } from '../types';
import { mockFetch } from '../handlers';
import { normalizeDigits, maskPhoneNumber, toLocalDateKey } from '../../lib/formatters';
import { getSession } from './auth';
import { recordAttendeeFromExhibitorScan } from './attendees';

export interface CaptureLeadInput {
  qrCode?: string;
  phone?: string;
  leadName?: string;
  badge: BadgeType; // MANDATORY!
  boothId?: string;
  workspaceId?: string;
  notes?: string;
}

export interface ListLeadsParams {
  ownerExhibitorId?: string;
  boothId?: string;
  workspaceId?: string;
  eventId?: string;
  badge?: BadgeType;
  followupStatus?: FollowupStatus;
  search?: string;
  repUserId?: string; // If filtered by rep
  date?: string; // Single registration day, YYYY-MM-DD (local)
}

export async function listLeads(params: ListLeadsParams): Promise<Lead[]> {
  return mockFetch(() => {
    const db = getDb();
    const session = getSession();
    const exhibitorId = params.ownerExhibitorId || session?.user.id;

    let leads = db.leads.filter((l) => l.ownerExhibitorId === exhibitorId);

    // Filter by rep if rep has limited scope
    if (session?.activeRole === 'rep') {
      const rep = db.representatives.find((r) => r.userId === session.user.id && r.ownerId === exhibitorId);
      if (rep && rep.dashboardScope === 'self') {
        leads = leads.filter((l) => l.collectedByUserId === session.user.id);
      }
    }

    if (params.repUserId) {
      leads = leads.filter((l) => l.collectedByUserId === params.repUserId);
    }
    if (params.boothId) {
      leads = leads.filter((l) => l.boothId === params.boothId);
    }
    if (params.workspaceId) {
      leads = leads.filter((l) => l.workspaceId === params.workspaceId);
    }
    if (params.eventId) {
      leads = leads.filter((l) => l.eventId === params.eventId);
    }
    if (params.date) {
      leads = leads.filter((l) => toLocalDateKey(new Date(l.createdAt)) === params.date);
    }
    if (params.badge) {
      leads = leads.filter((l) => l.badge === params.badge);
    }
    if (params.followupStatus) {
      leads = leads.filter((l) => l.followupStatus === params.followupStatus);
    }
    if (params.search) {
      const q = normalizeDigits(params.search).toLowerCase().trim();
      leads = leads.filter(
        (l) =>
          l.leadName.toLowerCase().includes(q) ||
          normalizeDigits(l.leadPhone).includes(q)
      );
    }

    // Apply soft-lock view protection (FR-005 in 010):
    // For locked leads: mask phone, hide name/notes/province!
    return leads.map((l) => {
      if (l.isLocked) {
        return {
          ...l,
          leadName: 'اطلاعات قفل‌شده (نیاز به بسته پرو)',
          leadPhone: maskPhoneNumber(l.leadPhone),
          notes: 'جهت مشاهده مشخصات و یادداشت این لید، بسته پرو تهیه کنید.',
          provinceId: undefined,
        };
      }
      return l;
    });
  });
}

export interface CaptureLeadResult {
  lead: Lead;
  isDuplicate: boolean;
  message: string;
}

export async function captureLead(
  ownerExhibitorId: string,
  input: CaptureLeadInput
): Promise<CaptureLeadResult> {
  return mockFetch(() => {
    const db = getDb();
    const session = getSession();

    if (!input.badge) {
      throw new Error('انتخاب اولویت (داغ، گرم، سرد) برای ثبت لید الزامی است.');
    }

    let participant: User | undefined = undefined;
    let cleanPhone = '';

    if (input.qrCode) {
      const qr = input.qrCode.trim().toLowerCase();
      // Check physical cards
      const card = db.physicalCards.find((c) => c.qrCode.toLowerCase() === qr);
      if (card && card.registeredUserId) {
        participant = db.users.find((u) => u.id === card.registeredUserId);
      }
      if (!participant) {
        participant = db.users.find((u) => u.qrCode.toLowerCase() === qr);
      }
    }

    if (!participant && input.phone) {
      cleanPhone = normalizeDigits(input.phone).replace(/\D/g, '');
      participant = db.users.find((u) => u.phone === cleanPhone);
    }

    // If still not found, create new participant
    if (!participant) {
      if (!cleanPhone && input.phone) {
        cleanPhone = normalizeDigits(input.phone).replace(/\D/g, '');
      }
      if (!cleanPhone) {
        cleanPhone = `0990${Math.floor(1000000 + Math.random() * 9000000)}`;
      }
      const newParticipant: User = {
        id: `part-${Date.now()}`,
        phone: cleanPhone,
        name: input.leadName?.trim() || 'شرکت‌کننده جدید',
        roles: ['participant' as UserRole],
        qrCode: input.qrCode || `QR-${cleanPhone}`,
        isProfileComplete: false,
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      db.users.push(newParticipant);
      participant = newParticipant;
    }

    const leadName = input.leadName?.trim() || `${participant.name} ${participant.family || ''}`.trim() || 'بدون نام';

    // Duplicate Check for this exhibitor (FR-004 in 008, SC-002)
    const existingLead = db.leads.find(
      (l) => l.ownerExhibitorId === ownerExhibitorId && l.participantUserId === participant.id
    );

    const nowIso = new Date().toISOString();
    const collectorName = session?.user.name
      ? `${session.user.name} ${session.user.family || ''}`.trim()
      : 'صاحب غرفه';

    // Determine event or workspace title for scan history
    let spaceTitle = 'فضای کاری';
    if (input.boothId) {
      const b = db.booths.find((item) => item.id === input.boothId);
      const ev = db.events.find((e) => e.id === b?.eventId);
      spaceTitle = ev ? ev.title : (b ? b.name : 'غرفه نمایشگاهی');
    } else if (input.workspaceId) {
      const ws = db.workspaces.find((w) => w.id === input.workspaceId);
      spaceTitle = ws ? ws.title : 'فضای کاری';
    }

    if (existingLead) {
      // تکراری فقط وقتی است که قبلاً در همین نمایشگاه/فضای کاری ثبت شده باشد
      const sameSpaceScans = existingLead.scanHistory.filter((h) => h.eventOrWorkspaceTitle === spaceTitle);
      const isDuplicate = sameSpaceScans.length > 0;

      // DO NOT create a new lead! Add to scan history
      if (isDuplicate) existingLead.isDuplicate = true;
      existingLead.scanHistory.push({
        date: nowIso,
        eventOrWorkspaceTitle: spaceTitle,
        repName: collectorName,
      });
      // Optionally update badge if provided
      existingLead.badge = input.badge;
      existingLead.badgeUpdatedAt = nowIso;
      if (input.notes) {
        existingLead.notes = existingLead.notes ? `${existingLead.notes} | ${input.notes}` : input.notes;
      }
      saveDb(db);

      // FR-012 in 016 & FR-003 to FR-005 in 015: Track attendee & hall on exhibitor scan
      if (input.boothId) {
        const b = db.booths.find((item) => item.id === input.boothId);
        if (b?.eventId) {
          recordAttendeeFromExhibitorScan(b.eventId, input.boothId, participant);
        }
      }

      return {
        // سوابق نمایشگاه‌های دیگر نمایش داده نمی‌شود
        lead: { ...existingLead, scanHistory: sameSpaceScans },
        isDuplicate,
        message: isDuplicate
          ? `این شرکت‌کننده قبلاً توسط «${sameSpaceScans[0].repName}» ثبت شده است و تکراری علامت خورد.`
          : 'لید با موفقیت ثبت شد.',
      };
    }

    // Calculate Quota & Soft-Lock (FR-001, FR-004, FR-005 in 010)
    // 50 free leads for the account + purchased packages
    const totalPurchasedQuota = db.purchases
      .filter((p) => p.exhibitorId === ownerExhibitorId && p.status === 'success')
      .reduce((sum, p) => sum + p.leadsCount, 0);

    const allowedUnlockedCount = 50 + totalPurchasedQuota;
    const currentLeadsCount = db.leads.filter((l) => l.ownerExhibitorId === ownerExhibitorId).length;
    const isLocked = currentLeadsCount >= allowedUnlockedCount;

    const newLead: Lead = {
      id: `lead-${Date.now()}`,
      participantUserId: participant.id,
      ownerExhibitorId,
      collectedByUserId: session?.user.id || ownerExhibitorId,
      collectedByName: collectorName,
      boothId: input.boothId,
      workspaceId: input.workspaceId,
      eventId: input.boothId ? db.booths.find((b) => b.id === input.boothId)?.eventId : undefined,
      leadName,
      leadPhone: participant.phone,
      provinceId: participant.provinceId,
      badge: input.badge,
      badgeUpdatedAt: nowIso,
      followupStatus: 'none', // Initial status is always 'none' (FR-001 in 009, SC-001)
      followupStatusUpdatedAt: nowIso,
      notes: input.notes?.trim() || '',
      createdAt: nowIso,
      scanHistory: [
        {
          date: nowIso,
          eventOrWorkspaceTitle: spaceTitle,
          repName: collectorName,
        },
      ],
      isDuplicate: false,
      isLocked,
    };

    db.leads.push(newLead);

    // Mark representative as having recorded data
    if (session?.activeRole === 'rep') {
      const rep = db.representatives.find((r) => r.userId === session.user.id && r.ownerId === ownerExhibitorId);
      if (rep) rep.hasRecordedData = true;
    }

    // Trigger Automatic Welcome SMS if enabled (FR-001, FR-003b in 012)
    // Only send if NOT locked!
    if (!isLocked) {
      const smsSettings = db.smsPanelSettings.find((s) => s.exhibitorId === ownerExhibitorId);
      if (smsSettings?.isWelcomeEnabled) {
        const booth = db.booths.find((b) => b.id === input.boothId);
        const boothName = booth ? booth.name : 'غرفه ما';
        db.smsLogs.push({
          id: `sms-${Date.now()}`,
          phone: participant.phone,
          text: `از حضور شما در ${boothName} سپاسگزاریم.`,
          sender: smsSettings.senderLine || 'سیستم روالید',
          date: nowIso,
          type: 'welcome',
        });
      }
    }

    saveDb(db);

    // FR-012 in 016 & FR-003 to FR-005 in 015: Track attendee & hall on exhibitor scan
    if (input.boothId) {
      const b = db.booths.find((item) => item.id === input.boothId);
      if (b?.eventId) {
        recordAttendeeFromExhibitorScan(b.eventId, input.boothId, participant);
      }
    }

    return {
      lead: newLead,
      isDuplicate: false,
      message: isLocked
        ? 'لید ذخیره شد (قفل نرم فعال است؛ اطلاعات لید ۵۱ به بعد نیاز به بسته پرو دارد).'
        : 'لید با موفقیت ثبت شد.',
    };
  });
}

export async function updateLeadBadge(leadId: string, newBadge: BadgeType): Promise<Lead> {
  return mockFetch(() => {
    const db = getDb();
    const lead = db.leads.find((l) => l.id === leadId);
    if (!lead) throw new Error('لید پیدا نشد.');

    lead.badge = newBadge;
    lead.badgeUpdatedAt = new Date().toISOString(); // Resets followup timer (FR-010 in 009)

    saveDb(db);
    return lead;
  });
}

export async function updateLeadFollowup(
  leadId: string,
  newStatus: FollowupStatus,
  notes?: string
): Promise<Lead> {
  return mockFetch(() => {
    const session = getSession();
    const db = getDb();
    const lead = db.leads.find((l) => l.id === leadId);
    if (!lead) throw new Error('لید پیدا نشد.');

    // Only exhibitor can change followup status (FR-004 in 009, SC-002)
    if (session?.activeRole === 'rep') {
      throw new Error('ثبت کننده غرفه دسترسی تغییر وضعیت پیگیری را ندارد.');
    }

    lead.followupStatus = newStatus;
    lead.followupStatusUpdatedAt = new Date().toISOString();
    if (notes !== undefined) {
      lead.notes = notes.trim();
    }

    saveDb(db);
    return lead;
  });
}

export async function deleteLead(leadId: string, ownerId: string): Promise<void> {
  return mockFetch(() => {
    const session = getSession();
    const db = getDb();
    const index = db.leads.findIndex((l) => l.id === leadId && l.ownerExhibitorId === ownerId);
    if (index === -1) throw new Error('لید پیدا نشد.');

    if (session?.activeRole === 'rep') {
      throw new Error('ثبت کننده غرفه مجاز به حذف لید نیست.');
    }

    // FR-015 in 010: Deleting a lead does NOT restore free quota!
    db.leads.splice(index, 1);
    saveDb(db);
  });
}

/**
 * Generates CSV content with UTF-8 BOM for Excel export.
 * Excludes soft-locked leads (FR-006 in 010, SC-003).
 */
export async function exportLeadsToExcel(ownerId: string): Promise<string> {
  return mockFetch(() => {
    const session = getSession();
    const db = getDb();

    // Permission check for rep (FR-012 in 008, SC-004)
    if (session?.activeRole === 'rep') {
      const rep = db.representatives.find((r) => r.userId === session.user.id && r.ownerId === ownerId);
      if (!rep?.canViewDashboard) {
        throw new Error('ثبت کننده غرفه بدون دسترسی داشبورد اجازه دریافت خروجی اکسل را ندارد.');
      }
    }

    // Only unlocked leads in Excel (FR-006 in 010)
    const leads = db.leads.filter((l) => l.ownerExhibitorId === ownerId && !l.isLocked);

    const headers = [
      'شناسه لید',
      'نام و نام خانوادگی',
      'شماره موبایل',
      'اولویت',
      'وضعیت پیگیری',
      'ثبت‌کننده غرفه',
      'مکان/غرفه',
      'تاریخ ثبت',
      'یادداشت‌ها',
      'تعداد دفعات اسکن',
    ];

    const badgeLabels: Record<BadgeType, string> = {
      hot: 'داغ',
      warm: 'گرم',
      cold: 'سرد',
    };

    const statusLabels: Record<FollowupStatus, string> = {
      none: 'بدون پیگیری',
      followed_up: 'پیگیری‌شده',
      in_dialogue: 'در روند گفتگو',
      meeting: 'قرار ملاقات',
      lost: 'از دست رفته',
      cancelled: 'انصراف',
    };

    const rows = leads.map((l) => [
      l.id,
      `"${l.leadName.replace(/"/g, '""')}"`,
      l.leadPhone,
      badgeLabels[l.badge],
      statusLabels[l.followupStatus],
      `"${l.collectedByName.replace(/"/g, '""')}"`,
      `"${(l.boothId || l.workspaceId || '-').replace(/"/g, '""')}"`,
      l.createdAt,
      `"${l.notes.replace(/"/g, '""')}"`,
      l.scanHistory.length.toString(),
    ]);

    // UTF-8 BOM (\uFEFF) ensures Excel displays Persian text correctly
    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    return csvContent;
  });
}
