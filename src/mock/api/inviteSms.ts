import { getDb, saveDb } from '../db';
import { EventInviteSmsConfig, SmsLog } from '../types';
import { mockFetch } from '../handlers';
import { getSession } from './auth';

export interface BoothInviteRuleItem {
  boothId: string;
  boothName: string;
  boothCode: string;
  hallId: string;
  hallName: string;
  ownerName: string;
  ownerPhone: string;
  exhibitorId: string;
  hasProQuota: boolean;
  isBoothEnabled: boolean;
  targetHallId: string;
  targetHallName: string;
  templateId: string;
  sentCount: number;
  remainingQuota: number;
  totalQuota: number;
}

export interface EventInviteSmsDetails {
  eventId: string;
  isGlobalActive: boolean;
  templateText: string;
  stats: {
    totalSent: number;
    deliveredCount: number;
    failedCount: number;
    activeBoothsCount: number;
  };
  boothRules: BoothInviteRuleItem[];
  recentLogs: SmsLog[];
}

/**
 * Superadmin API: Get configuration, booth rules, and statistics for Visit Invite SMS of an event
 */
export async function getEventInviteSmsDetails(eventId: string): Promise<EventInviteSmsDetails> {
  return mockFetch(() => {
    const session = getSession();
    if (!session || session.activeRole !== 'superadmin') {
      throw new Error('دسترسی به مدیریت پیامک دعوت فقط برای سوپرادمین مجاز است.');
    }

    const db = getDb();
    if (!db.eventInviteConfigs) {
      db.eventInviteConfigs = {};
    }

    let config = db.eventInviteConfigs[eventId];
    if (!config) {
      config = {
        eventId,
        isGlobalActive: true,
        boothRules: {},
      };
      db.eventInviteConfigs[eventId] = config;
      saveDb(db);
    }

    // Get event halls
    const eventHalls = db.halls.filter((h) => h.eventId === eventId);
    const hallMap = new Map(eventHalls.map((h) => [h.id, h.name]));
    const eventHallIds = new Set(eventHalls.map((h) => h.id));

    // Get booths in this event
    const eventBooths = db.booths.filter((b) => eventHallIds.has(b.hallId));

    // Get invite template
    const inviteTemplate = db.smsTemplates.find((t) => t.type === 'invite') || {
      id: 'tpl-invite',
      type: 'invite' as const,
      title: 'پیامک دعوت به بازدید از غرفه',
      text: 'بازدیدکننده گرامی، غرفه {booth_name} در {hall_name} (کد {booth_code}) مقدم شما را گرامی می‌دارد.',
    };

    // Build booth rules
    const boothRules: BoothInviteRuleItem[] = eventBooths.map((b) => {
      const exhibitorUser = db.users.find(
        (u) => u.phone === b.ownerPhone || (b.ownerCompany && u.companyName === b.ownerCompany)
      );
      const exhibitorId = exhibitorUser?.id || `exh-${b.id}`;

      // Quota & counts calculation
      const purchasedQuota = db.purchases
        .filter((p) => p.exhibitorId === exhibitorId && p.status === 'success')
        .reduce((sum, p) => sum + p.leadsCount, 0);
      const leadsCount = db.leads.filter((l) => l.ownerExhibitorId === exhibitorId).length;
      const totalQuota = purchasedQuota > 0 ? (50 + purchasedQuota) : 50;

      // Sent count from logs or realistic proportion
      const boothSentLogs = db.smsLogs.filter(
        (l) => l.type === 'invite' && (l.exhibitorId === exhibitorId || l.exhibitorName === b.name || l.exhibitorName === b.brandName)
      );
      const sentCount = boothSentLogs.length > 0 ? boothSentLogs.length : Math.min(leadsCount, 24);
      const remainingQuota = Math.max(0, totalQuota - leadsCount);
      const hasProQuota = remainingQuota > 0;

      // Settings check
      const smsSettings = db.smsPanelSettings.find((s) => s.exhibitorId === exhibitorId);
      const customRule = config.boothRules?.[b.id];

      // Default: If customRule specified templateId, use it.
      // If booth-2 (غرفه 102), default to 'tpl-welcome' (matching screenshot).
      // Otherwise, default to empty string so superadmin must select a template before sending (FR-019e).
      const templateId =
        customRule?.templateId !== undefined
          ? customRule.templateId
          : b.id === 'booth-2'
            ? 'tpl-welcome'
            : '';

      const hasValidTemplate = Boolean(templateId && templateId.trim() !== '');

      const isBoothEnabled =
        hasValidTemplate &&
        hasProQuota &&
        (customRule?.enabled !== undefined
          ? customRule.enabled
          : smsSettings?.isVisitInviteEnabled !== undefined
            ? smsSettings.isVisitInviteEnabled
            : b.id === 'booth-2');
      const targetHallId = customRule?.targetHallId || b.hallId;
      const targetHallName = hallMap.get(targetHallId) || hallMap.get(b.hallId) || 'سالن مربوطه';

      return {
        boothId: b.id,
        boothName: b.name || b.brandName || 'غرفه بدون نام',
        boothCode: b.brandName || b.name,
        hallId: b.hallId,
        hallName: hallMap.get(b.hallId) || 'نامشخص',
        ownerName: b.ownerCeoName || exhibitorUser?.name || 'صاحب غرفه',
        ownerPhone: b.ownerPhone || exhibitorUser?.phone || '',
        exhibitorId,
        hasProQuota,
        isBoothEnabled,
        targetHallId,
        targetHallName,
        templateId,
        sentCount,
        remainingQuota,
        totalQuota,
      };
    });

    // Logs for this event
    const eventInviteLogs = db.smsLogs.filter((l) => l.type === 'invite' && l.eventId === eventId);
    const deliveredCount = eventInviteLogs.filter((l) => l.status === 'delivered' || !l.status).length;
    const failedCount = eventInviteLogs.filter((l) => l.status === 'failed').length;

    const activeBoothsCount = boothRules.filter((b) => b.isBoothEnabled && b.hasProQuota).length;

    return {
      eventId,
      isGlobalActive: config.isGlobalActive,
      templateText: inviteTemplate.text,
      stats: {
        totalSent: eventInviteLogs.length,
        deliveredCount,
        failedCount,
        activeBoothsCount,
      },
      boothRules,
      recentLogs: [...eventInviteLogs].reverse(),
    };
  });
}

