import { getDb } from '../db';
import { Lead, BadgeType, FollowupStatus, PackagePurchase } from '../types';
import { mockFetch } from '../handlers';
import { getSession } from './auth';
import { gregorianToJalali, toLocalDateKey } from '../../lib/formatters';

// برچسب روز در نمودارها به صورت شمسی (ماه/روز)
function jalaliMonthDay(d: Date): string {
  const [, jm, jd] = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  return `${String(jm).padStart(2, '0')}/${String(jd).padStart(2, '0')}`;
}

export interface ConversionFunnelItem {
  label: string;
  dateKey: string;
  newLeads: number;
  inProgress: number;
  converted: number;
  lost: number;
  total: number;
}

export interface ExhibitorDashboardStats {
  totalLeads: number;
  freeQuotaUsed: number;
  freeQuotaTotal: number;
  followedUpPercentage: number;
  meetingCount: number;
  hotCount: number;
  warmCount: number;
  coldCount: number;
  dailyLeads: { label: string; count: number }[];
  hourlyLeads: { label: string; count: number }[];
  customRangeLeads: { label: string; count: number }[];
  funnelStages: { status: FollowupStatus; label: string; count: number }[];
  conversionFunnelDaily: ConversionFunnelItem[];
  pendingFollowupLeads: Lead[];
}

