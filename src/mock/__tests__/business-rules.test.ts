import { describe, it, expect, beforeEach } from 'vitest';
import { resetDb, getDb, saveDb } from '../db';
import { sendOtp, verifyOtp, loginWithPassword } from '../api/auth';
import { captureLead, listLeads, exportLeadsToExcel } from '../api/leads';
import { processPackagePurchase } from '../api/packages';
import { deleteRepresentative } from '../api/representatives';
import { updateEvent, deleteEvent, rescheduleEvent } from '../api/events';
import { reactivateExhibitionUser, deactivateExhibitionUser } from '../api/exhibitionUsers';

describe('Rowalead Core Business Rules Tests', () => {
  beforeEach(() => {
    resetDb();
  });

  describe('Feature 010: Free Quota (50 Leads) & Soft Lock', () => {
    it('FR-001 & FR-005: First 50 leads are unlocked, lead 51+ is soft locked with masked phone', async () => {
      const exhibitorId = 'exh-1';
      const db = getDb();
      // exh-1 in initial seed already has 75 leads (leads 1-50 unlocked, 51-75 locked)
      const leads = await listLeads({ ownerExhibitorId: exhibitorId });

      expect(leads.length).toBe(75);

      // Leads 1 to 50 should be unlocked with real details
      const unlockedLead = leads[0];
      expect(unlockedLead.isLocked).toBe(false);
      expect(unlockedLead.leadName).not.toContain('قفل‌شده');
      expect(unlockedLead.leadPhone).not.toContain('********');

      // Lead 51 should be soft-locked
      const lockedLead = leads[50];
      expect(lockedLead.isLocked).toBe(true);
      expect(lockedLead.leadName).toContain('قفل‌شده');
      expect(lockedLead.leadPhone).toContain('********');
    });

    it('FR-006: Excel export excludes soft-locked leads', async () => {
      const exhibitorId = 'exh-1';
      const csv = await exportLeadsToExcel(exhibitorId);

      // The CSV should only include 50 unlocked leads (+ 1 header row = 51 lines)
      const lines = csv.trim().split('\n');
      expect(lines.length).toBe(51); // 1 header + 50 unlocked leads
      expect(csv).not.toContain('********');
    });

    it('FR-008 & FR-009: Purchasing Pro Pack unlocks older locked leads in chronological order', async () => {
      const exhibitorId = 'exh-1';
      // exh-1 has 25 locked leads. Buying a 100-pack should unlock all 25 locked leads!
      const result = await processPackagePurchase(exhibitorId, 'pack-100', true);

      expect(result.purchase.status).toBe('success');
      expect(result.unlockedCount).toBe(25);

      // Verify all leads are now unlocked
      const leads = await listLeads({ ownerExhibitorId: exhibitorId });
      const lockedRemaining = leads.filter((l) => l.isLocked);
      expect(lockedRemaining.length).toBe(0);
    });
  });

  describe('Feature 003: Login Rate Limiting & 10-Minute Lock', () => {
    it('FR-007: 4 wrong OTP codes locks login for 10 minutes', async () => {
      const testPhone = '09121000001';

      // 3 wrong attempts
      for (let i = 0; i < 3; i++) {
        await expect(verifyOtp(testPhone, '99999')).rejects.toThrow();
      }

      // 4th wrong attempt triggers 10 minute lock
      await expect(verifyOtp(testPhone, '99999')).rejects.toThrow('ده دقیقه بعد امتحان کن');

      // Subsequent attempt even with correct code is locked
      await expect(verifyOtp(testPhone, '12345')).rejects.toThrow('ده دقیقه بعد امتحان کن');
    });

    it('FR-006: immediate OTP resend allowed without cooldown', async () => {
      const testPhone = '09121000002';
      await sendOtp(testPhone);

      const res = await sendOtp(testPhone);
      expect(res.success).toBe(true);
      expect(res.timerSeconds).toBe(0);
    });
  });

  describe('Feature 001: Deactivation & 24-Hour Reactivation Security Rule', () => {
    it('FR-013: Reactivation <24h is silent and preserves password', async () => {
      const db = getDb();
      // user-exh-deact-new was deactivated 4 hours ago (< 24h)
      const res = await reactivateExhibitionUser('user-exh-deact-new');
      expect(res.isSilent).toBe(true);
      expect(res.user.requiresPasswordReset).toBeFalsy();
    });

    it('FR-014 & SC-005: Reactivation >24h requires new password and invalidates old password', async () => {
      // user-exh-deact-old was deactivated 30 hours ago (> 24h)
      const res = await reactivateExhibitionUser('user-exh-deact-old');
      expect(res.isSilent).toBe(false);
      expect(res.user.requiresPasswordReset).toBe(true);
      expect(res.user.password).toBeUndefined(); // Old password erased!
    });
  });

  describe('Feature 006: Representative Deletion Constraint', () => {
    it('FR-011 & SC-003: Representative with recorded leads cannot be deleted, only deactivated', async () => {
      const exhibitorId = 'exh-1';
      // rep-1 has recorded data
      await expect(deleteRepresentative('rep-1', exhibitorId)).rejects.toThrow('حذف آن مجاز نیست');
    });
  });

  describe('Feature 005: Event Started Constraints', () => {
    it('FR-006: Started event cannot be updated or deleted', async () => {
      const startedEventId = 'event-tabriz-industry';
      await expect(updateEvent(startedEventId, { title: 'نام جدید' })).rejects.toThrow(
        'ویرایش ایونت پس از شروع ممنوع است'
      );
      await expect(deleteEvent(startedEventId)).rejects.toThrow('حذف ایونت پس از شروع ممنوع است');
    });

    it('FR-008: Emergency reschedule allows moving started event to future', async () => {
      const startedEventId = 'event-tabriz-industry';
      const futureStart = new Date(Date.now() + 10 * 24 * 3600 * 1000).toISOString();
      const futureEnd = new Date(Date.now() + 14 * 24 * 3600 * 1000).toISOString();

      const updated = await rescheduleEvent(startedEventId, futureStart, futureEnd);
      expect(updated.status).toBe('not_started');
    });
  });
});
