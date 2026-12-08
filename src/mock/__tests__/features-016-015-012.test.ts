import { describe, it, expect, beforeEach } from 'vitest';
import { resetDb, getDb, saveDb } from '../db';
import {
  listEventAttendees,
  scanOnsiteParticipantQr,
  registerOnsiteParticipant,
} from '../api/attendees';
import { captureLead } from '../api/leads';
import {
  listSmsLogs,
  updateSmsSettings,
  listSmsTemplates,
  createSmsTemplate,
  updateSmsTemplate,
  toggleSmsTemplateStatus,
} from '../api/sms';
import { updateParticipantOptOut } from '../api/participants';
import { getFollowupSettings, updateFollowupSettings, checkFollowupAlerts } from '../api/followup';
import {
  getEventInviteSmsDetails,
  toggleEventInviteSms,
  updateBoothInviteRule,
} from '../api/inviteSms';
import { saveSession } from '../api/auth';
import { User } from '../types';

describe('Features 016, 015 & 012 Recent Changes Tests', () => {
  const superadminUser: User = {
    id: 'user-superadmin',
    phone: '09120000001',
    name: 'مدیر کل سیستم',
    roles: ['superadmin'],
    qrCode: 'QR-ADMIN',
    isProfileComplete: true,
    status: 'active',
    createdAt: new Date().toISOString(),
  };

  beforeEach(() => {
    resetDb();
    saveSession({
      user: superadminUser,
      activeRole: 'superadmin',
      token: 'superadmin-test-token',
    });
  });

  describe('Feature 016: Onsite Registration & Event Attendees List', () => {
    it('FR-003 & SC-001: Superadmin scans participant QR at onsite desk and adds them to attendees list', async () => {
      const eventId = 'event-tabriz-industry'; // started event
      const qrCode = 'CARD-QR-0010'; // part-10

      const result = await scanOnsiteParticipantQr(eventId, qrCode);
      expect(result.isDuplicate).toBe(false);
      expect(result.attendee.participantName).toBe('سارا ابراهیمی');
      expect(result.attendee.source).toBe('onsite_scan');

      // Check attendees list
      const attendees = await listEventAttendees(eventId);
      const found = attendees.find((a) => a.participantUserId === 'part-10');
      expect(found).toBeDefined();
      expect(found?.currentHallName).toBeUndefined(); // Hall is empty until exhibitor scans (FR-007)
    });

    it('FR-005 & SC-002: Scanning same visitor twice returns isDuplicate=true and prevents duplicate records', async () => {
      const eventId = 'event-tabriz-industry';
      const qrCode = 'CARD-QR-0011';

      const first = await scanOnsiteParticipantQr(eventId, qrCode);
      expect(first.isDuplicate).toBe(false);

      const second = await scanOnsiteParticipantQr(eventId, qrCode);
      expect(second.isDuplicate).toBe(true);
      expect(second.message).toContain('قبلاً در لیست حاضران این ایونت ثبت شده است');

      const attendees = await listEventAttendees(eventId);
      const matched = attendees.filter((a) => a.participantUserId === 'part-11');
      expect(matched.length).toBe(1);
    });

    it('FR-004: Superadmin registers unregistered visitor by phone at onsite desk', async () => {
      const eventId = 'event-tabriz-industry';
      const newPhone = '09129998877';

      const res = await registerOnsiteParticipant(eventId, {
        phone: newPhone,
        name: 'کامران',
        family: 'پیروزی',
      });

      expect(res.isDuplicate).toBe(false);
      expect(res.attendee.participantPhone).toBe(newPhone);
      expect(res.attendee.participantName).toBe('کامران پیروزی');
      expect(res.attendee.source).toBe('onsite_register');

      // Verify SMS was sent (FR-004)
      const db = getDb();
      const sms = db.smsLogs.find((s) => s.phone === newPhone);
      expect(sms).toBeDefined();
      expect(sms?.text).toContain('روالید');
    });

    it('FR-016 & User Flow: Unified registration with province, city and binding physical QR card', async () => {
      const eventId = 'event-tabriz-industry';
      const newPhone = '09141112233';
      const cardQr = 'CARD-QR-0050';

      const res = await registerOnsiteParticipant(eventId, {
        phone: newPhone,
        name: 'مجید',
        family: 'رستگار',
        provinceId: 'east-azarbaijan',
        city: 'تبریز',
        qrCode: cardQr,
      });

      expect(res.isDuplicate).toBe(false);
      expect(res.attendee.participantPhone).toBe(newPhone);
      expect(res.attendee.qrCode).toBe(cardQr);

      // Verify user entity has province, city and bound QR
      const db = getDb();
      const user = db.users.find((u) => u.phone === newPhone);
      expect(user).toBeDefined();
      expect(user?.provinceId).toBe('east-azarbaijan');
      expect(user?.city).toBe('تبریز');
      expect(user?.qrCode).toBe(cardQr);
      expect(user?.isProfileComplete).toBe(true);

      // Verify physical card was marked as registered
      const card = db.physicalCards.find((c) => c.qrCode === cardQr);
      if (card) {
        expect(card.isRegistered).toBe(true);
      }
    });

    it('FR-006 & SC-003: Onsite check-in / scan for non-started event is rejected', async () => {
      const db = getDb();
      const notStartedEvent = db.events.find((e) => e.status === 'not_started');
      expect(notStartedEvent).toBeDefined();

      await expect(
        scanOnsiteParticipantQr(notStartedEvent!.id, 'CARD-QR-0001')
      ).rejects.toThrow('فقط در زمان برگزاری ایونت (شروع‌شده) امکان‌پذیر است');
    });

    it('FR-012 & SC-007: Visitor scanned only by exhibitor at booth is automatically added to attendees list', async () => {
      const eventId = 'event-tabriz-industry';
      const boothId = 'booth-1'; // in hall-1
      const visitorQr = 'CARD-QR-0015'; // part-15, not yet in attendees

      // Verify visitor is not in attendees list initially
      let attendees = await listEventAttendees(eventId);
      expect(attendees.some((a) => a.participantUserId === 'part-15')).toBe(false);

      // Exhibitor captures lead
      const leadResult = await captureLead('exh-1', {
        boothId,
        qrCode: visitorQr,
        badge: 'hot',
      });
      expect(leadResult.lead).toBeDefined();

      // Verify visitor was auto-added to attendees list! (FR-012)
      attendees = await listEventAttendees(eventId);
      const autoAdded = attendees.find((a) => a.participantUserId === 'part-15');
      expect(autoAdded).toBeDefined();
      expect(autoAdded?.source).toBe('exhibitor_scan');
      expect(autoAdded?.currentHallName).toBe('سالن امیرکبیر');
    });

    it('FR-013 & SC-006: Non-superadmin cannot access event attendees list', async () => {
      // Switch session to exhibitor
      saveSession({
        user: {
          id: 'exh-1',
          phone: '09121110001',
          name: 'علی اکبری',
          roles: ['exhibitor'],
          qrCode: 'QR-EXH-1',
          isProfileComplete: true,
          status: 'active',
          createdAt: '',
        },
        activeRole: 'exhibitor',
        token: 'exhibitor-token',
      });

      await expect(listEventAttendees('event-tabriz-industry')).rejects.toThrow(
        'دسترسی به لیست حاضران نمایشگاه فقط برای سوپرادمین مجاز است'
      );
    });
  });

  describe('Feature 015: Booth Visit Invite SMS', () => {
    it('FR-003 to FR-005: Visitor current hall updates when scanned by exhibitor in different halls', async () => {
      const eventId = 'event-tabriz-industry';
      const visitorQr = 'CARD-QR-0020'; // part-20

      // Step 1: booth-1 in hall-1 scans visitor
      await captureLead('exh-1', {
        boothId: 'booth-1',
        qrCode: visitorQr,
        badge: 'warm',
      });

      let attendees = await listEventAttendees(eventId);
      let visitor = attendees.find((a) => a.participantUserId === 'part-20');
      expect(visitor?.currentHallName).toBe('سالن امیرکبیر');

      // Step 2: booth-2 in hall-2 scans visitor
      // In seed, booth-2 has hallId: 'hall-2' (سالن پروین اعتصامی)
      await captureLead('exh-2', {
        boothId: 'booth-2',
        qrCode: visitorQr,
        badge: 'hot',
      });

      attendees = await listEventAttendees(eventId);
      visitor = attendees.find((a) => a.participantUserId === 'part-20');
      // Hall updated to hall-2! (FR-005)
      expect(visitor?.currentHallName).toBe('سالن پروین اعتصامی');
    });

    it('FR-008 & FR-009: Active booth in same hall with toggle ON sends visit invite SMS (max 1 per visitor)', async () => {
      const eventId = 'event-tabriz-industry';
      const db = getDb();

      // booth-11 and booth-1 are both in hall-1 (سالن امیرکبیر)
      // booth-11 owner is exh-11
      await updateSmsSettings('exh-11', { isVisitInviteEnabled: true });

      // Visitor (part-18) is scanned by booth-1 (also in hall-1)
      const visitorQr = 'CARD-QR-0018';
      await captureLead('exh-1', {
        boothId: 'booth-1',
        qrCode: visitorQr,
        badge: 'cold',
      });

      // Verify booth-11 sent an invite SMS to part-18
      const part18 = db.users.find((u) => u.id === 'part-18');
      expect(part18).toBeDefined();

      const updatedDb = getDb();
      const inviteSms = updatedDb.smsLogs.filter(
        (s) => s.type === 'invite' && s.phone === part18!.phone
      );
      expect(inviteSms.length).toBe(1);
      expect(inviteSms[0].exhibitorName).toBe('غرفه 111');
      expect(inviteSms[0].text).toContain('سالن امیرکبیر');

      // Scanning again should NOT duplicate the invite SMS (FR-009)
      await captureLead('exh-1', {
        boothId: 'booth-1',
        qrCode: visitorQr,
        badge: 'hot',
      });

      const updatedDb2 = getDb();
      const inviteSms2 = updatedDb2.smsLogs.filter(
        (s) => s.type === 'invite' && s.phone === part18!.phone
      );
      expect(inviteSms2.length).toBe(1);
    });

    it('FR-014: Visitor with optOutVisitInviteSms=true does NOT receive any invite SMS', async () => {
      const visitorQr = 'CARD-QR-0019'; // part-19
      await updateParticipantOptOut('part-19', true); // Opt out

      await updateSmsSettings('exh-11', { isVisitInviteEnabled: true });

      await captureLead('exh-1', {
        boothId: 'booth-1',
        qrCode: visitorQr,
        badge: 'warm',
      });

      const db = getDb();
      const part19 = db.users.find((u) => u.id === 'part-19');
      const inviteSms = db.smsLogs.filter(
        (s) => s.type === 'invite' && s.phone === part19!.phone
      );
      expect(inviteSms.length).toBe(0);
    });

    it('FR-019, FR-019c, FR-019d & FR-019e: Superadmin manages invite SMS, enforces template requirement before enabling', async () => {
      const eventId = 'event-tabriz-industry';
      const initialDetails = await getEventInviteSmsDetails(eventId);
      expect(initialDetails.isGlobalActive).toBe(true);

      // FR-019e: Attempting to enable sending for a booth without template throws an error
      await expect(
        updateBoothInviteRule(eventId, 'booth-3', true, 'hall-3', '')
      ).rejects.toThrow('قالب پیامک');

      // Enabling booth with valid template succeeds
      await updateBoothInviteRule(eventId, 'booth-3', true, 'hall-3', 'tpl-invite');
      const updatedAfterSet = await getEventInviteSmsDetails(eventId);
      const booth3 = updatedAfterSet.boothRules.find((b) => b.boothId === 'booth-3');
      expect(booth3?.isBoothEnabled).toBe(true);
      expect(booth3?.templateId).toBe('tpl-invite');

      // Toggle global off disables all booths
      await toggleEventInviteSms(eventId, false);
      const offDetails = await getEventInviteSmsDetails(eventId);
      expect(offDetails.isGlobalActive).toBe(false);
      expect(offDetails.boothRules.every((b) => !b.isBoothEnabled)).toBe(true);

      // Toggle global back on enables booths with quota AND template
      await toggleEventInviteSms(eventId, true);
      const onDetails = await getEventInviteSmsDetails(eventId);
      expect(onDetails.isGlobalActive).toBe(true);
      const onBooths = onDetails.boothRules.filter((b) => b.isBoothEnabled);
      // Both booth-3 (which we set tpl-invite for) and booth-2 (seeded with template) are enabled
      expect(onBooths.some((b) => b.boothId === 'booth-3')).toBe(true);
      expect(onBooths.some((b) => b.boothId === 'booth-2')).toBe(true);

      // Stopping specific booth
      await updateBoothInviteRule(eventId, 'booth-3', false, 'hall-2', 'tpl-invite');
      const stoppedDetails = await getEventInviteSmsDetails(eventId);
      const stoppedBooth3 = stoppedDetails.boothRules.find((b) => b.boothId === 'booth-3');
      expect(stoppedBooth3?.isBoothEnabled).toBe(false);
      expect(stoppedBooth3?.targetHallId).toBe('hall-2');
    });
  });

  describe('Feature 012: SMS Logs Report (FR-010)', () => {
    it('FR-010: Superadmin retrieves filtered SMS logs with all types and statuses', async () => {
      const allLogs = await listSmsLogs();
      expect(allLogs.length).toBeGreaterThanOrEqual(7);

      // Filter by type 'invite'
      const inviteLogs = await listSmsLogs({ type: 'invite' });
      expect(inviteLogs.every((l) => l.type === 'invite')).toBe(true);

      // Filter by status 'delivered'
      const deliveredLogs = await listSmsLogs({ status: 'delivered' });
      expect(deliveredLogs.every((l) => l.status === 'delivered')).toBe(true);

      // Recipient phone is visible
      expect(deliveredLogs[0].phone).toBeTruthy();
    });

    it('SC-005: Non-superadmin cannot access SMS logs report', async () => {
      saveSession({
        user: {
          id: 'exh-1',
          phone: '09121110001',
          name: 'غرفه‌دار',
          roles: ['exhibitor'],
          qrCode: 'QR-EXH-1',
          isProfileComplete: true,
          status: 'active',
          createdAt: '',
        },
        activeRole: 'exhibitor',
        token: 'exhibitor-token',
      });

      await expect(listSmsLogs()).rejects.toThrow(
        'دسترسی به گزارش ارسال پیامک فقط برای سوپرادمین مجاز است'
      );
    });

    it('FR-009 & User Flow: Create template, and prevent editing/deactivation while algorithm is running', async () => {
      // 1. Create a new template
      const newTpl = await createSmsTemplate({
        title: 'قالب جشنواره پاییزه',
        type: 'invite',
        text: 'دیدار از غرفه {booth_name} در {hall_name} با هدایای نفیس.',
        isActive: true,
      });

      expect(newTpl.id).toBeDefined();
      expect(newTpl.title).toBe('قالب جشنواره پاییزه');
      expect(newTpl.isActive).toBe(true);

      const all = await listSmsTemplates();
      expect(all.some((t) => t.id === newTpl.id)).toBe(true);

      // 2. Algorithm is running in event-tabriz-industry (isGlobalActive: true)
      // Attempting to edit or deactivate must be blocked
      await expect(
        updateSmsTemplate(newTpl.id, { title: 'عنوان جدید' })
      ).rejects.toThrow('الگوریتم ارسال پیامک در حال حاضر');

      await expect(
        toggleSmsTemplateStatus(newTpl.id, false)
      ).rejects.toThrow('الگوریتم ارسال پیامک در حال حاضر');

      // 3. Stop the algorithm globally
      await toggleEventInviteSms('event-tabriz-industry', false);

      // 4. Now editing and deactivation must succeed!
      const updated = await updateSmsTemplate(newTpl.id, {
        title: 'قالب جشنواره پاییزه ویرایش‌شده',
        text: 'دیدار از غرفه {booth_name} در {hall_name} با تخفیف ویژه.',
      });
      expect(updated.title).toBe('قالب جشنواره پاییزه ویرایش‌شده');

      const deactivated = await toggleSmsTemplateStatus(newTpl.id, false);
      expect(deactivated.isActive).toBe(false);

      const listAfterDeactivate = await listSmsTemplates();
      const found = listAfterDeactivate.find((t) => t.id === newTpl.id);
      expect(found?.isActive).toBe(false);
    });
  });

  describe('Feature 009: Followup Deadline Units (Hours / Days) & Empty Handling', () => {
    it('FR-005b: Deadlines can be configured in Days or Hours and convert to hours properly', async () => {
      const exhibitorId = 'exh-1';

      // Set hot to 2 days (=48h), warm to 36 hours, cold to 3 days (=72h)
      const settings = await updateFollowupSettings(exhibitorId, {
        hotValue: 2,
        hotUnit: 'day',
        warmValue: 36,
        warmUnit: 'hour',
        coldValue: 3,
        coldUnit: 'day',
        isAlertEnabled: true,
      });

      expect(settings.hotValue).toBe(2);
      expect(settings.hotUnit).toBe('day');
      expect(settings.hotHours).toBe(48);

      expect(settings.warmValue).toBe(36);
      expect(settings.warmUnit).toBe('hour');
      expect(settings.warmHours).toBe(36);

      expect(settings.coldValue).toBe(3);
      expect(settings.coldUnit).toBe('day');
      expect(settings.coldHours).toBe(72);
    });

    it('FR-009: Emptying a badge deadline leaves it undefined and disables alert for that badge', async () => {
      const exhibitorId = 'exh-1';

      // Empty hot badge deadline, keep warm at 12 hours
      const settings = await updateFollowupSettings(exhibitorId, {
        hotValue: undefined,
        warmValue: 12,
        warmUnit: 'hour',
        isAlertEnabled: true,
      });

      expect(settings.hotValue).toBeUndefined();
      expect(settings.hotHours).toBeUndefined();

      // Check alerts: leads with badge 'hot' will never produce an alert
      const alerts = await checkFollowupAlerts(exhibitorId);
      expect(alerts.every((a) => a.badge !== 'hot')).toBe(true);
    });
  });
});