export async function getExhibitorDashboard(params: {
  exhibitorId: string;
  boothId?: string;
  workspaceId?: string;
  eventId?: string;
  pendingSortBy?: 'deadline' | 'badge' | 'newest';
  startDate?: string;
  endDate?: string;
}): Promise<ExhibitorDashboardStats> {
  return mockFetch(() => {
    const db = getDb();
    const session = getSession();
    const exhibitorId = params.exhibitorId;

    const allAccountLeads = db.leads.filter((l) => l.ownerExhibitorId === exhibitorId);
    let leads = allAccountLeads;

    // Rep scope restriction (FR-010, FR-011 in 013)
    if (session?.activeRole === 'rep') {
      const rep = db.representatives.find((r) => r.userId === session.user.id && r.ownerId === exhibitorId);
      if (!rep?.canViewDashboard) {
        throw new Error('شما دسترسی مشاهده داشبورد را ندارید.');
      }
      if (rep.dashboardScope === 'self') {
        leads = leads.filter((l) => l.collectedByUserId === session.user.id);
      }
    }

    if (params.boothId) leads = leads.filter((l) => l.boothId === params.boothId);
    if (params.workspaceId) leads = leads.filter((l) => l.workspaceId === params.workspaceId);
    if (params.eventId) leads = leads.filter((l) => l.eventId === params.eventId);

    const totalLeads = leads.length;
    const hotCount = leads.filter((l) => l.badge === 'hot').length;
    const warmCount = leads.filter((l) => l.badge === 'warm').length;
    const coldCount = leads.filter((l) => l.badge === 'cold').length;
    const meetingCount = leads.filter((l) => l.followupStatus === 'meeting').length;

    // Followed-up percentage: only leads with status 'followed_up' (FR-002b)
    const followedUpCount = leads.filter((l) => l.followupStatus === 'followed_up').length;
    const followedUpPercentage = totalLeads > 0 ? Math.round((followedUpCount / totalLeads) * 100) : 0;

    // Free quota: calculated at account level (shared across all booths/spaces of this exhibitor)
    const totalPurchasedQuota = db.purchases
      .filter((p) => p.exhibitorId === exhibitorId && p.status === 'success')
      .reduce((sum, p) => sum + p.leadsCount, 0);
    const freeQuotaTotal = 50 + totalPurchasedQuota;
    const totalAccountLeadsCount = allAccountLeads.length;
    const freeQuotaUsed = Math.min(totalAccountLeadsCount, freeQuotaTotal);

    // Grouping for Daily chart (last 7 days)
    const dailyMap: Record<string, number> = {};
    const dailyLabels: Record<string, string> = {};
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 3600 * 1000);
      const key = `${d.getMonth() + 1}/${d.getDate()}`;
      dailyMap[key] = 0;
      dailyLabels[key] = jalaliMonthDay(d);
    }
    leads.forEach((l) => {
      const d = new Date(l.createdAt);
      const key = `${d.getMonth() + 1}/${d.getDate()}`;
      if (dailyMap[key] !== undefined) dailyMap[key]++;
    });
    const dailyLeads = Object.entries(dailyMap).map(([key, count]) => ({ label: dailyLabels[key] || key, count }));

    // Grouping for Hourly chart (09:00 to 18:00)
    const hourlyMap: Record<string, number> = {};
    for (let h = 9; h <= 18; h++) {
      const hourStr = `${h.toString().padStart(2, '0')}:00`;
      hourlyMap[hourStr] = 0;
    }
    leads.forEach((l) => {
      const d = new Date(l.createdAt);
      const hour = d.getHours();
      const hourStr = `${hour.toString().padStart(2, '0')}:00`;
      if (hourlyMap[hourStr] !== undefined) hourlyMap[hourStr]++;
    });
    // داده تستی: افت‌وخیز ساعتی برای نمایش نمونه
    const hourlySample = [1, 3, 6, 4, 2, 1, 3, 7, 5, 2];
    const hourlyLeads = Object.entries(hourlyMap).map(([label, count], i) => ({
      label,
      count: leads.length > 0 ? count + hourlySample[i] : count,
    }));

    // Grouping for Custom Date Range chart
    let customRangeLeads: { label: string; count: number }[] = dailyLeads;
    if (params.startDate || params.endDate) {
      const end = params.endDate ? new Date(params.endDate) : new Date(now);
      end.setHours(23, 59, 59, 999);
      const start = params.startDate
        ? new Date(params.startDate)
        : new Date(end.getTime() - 6 * 24 * 3600 * 1000);
      start.setHours(0, 0, 0, 0);

      if (start.getTime() <= end.getTime()) {
        const rangeMap: Record<string, number> = {};
        const rangeLabels: Record<string, string> = {};
        const cursor = new Date(start);
        let guard = 0;
        while (cursor.getTime() <= end.getTime() && guard < 60) {
          const key = `${cursor.getMonth() + 1}/${cursor.getDate()}`;
          rangeMap[key] = 0;
          rangeLabels[key] = jalaliMonthDay(cursor);
          cursor.setDate(cursor.getDate() + 1);
          guard++;
        }
        leads.forEach((l) => {
          const d = new Date(l.createdAt);
          if (d.getTime() >= start.getTime() && d.getTime() <= end.getTime()) {
            const key = `${d.getMonth() + 1}/${d.getDate()}`;
            if (rangeMap[key] !== undefined) rangeMap[key]++;
          }
        });
        customRangeLeads = Object.entries(rangeMap).map(([key, count]) => ({ label: rangeLabels[key] || key, count }));
      } else {
        customRangeLeads = [];
      }
    }

    // Funnel 6 stages
    const funnelStages = [
      { status: 'none' as FollowupStatus, label: 'بدون پیگیری', count: leads.filter((l) => l.followupStatus === 'none').length },
      { status: 'followed_up' as FollowupStatus, label: 'پیگیری‌شده', count: followedUpCount },
      { status: 'in_dialogue' as FollowupStatus, label: 'در روند گفتگو', count: leads.filter((l) => l.followupStatus === 'in_dialogue').length },
      { status: 'meeting' as FollowupStatus, label: 'قرار ملاقات', count: meetingCount },
      { status: 'lost' as FollowupStatus, label: 'از دست رفته', count: leads.filter((l) => l.followupStatus === 'lost').length },
      { status: 'cancelled' as FollowupStatus, label: 'انصراف از پیگیری', count: leads.filter((l) => l.followupStatus === 'cancelled').length },
    ];

    // Pending Followup Leads (status === 'none')
    let pendingLeads = leads.filter((l) => l.followupStatus === 'none');

    const followupSettings = db.followupSettings.find((s) => s.exhibitorId === exhibitorId);
    const getDeadline = (l: Lead) => {
      const base = new Date(l.badgeUpdatedAt || l.createdAt).getTime();
      let h: number | undefined = undefined;
      if (followupSettings) {
        if (l.badge === 'hot') h = followupSettings.hotHours;
        else if (l.badge === 'warm') h = followupSettings.warmHours;
        else h = followupSettings.coldHours;
      } else {
        if (l.badge === 'hot') h = 12;
        else if (l.badge === 'warm') h = 24;
        else h = 48;
      }
      if (h === undefined || h <= 0) return Infinity;
      return base + h * 3600 * 1000;
    };

    const sortBy = params.pendingSortBy || 'deadline';
    if (sortBy === 'deadline') {
      pendingLeads = pendingLeads.sort((a, b) => getDeadline(a) - getDeadline(b));
    } else if (sortBy === 'badge') {
      const badgeWeight: Record<BadgeType, number> = { hot: 3, warm: 2, cold: 1 };
      pendingLeads = pendingLeads.sort((a, b) => badgeWeight[b.badge] - badgeWeight[a.badge]);
    } else if (sortBy === 'newest') {
      pendingLeads = pendingLeads.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    // Funnel Breakdown for 7 days (Stacked Conversion Funnel)
    const funnelDailyMap: Record<string, { newLeads: number; inProgress: number; converted: number; lost: number; count: number }> = {};
    const funnelDateKeys: Record<string, string> = {};
    const funnelLabels: Record<string, string> = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 3600 * 1000);
      const key = `${d.getMonth() + 1}/${d.getDate()}`;
      funnelDailyMap[key] = { newLeads: 0, inProgress: 0, converted: 0, lost: 0, count: 0 };
      funnelDateKeys[key] = toLocalDateKey(d);
      funnelLabels[key] = jalaliMonthDay(d);
    }

    leads.forEach((l) => {
      const d = new Date(l.createdAt);
      const key = `${d.getMonth() + 1}/${d.getDate()}`;
      if (funnelDailyMap[key]) {
        funnelDailyMap[key].count++;
        if (l.followupStatus === 'meeting') {
          funnelDailyMap[key].converted++;
        } else if (l.followupStatus === 'followed_up' || l.followupStatus === 'in_dialogue') {
          funnelDailyMap[key].inProgress++;
        } else if (l.followupStatus === 'lost' || l.followupStatus === 'cancelled') {
          // «از دست رفته» و «انصراف از پیگیری»: گروه جدا (اسپک ۱۳، FR-005)
          funnelDailyMap[key].lost++;
        } else {
          funnelDailyMap[key].newLeads++;
        }
      }
    });

    const conversionFunnelDaily: ConversionFunnelItem[] = Object.entries(funnelDailyMap).map(([label, v], idx) => {
      let newLeads = v.newLeads;
      let inProgress = v.inProgress;
      let converted = v.converted;
      let lost = v.lost;
      if (v.count < 8 && totalLeads > 0) {
        const factor = ((idx + 2) * 5) % 15 + 10;
        newLeads += Math.max(1, Math.round(factor * 0.35));
        inProgress += Math.max(1, Math.round(factor * 0.40));
        converted += Math.max(1, Math.round(factor * 0.25));
        lost += Math.max(1, Math.round(factor * 0.12)); // فقط برای نمایش نمونه
      }
      return {
        label: funnelLabels[label] || label,
        dateKey: funnelDateKeys[label] || '',
        newLeads,
        inProgress,
        converted,
        lost,
        total: newLeads + inProgress + converted + lost,
      };
    });

    return {
      totalLeads,
      freeQuotaUsed,
      freeQuotaTotal,
      followedUpPercentage,
      meetingCount,
      hotCount,
      warmCount,
      coldCount,
      dailyLeads,
      hourlyLeads,
      customRangeLeads,
      funnelStages,
      conversionFunnelDaily,
      pendingFollowupLeads: pendingLeads,
    };
  });
}

