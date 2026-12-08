import { getDb, saveDb } from '../db';
import { FollowupSettings } from '../types';
import { mockFetch } from '../handlers';

export async function getFollowupSettings(exhibitorId: string): Promise<FollowupSettings> {
  return mockFetch(() => {
    const db = getDb();
    let settings = db.followupSettings.find((s) => s.exhibitorId === exhibitorId);
    if (!settings) {
      settings = {
        exhibitorId,
        hotValue: 12,
        hotUnit: 'hour',
        warmValue: 24,
        warmUnit: 'hour',
        coldValue: 48,
        coldUnit: 'hour',
        hotHours: 12,
        warmHours: 24,
        coldHours: 48,
        isAlertEnabled: true,
      };
      db.followupSettings.push(settings);
      saveDb(db);
    } else {
      // Ensure unit and value fields are populated for legacy entries
      if (settings.hotValue === undefined && settings.hotHours !== undefined) {
        settings.hotValue = settings.hotHours;
        settings.hotUnit = 'hour';
      }
      if (settings.warmValue === undefined && settings.warmHours !== undefined) {
        settings.warmValue = settings.warmHours;
        settings.warmUnit = 'hour';
      }
      if (settings.coldValue === undefined && settings.coldHours !== undefined) {
        settings.coldValue = settings.coldHours;
        settings.coldUnit = 'hour';
      }
    }
    return settings;
  });
}

export async function updateFollowupSettings(
  exhibitorId: string,
  data: Partial<Omit<FollowupSettings, 'exhibitorId'>>
): Promise<FollowupSettings> {
  return mockFetch(() => {
    const db = getDb();
    let settings = db.followupSettings.find((s) => s.exhibitorId === exhibitorId);

    const calculateHours = (val: number | undefined, unit: 'hour' | 'day' | undefined) => {
      if (val === undefined || val === null || isNaN(val) || val <= 0) return undefined;
      return unit === 'day' ? val * 24 : val;
    };

    if (!settings) {
      const hotUnit = data.hotUnit || 'hour';
      const warmUnit = data.warmUnit || 'hour';
      const coldUnit = data.coldUnit || 'hour';
      settings = {
        exhibitorId,
        hotValue: data.hotValue,
        hotUnit,
        warmValue: data.warmValue,
        warmUnit,
        coldValue: data.coldValue,
        coldUnit,
        hotHours: calculateHours(data.hotValue, hotUnit) ?? data.hotHours,
        warmHours: calculateHours(data.warmValue, warmUnit) ?? data.warmHours,
        coldHours: calculateHours(data.coldValue, coldUnit) ?? data.coldHours,
        isAlertEnabled: data.isAlertEnabled ?? false,
      };
      db.followupSettings.push(settings);
    } else {
      if ('hotValue' in data) settings.hotValue = data.hotValue;
      if ('hotUnit' in data) settings.hotUnit = data.hotUnit;
      if ('warmValue' in data) settings.warmValue = data.warmValue;
      if ('warmUnit' in data) settings.warmUnit = data.warmUnit;
      if ('coldValue' in data) settings.coldValue = data.coldValue;
      if ('coldUnit' in data) settings.coldUnit = data.coldUnit;

      // Recompute hours based on value and unit
      if ('hotValue' in data || 'hotUnit' in data) {
        settings.hotHours = calculateHours(settings.hotValue, settings.hotUnit);
      } else if (data.hotHours !== undefined) {
        settings.hotHours = Number(data.hotHours);
      }

      if ('warmValue' in data || 'warmUnit' in data) {
        settings.warmHours = calculateHours(settings.warmValue, settings.warmUnit);
      } else if (data.warmHours !== undefined) {
        settings.warmHours = Number(data.warmHours);
      }

      if ('coldValue' in data || 'coldUnit' in data) {
        settings.coldHours = calculateHours(settings.coldValue, settings.coldUnit);
      } else if (data.coldHours !== undefined) {
        settings.coldHours = Number(data.coldHours);
      }

      if (data.isAlertEnabled !== undefined) {
        settings.isAlertEnabled = Boolean(data.isAlertEnabled);
      }
    }

    saveDb(db);
    return settings;
  });
}

export interface FollowupAlertItem {
  leadId: string;
  leadName: string;
  badge: 'hot' | 'warm' | 'cold';
  hoursRemaining: number; // e.g. 1.5 hours left
  deadlineIso: string;
}

/**
 * Checks which leads currently qualify for the 2-hour before expiration in-app alert (FR-008 in 009).
 */
export async function checkFollowupAlerts(exhibitorId: string): Promise<FollowupAlertItem[]> {
  return mockFetch(() => {
    const db = getDb();
    const settings = db.followupSettings.find((s) => s.exhibitorId === exhibitorId);

    // If alerts disabled or no settings -> return empty (FR-009)
    if (!settings || !settings.isAlertEnabled) {
      return [];
    }

    const now = Date.now();
    const alerts: FollowupAlertItem[] = [];

    // Only leads with followupStatus === 'none' (FR-012)
    const pendingLeads = db.leads.filter(
      (l) => l.ownerExhibitorId === exhibitorId && l.followupStatus === 'none'
    );

    pendingLeads.forEach((l) => {
      let maxHours: number | undefined = undefined;
      if (l.badge === 'hot') maxHours = settings.hotHours;
      if (l.badge === 'warm') maxHours = settings.warmHours;
      if (l.badge === 'cold') maxHours = settings.coldHours;

      if (!maxHours || maxHours <= 0) return;

      const badgeTime = new Date(l.badgeUpdatedAt || l.createdAt).getTime();
      const deadline = badgeTime + maxHours * 3600 * 1000;
      const msRemaining = deadline - now;
      const hoursRemaining = msRemaining / (3600 * 1000);

      // Alert condition: between 0 and 2 hours remaining (FR-008)
      if (hoursRemaining > 0 && hoursRemaining <= 2) {
        alerts.push({
          leadId: l.id,
          leadName: l.leadName,
          badge: l.badge,
          hoursRemaining: Math.round(hoursRemaining * 10) / 10,
          deadlineIso: new Date(deadline).toISOString(),
        });
      }
    });

    return alerts;
  });
}