/**
 * Superadmin API: Toggle global event-wide visit invite SMS
 */
export async function toggleEventInviteSms(eventId: string, isGlobalActive: boolean): Promise<boolean> {
  return mockFetch(() => {
    const session = getSession();
    if (!session || session.activeRole !== 'superadmin') {
      throw new Error('دسترسی فقط برای سوپرادمین مجاز است.');
    }

    const db = getDb();
    if (!db.eventInviteConfigs) {
      db.eventInviteConfigs = {};
    }

    if (!db.eventInviteConfigs[eventId]) {
      db.eventInviteConfigs[eventId] = {
        eventId,
        isGlobalActive,
        boothRules: {},
      };
    } else {
      db.eventInviteConfigs[eventId].isGlobalActive = isGlobalActive;
    }

    if (!db.eventInviteConfigs[eventId].boothRules) {
      db.eventInviteConfigs[eventId].boothRules = {};
    }

    // When global status changes, sync all booths in this event accordingly
    const eventHalls = db.halls.filter((h) => h.eventId === eventId);
    const eventHallIds = new Set(eventHalls.map((h) => h.id));
    const eventBooths = db.booths.filter((b) => eventHallIds.has(b.hallId));

    eventBooths.forEach((b) => {
      const exhibitorUser = db.users.find(
        (u) => u.phone === b.ownerPhone || (b.ownerCompany && u.companyName === b.ownerCompany)
      );
      const exhibitorId = exhibitorUser?.id || `exh-${b.id}`;
      const purchasedQuota = db.purchases
        .filter((p) => p.exhibitorId === exhibitorId && p.status === 'success')
        .reduce((sum, p) => sum + p.leadsCount, 0);
      const leadsCount = db.leads.filter((l) => l.ownerExhibitorId === exhibitorId).length;
      const hasProQuota = purchasedQuota > 0 || leadsCount < 50;

      const rule = db.eventInviteConfigs![eventId].boothRules![b.id] || { targetHallId: b.hallId };
      const currentTemplateId =
        rule.templateId !== undefined
          ? rule.templateId
          : b.id === 'booth-2'
            ? 'tpl-welcome'
            : '';
      // Can only be enabled if global is active, booth has quota, AND booth has template selected (FR-019e)
      rule.enabled = isGlobalActive ? (hasProQuota && Boolean(currentTemplateId && currentTemplateId.trim() !== '')) : false;
      rule.templateId = currentTemplateId;
      db.eventInviteConfigs![eventId].boothRules![b.id] = rule;
    });

    saveDb(db);
    return isGlobalActive;
  });
}