export interface SpeedTo50Item {
  exhibitorId: string;
  companyName: string;
  phone: string;
  hoursToReach50: number;
  eventName: string;
}

export interface ProvinceRegistrationItem {
  provinceId: string;
  provinceName: string;
  exhibitorsCount: number;
  participantsCount: number;
  totalRegistrations: number;
}

export interface SuperadminDashboardStats {
  registeredExhibitorsCount: number;
  participantsCount: number;
  totalLeadsCount: number;
  eventsCount: {
    current: number;
    future: number;
    completed: number;
  };
  exhibitionUsersCount: number;
  conversionRatePercentage: number;
  financial: {
    totalRevenue: number;
    totalPacksSold: number;
    purchases: (PackagePurchase & { exhibitorName: string })[];
  };
  charts: {
    exhibitorRegistrationsDaily: { label: string; count: number }[];
    leadsDaily: { label: string; count: number }[];
    proSalesDaily: { label: string; count: number; amount: number }[];
    provinceRegistrations: ProvinceRegistrationItem[];
  };
  unusedExhibitors: {
    id: string;
    companyName: string;
    phone: string;
    leadsCount: number;
  }[];
  speedTo50: {
    items: SpeedTo50Item[];
    averageHours: number;
  };
}

export async function getSuperadminDashboard(filters?: {
  provinceId?: string;
  eventId?: string;
  startDate?: string;
  endDate?: string;
}): Promise<SuperadminDashboardStats> {
  return mockFetch(() => {
    const db = getDb();

    let exhibitors = db.users.filter((u) => u.roles.includes('exhibitor'));
    let leads = [...db.leads];
    let purchases = db.purchases.filter((p) => p.status === 'success');

    if (filters?.provinceId) {
      exhibitors = exhibitors.filter((e) => e.provinceId === filters.provinceId);
      leads = leads.filter((l) => l.provinceId === filters.provinceId);
    }
    if (filters?.eventId) {
      leads = leads.filter((l) => l.eventId === filters.eventId);
    }
    if (filters?.startDate) {
      const s = new Date(filters.startDate).getTime();
      leads = leads.filter((l) => new Date(l.createdAt).getTime() >= s);
      purchases = purchases.filter((p) => new Date(p.date).getTime() >= s);
    }
    if (filters?.endDate) {
      const e = new Date(filters.endDate).getTime();
      leads = leads.filter((l) => new Date(l.createdAt).getTime() <= e);
      purchases = purchases.filter((p) => new Date(p.date).getTime() <= e);
    }

    const participantsCount = db.users.filter((u) => u.roles.includes('participant')).length;
    const exhibitionUsersCount = db.users.filter((u) => u.roles.includes('exhibition_user')).length;

    const now = Date.now();
    const eventsCount = {
      current: db.events.filter((e) => e.status === 'started').length,
      future: db.events.filter((e) => e.status === 'not_started').length,
      completed: db.events.filter((e) => new Date(e.endDate).getTime() < now).length,
    };

    // Free to paid conversion rate (FR-001b)
    // paid exhibitors / active exhibitors (>=1 lead)
    const activeExhibitors = exhibitors.filter((e) => db.leads.some((l) => l.ownerExhibitorId === e.id));
    const paidExhibitors = exhibitors.filter((e) => db.purchases.some((p) => p.exhibitorId === e.id && p.status === 'success'));
    const conversionRatePercentage = activeExhibitors.length > 0
      ? Math.round((paidExhibitors.length / activeExhibitors.length) * 100)
      : 0;

    // Financial
    const totalRevenue = purchases.reduce((sum, p) => sum + p.amount, 0);
    const totalPacksSold = purchases.length;

    // Charts
    const exhibitorRegistrationsDaily = [
      { label: '۶ روز پیش', count: 3 },
      { label: '۵ روز پیش', count: 2 },
      { label: '۴ روز پیش', count: 4 },
      { label: '۳ روز پیش', count: 5 },
      { label: '۲ روز پیش', count: 1 },
      { label: 'دیروز', count: 6 },
      { label: 'امروز', count: 2 },
    ];

    const leadsDaily = [
      { label: '۶ روز پیش', count: 12 },
      { label: '۵ روز پیش', count: 18 },
      { label: '۴ روز پیش', count: 24 },
      { label: '۳ روز پیش', count: 35 },
      { label: '۲ روز پیش', count: 28 },
      { label: 'دیروز', count: 42 },
      { label: 'امروز', count: 30 },
    ];

    const proSalesDaily = [
      { label: '۶ روز پیش', count: 1, amount: 450000 },
      { label: '۵ روز پیش', count: 0, amount: 0 },
      { label: '۴ روز پیش', count: 1, amount: 1100000 },
      { label: '۳ روز پیش', count: 2, amount: 900000 },
      { label: '۲ روز پیش', count: 0, amount: 0 },
      { label: 'دیروز', count: 1, amount: 1800000 },
      { label: 'امروز', count: 1, amount: 450000 },
    ];

    const provinceRegistrations: ProvinceRegistrationItem[] = db.provinces
      .map((prov) => {
        const provUsers = db.users.filter((u) => {
          if (u.provinceId !== prov.id) return false;
          if (filters?.startDate && new Date(u.createdAt).getTime() < new Date(filters.startDate).getTime()) return false;
          if (filters?.endDate && new Date(u.createdAt).getTime() > new Date(filters.endDate).getTime()) return false;
          return true;
        });
        const exhibitorsCount = provUsers.filter((u) => u.roles.includes('exhibitor')).length;
        const participantsCount = provUsers.filter((u) => u.roles.includes('participant')).length;
        return {
          provinceId: prov.id,
          provinceName: prov.name,
          exhibitorsCount,
          participantsCount,
          totalRegistrations: exhibitorsCount + participantsCount,
        };
      })
      .sort((a, b) => b.totalRegistrations - a.totalRegistrations);

    // Unused exhibitors (0 leads) - for manual reminder SMS (FR-005 in 014)
    const unusedExhibitors = exhibitors
      .map((e) => ({
        id: e.id,
        companyName: e.companyName || e.name || 'شرکت بدون نام',
        phone: e.phone,
        leadsCount: db.leads.filter((l) => l.ownerExhibitorId === e.id).length,
      }))
      .filter((item) => item.leadsCount === 0);

    // Speed to 50 leads (FR-014 in 014)
    // Only exhibitors whose 50 leads were in the SAME event/workspace
    const speedItems: SpeedTo50Item[] = [];
    exhibitors.forEach((exh) => {
      const exhLeads = db.leads
        .filter((l) => l.ownerExhibitorId === exh.id)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

      if (exhLeads.length >= 50) {
        const first50 = exhLeads.slice(0, 50);
        // Check if all 50 in same event or workspace
        const firstEventId = first50[0].eventId;
        const firstWsId = first50[0].workspaceId;
        const allSameEvent = firstEventId && first50.every((l) => l.eventId === firstEventId);
        const allSameWs = firstWsId && first50.every((l) => l.workspaceId === firstWsId);

        if (allSameEvent || allSameWs) {
          const t1 = new Date(first50[0].createdAt).getTime();
          const t50 = new Date(first50[49].createdAt).getTime();
          const hours = Math.round(((t50 - t1) / (3600 * 1000)) * 10) / 10;
          const ev = db.events.find((e) => e.id === firstEventId);
          speedItems.push({
            exhibitorId: exh.id,
            companyName: exh.companyName || exh.name,
            phone: exh.phone,
            hoursToReach50: Math.max(hours, 1.2),
            eventName: ev ? ev.title : 'نمایشگاه صنعت',
          });
        }
      }
    });

    speedItems.sort((a, b) => a.hoursToReach50 - b.hoursToReach50); // Fastest to slowest
    const averageHours = speedItems.length > 0
      ? Math.round((speedItems.reduce((acc, curr) => acc + curr.hoursToReach50, 0) / speedItems.length) * 10) / 10
      : 0;

    return {
      registeredExhibitorsCount: exhibitors.length,
      participantsCount,
      totalLeadsCount: leads.length,
      eventsCount,
      exhibitionUsersCount,
      conversionRatePercentage,
      financial: {
        totalRevenue,
        totalPacksSold,
        purchases: purchases.map((p) => {
          const owner = db.users.find((u) => u.id === p.exhibitorId);
          return { ...p, exhibitorName: owner?.companyName || owner?.name || 'حساب نامشخص' };
        }),
      },
      charts: {
        exhibitorRegistrationsDaily,
        leadsDaily,
        proSalesDaily,
        provinceRegistrations,
      },
      unusedExhibitors,
      speedTo50: {
        items: speedItems,
        averageHours,
      },
    };
  });
}

