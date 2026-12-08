import { getDb, saveDb } from '../db';
import { SmsPanelSettings, SmsTemplate, SmsLog } from '../types';
import { mockFetch } from '../handlers';
import { normalizeDigits } from '../../lib/formatters';
import { getSession } from './auth';

export async function getSmsSettings(exhibitorId: string): Promise<SmsPanelSettings> {
  return mockFetch(() => {
    const db = getDb();
    let settings = db.smsPanelSettings.find((s) => s.exhibitorId === exhibitorId);
    if (!settings) {
      settings = {
        exhibitorId,
        isWelcomeEnabled: false,
        isPanelConnected: false,
      };
      db.smsPanelSettings.push(settings);
      saveDb(db);
    }
    return settings;
  });
}

export async function updateSmsSettings(
  exhibitorId: string,
  data: Partial<Omit<SmsPanelSettings, 'exhibitorId'>>
): Promise<SmsPanelSettings> {
  return mockFetch(() => {
    const db = getDb();
    let settings = db.smsPanelSettings.find((s) => s.exhibitorId === exhibitorId);
    if (!settings) {
      settings = {
        exhibitorId,
        isWelcomeEnabled: Boolean(data.isWelcomeEnabled),
        isVisitInviteEnabled: Boolean(data.isVisitInviteEnabled),
        isPanelConnected: Boolean(data.isPanelConnected),
        panelProvider: data.panelProvider,
        apiKey: data.apiKey,
        senderLine: data.senderLine,
      };
      db.smsPanelSettings.push(settings);
    } else {
      if (data.isWelcomeEnabled !== undefined) settings.isWelcomeEnabled = data.isWelcomeEnabled;
      if (data.isVisitInviteEnabled !== undefined) settings.isVisitInviteEnabled = data.isVisitInviteEnabled;
      if (data.isPanelConnected !== undefined) settings.isPanelConnected = data.isPanelConnected;
      if (data.panelProvider !== undefined) settings.panelProvider = data.panelProvider;
      if (data.apiKey !== undefined) settings.apiKey = data.apiKey;
      if (data.senderLine !== undefined) settings.senderLine = data.senderLine;
    }

    saveDb(db);
    return settings;
  });
}

/**
 * Helper to check whether the SMS dispatch algorithm is running for any event
 */
export function isSmsAlgorithmRunningInternal(db: ReturnType<typeof getDb>): {
  isRunning: boolean;
  activeEvents: string[];
} {
  const activeEvents: string[] = [];
  if (db.eventInviteConfigs) {
    for (const [eventId, config] of Object.entries(db.eventInviteConfigs)) {
      if (config.isGlobalActive) {
        const ev = db.events.find((e) => e.id === eventId);
        activeEvents.push(ev?.title || eventId);
      }
    }
  }
  return {
    isRunning: activeEvents.length > 0,
    activeEvents,
  };
}

/**
 * Superadmin API: Check SMS algorithm execution status
 */
export async function checkSmsAlgorithmStatus(): Promise<{
  isRunning: boolean;
  activeEvents: string[];
}> {
  return mockFetch(() => {
    const db = getDb();
    return isSmsAlgorithmRunningInternal(db);
  });
}

export async function listSmsTemplates(): Promise<SmsTemplate[]> {
  return mockFetch(() => {
    const db = getDb();
    return db.smsTemplates.map((t) => ({
      ...t,
      isActive: t.isActive !== false,
    }));
  });
}

/**
 * Superadmin API: Create new SMS template
 */