/**
 * Superadmin API: Update booth invite rule (enabled status and target hall)
 */
export async function updateBoothInviteRule(
  eventId: string,
  boothId: string,
  enabled: boolean,
  targetHallId?: string,
  templateId?: string
): Promise<void> {
  return mockFetch(() => {
    const session = getSession();
    if (!session || session.activeRole !== 'superadmin') {
      throw new Error('دسترسی فقط برای سوپرادمین مجاز است.');
    }

    const db = getDb();
    if (!db.eventInviteConfigs) {
      db.eventInviteConfigs = {};
    }

    if (!db.eventInviteConfigs[eventId]) {
      db.eventInviteConfigs[eventId] = {
        eventId,
        isGlobalActive: true,
        boothRules: {},
      };
    }

    if (!db.eventInviteConfigs[eventId].boothRules) {
      db.eventInviteConfigs[eventId].boothRules = {};
    }

    const prevRule = db.eventInviteConfigs[eventId].boothRules![boothId] || {};
    const finalTemplateId = templateId !== undefined ? templateId : prevRule.templateId || '';

    // FR-019e: Cannot enable if template is not selected
    if (enabled && (!finalTemplateId || finalTemplateId.trim() === '')) {
      throw new Error('قالب پیامک انتخاب نشده است. لطفاً ابتدا قالب پیامک را انتخاب کنید.');
    }

    db.eventInviteConfigs[eventId].boothRules![boothId] = {
      ...prevRule,
      enabled,
      targetHallId: targetHallId !== undefined ? targetHallId : prevRule.targetHallId,
      templateId: finalTemplateId,
    };

    // Also sync with exhibitor's settings
    const booth = db.booths.find((b) => b.id === boothId);
    if (booth) {
      const exhibitorUser = db.users.find(
        (u) => u.phone === booth.ownerPhone || (booth.ownerCompany && u.companyName === booth.ownerCompany)
      );
      const exhibitorId = exhibitorUser?.id || `exh-${booth.id}`;
      let settings = db.smsPanelSettings.find((s) => s.exhibitorId === exhibitorId);
      if (!settings) {
        settings = {
          exhibitorId,
          isWelcomeEnabled: false,
          isVisitInviteEnabled: enabled,
          isPanelConnected: false,
        };
        db.smsPanelSettings.push(settings);
      } else {
        settings.isVisitInviteEnabled = enabled;
      }
    }

    saveDb(db);
  });
}

/**
 * Superadmin API: Resend failed / unsent invite SMS for an event (FR-020b)
 */
export async function resendFailedInviteSms(eventId: string): Promise<{ resentCount: number }> {
  return mockFetch(() => {
    const session = getSession();
    if (!session || session.activeRole !== 'superadmin') {
      throw new Error('دسترسی فقط برای سوپرادمین مجاز است.');
    }

    const db = getDb();
    const failedLogs = db.smsLogs.filter((l) => l.type === 'invite' && l.eventId === eventId && l.status === 'failed');

    let resentCount = 0;
    for (const log of failedLogs) {
      log.status = 'delivered';
      log.date = new Date().toISOString();
      resentCount++;
    }

    saveDb(db);
    return { resentCount };
  });
}