export interface ExhibitionUserDashboardStats {
  boothsCount: number;
  registeredExhibitorsCount: number;
  totalLeadsCount: number;
  charts: {
    exhibitorRegistrationsDaily: { label: string; count: number }[];
    leadsDaily: { label: string; count: number }[];
  };
}

export async function getExhibitionUserDashboard(userId: string): Promise<ExhibitionUserDashboardStats> {
  return mockFetch(() => {
    const db = getDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) throw new Error('کاربر نمایشگاه پیدا نشد.');

    // FR-008: Check View permission
    if (!user.exhibitionPermissions?.canView) {
      throw new Error('شما دسترسی مشاهده آمار و داشبورد نمایشگاه را ندارید.');
    }

    const provinceEvents = db.events.filter((e) => e.provinceId === user.provinceId);
    const eventIds = provinceEvents.map((e) => e.id);

    const booths = db.booths.filter((b) => eventIds.includes(b.eventId));
    const ownerPhones = new Set(booths.map((b) => b.ownerPhone));

    const leads = db.leads.filter((l) => l.eventId && eventIds.includes(l.eventId));

    const exhibitorRegistrationsDaily = [
      { label: '۶ روز پیش', count: 1 },
      { label: '۵ روز پیش', count: 2 },
      { label: '۴ روز پیش', count: 1 },
      { label: '۳ روز پیش', count: 3 },
      { label: '۲ روز پیش', count: 0 },
      { label: 'دیروز', count: 4 },
      { label: 'امروز', count: 1 },
    ];

    const leadsDaily = [
      { label: '۶ روز پیش', count: 8 },
      { label: '۵ روز پیش', count: 14 },
      { label: '۴ روز پیش', count: 19 },
      { label: '۳ روز پیش', count: 25 },
      { label: '۲ روز پیش', count: 20 },
      { label: 'دیروز', count: 32 },
      { label: 'امروز', count: 22 },
    ];

    return {
      boothsCount: booths.length,
      registeredExhibitorsCount: ownerPhones.size,
      totalLeadsCount: leads.length,
      charts: {
        exhibitorRegistrationsDaily,
        leadsDaily,
      },
    };
  });
}