export async function createSmsTemplate(data: {
  title: string;
  text: string;
  type: SmsTemplate['type'];
  isActive?: boolean;
}): Promise<SmsTemplate> {
  return mockFetch(() => {
    const session = getSession();
    if (!session || session.activeRole !== 'superadmin') {
      throw new Error('دسترسی به ایجاد قالب پیامک فقط برای سوپرادمین مجاز است.');
    }

    if (!data.title?.trim()) {
      throw new Error('عنوان قالب پیامک الزامی است.');
    }
    if (!data.text?.trim()) {
      throw new Error('متن پیامک الزامی است.');
    }

    const db = getDb();
    const newTemplate: SmsTemplate = {
      id: `tpl-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title: data.title.trim(),
      text: data.text.trim(),
      type: data.type || 'custom',
      isActive: data.isActive !== undefined ? data.isActive : true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    db.smsTemplates.push(newTemplate);
    saveDb(db);
    return newTemplate;
  });
}

/**
 * Superadmin API: Update SMS template text or full fields.
 * If algorithm is running, editing is strictly forbidden!
 */
export async function updateSmsTemplate(
  id: string,
  update: string | Partial<Omit<SmsTemplate, 'id'>>
): Promise<SmsTemplate> {
  return mockFetch(() => {
    const session = getSession();
    if (!session || session.activeRole !== 'superadmin') {
      throw new Error('دسترسی فقط برای سوپرادمین مجاز است.');
    }

    const db = getDb();

    // Check if algorithm is currently running
    const { isRunning, activeEvents } = isSmsAlgorithmRunningInternal(db);
    if (isRunning) {
      throw new Error(
        `الگوریتم ارسال پیامک در حال حاضر در «${activeEvents.join('، ')}» در حال اجراست. امکان ویرایش قالب تا زمان توقف ارسال وجود ندارد.`
      );
    }

    const tpl = db.smsTemplates.find((t) => t.id === id);
    if (!tpl) throw new Error('قالب پیامک یافت نشد.');

    if (typeof update === 'string') {
      tpl.text = update.trim();
    } else {
      if (update.title !== undefined) tpl.title = update.title.trim();
      if (update.text !== undefined) tpl.text = update.text.trim();
      if (update.type !== undefined) tpl.type = update.type;
      if (update.isActive !== undefined) tpl.isActive = update.isActive;
    }

    tpl.updatedAt = new Date().toISOString();
    saveDb(db);
    return tpl;
  });
}

/**
 * Superadmin API: Toggle SMS template active status.
 * If algorithm is running, deactivation/activation is strictly forbidden!
 */
export async function toggleSmsTemplateStatus(id: string, isActive: boolean): Promise<SmsTemplate> {
  return mockFetch(() => {
    const session = getSession();
    if (!session || session.activeRole !== 'superadmin') {
      throw new Error('دسترسی فقط برای سوپرادمین مجاز است.');
    }

    const db = getDb();

    // Check if algorithm is currently running
    const { isRunning, activeEvents } = isSmsAlgorithmRunningInternal(db);
    if (isRunning) {
      throw new Error(
        `الگوریتم ارسال پیامک در حال حاضر در «${activeEvents.join('، ')}» در حال اجراست. امکان تغییر وضعیت یا غیرفعال‌سازی قالب تا زمان توقف ارسال وجود ندارد.`
      );
    }

    const tpl = db.smsTemplates.find((t) => t.id === id);
    if (!tpl) throw new Error('قالب پیامک یافت نشد.');

    tpl.isActive = isActive;
    tpl.updatedAt = new Date().toISOString();
    saveDb(db);
    return tpl;
  });
}

export async function sendManualExhibitorSms(
  exhibitorId: string,
  leadPhone: string,
  customText: string
): Promise<SmsLog> {
  return mockFetch(() => {
    const db = getDb();
    const settings = db.smsPanelSettings.find((s) => s.exhibitorId === exhibitorId);

    // FR-005: Exhibitor must connect their panel first
    if (!settings || !settings.isPanelConnected) {
      throw new Error('اول پنل پیامکت را در تنظیمات وصل کن.');
    }

    if (!customText.trim()) throw new Error('متن پیامک نمی‌تواند خالی باشد.');

    const cleanPhone = normalizeDigits(leadPhone).replace(/\D/g, '');
    const log: SmsLog = {
      id: `sms-${Date.now()}`,
      phone: cleanPhone,
      text: customText.trim(),
      sender: settings.senderLine || 'پنل اختصاصی غرفه',
      date: new Date().toISOString(),
      type: 'manual',
      status: 'delivered',
    };

    db.smsLogs.push(log);
    saveDb(db);
    return log;
  });
}

export async function sendSuperadminReminder(exhibitorPhone: string, exhibitorCompanyName: string): Promise<SmsLog> {
  return mockFetch(() => {
    const db = getDb();
    const tpl = db.smsTemplates.find((t) => t.type === 'reminder') || db.smsTemplates[1];

    const text = tpl.text.replace('{company}', exhibitorCompanyName);
    const cleanPhone = normalizeDigits(exhibitorPhone).replace(/\D/g, '');

    const log: SmsLog = {
      id: `sms-remind-${Date.now()}`,
      phone: cleanPhone,
      text,
      sender: 'مدیریت نمایشگاه روالید',
      date: new Date().toISOString(),
      type: 'reminder',
      status: 'delivered',
    };

    db.smsLogs.push(log);
    saveDb(db);
    return log;
  });
}

export interface ListSmsLogsParams {
  type?: string;
  eventId?: string;
  status?: string;
  search?: string;
}

export async function listSmsLogs(params?: ListSmsLogsParams): Promise<SmsLog[]> {
  return mockFetch(() => {
    const session = getSession();
    if (!session || session.activeRole !== 'superadmin') {
      throw new Error('دسترسی به گزارش ارسال پیامک فقط برای سوپرادمین مجاز است.');
    }

    const db = getDb();
    let logs = db.smsLogs || [];

    if (params) {
      if (params.type && params.type !== 'all') {
        logs = logs.filter((l) => l.type === params.type);
      }
      if (params.eventId && params.eventId !== 'all') {
        logs = logs.filter((l) => l.eventId === params.eventId);
      }
      if (params.status && params.status !== 'all') {
        logs = logs.filter((l) => l.status === params.status);
      }
      if (params.search) {
        const q = normalizeDigits(params.search).replace(/\D/g, '');
        logs = logs.filter((l) => normalizeDigits(l.phone).includes(q));
      }
    }

    return [...logs].reverse();
  });
}
