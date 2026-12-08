import { getDb, saveDb } from '../db';
import { Representative } from '../types';
import { mockFetch } from '../handlers';
import { normalizeDigits } from '../../lib/formatters';

export interface AddRepInput {
  name: string;
  phone: string;
  assignedWorkspaceIds: string[];
  assignedBoothIds: string[];
  canViewDashboard?: boolean;
  dashboardScope?: 'self' | 'all';
}

export async function listRepresentatives(ownerId: string): Promise<Representative[]> {
  return mockFetch(() => {
    const db = getDb();
    return db.representatives.filter((r) => r.ownerId === ownerId);
  });
}

export async function addRepresentative(ownerId: string, input: AddRepInput): Promise<Representative> {
  return mockFetch(() => {
    const db = getDb();
    const cleanPhone = normalizeDigits(input.phone).replace(/\D/g, '');

    if (!cleanPhone.startsWith('09') || cleanPhone.length !== 11) {
      throw new Error('شماره موبایل ثبت کننده غرفه باید ۱۱ رقم معتبر با پیش‌شماره ۰۹ باشد.');
    }
    if (!input.name.trim()) {
      throw new Error('نام ثبت کننده غرفه الزامی است.');
    }

    let user = db.users.find((u) => u.phone === cleanPhone);
    if (user) {
      if (!user.roles.includes('rep')) {
        user.roles.push('rep');
      }
    } else {
      user = {
        id: `user-rep-${Date.now()}`,
        ownerId,
        phone: cleanPhone,
        name: input.name.trim(),
        roles: ['rep'],
        qrCode: `QR-REP-${cleanPhone}`,
        isProfileComplete: true,
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);
    }

    const newRep: Representative = {
      id: `rep-${Date.now()}`,
      ownerId,
      userId: user.id,
      name: input.name.trim(),
      phone: cleanPhone,
      assignedWorkspaceIds: input.assignedWorkspaceIds || [],
      assignedBoothIds: input.assignedBoothIds || [],
      canViewDashboard: input.canViewDashboard ?? false,
      dashboardScope: input.dashboardScope ?? 'self',
      status: 'active',
      hasRecordedData: false,
      createdAt: new Date().toISOString(),
    };

    db.representatives.push(newRep);
    saveDb(db);
    return newRep;
  });
}

export async function updateRepresentative(
  id: string,
  ownerId: string,
  data: Partial<AddRepInput>
): Promise<Representative> {
  return mockFetch(() => {
    const db = getDb();
    const rep = db.representatives.find((r) => r.id === id && r.ownerId === ownerId);
    if (!rep) throw new Error('ثبت کننده غرفه پیدا نشد.');

    if (data.name) rep.name = data.name.trim();
    if (data.assignedWorkspaceIds) rep.assignedWorkspaceIds = data.assignedWorkspaceIds;
    if (data.assignedBoothIds) rep.assignedBoothIds = data.assignedBoothIds;
    if (data.canViewDashboard !== undefined) rep.canViewDashboard = data.canViewDashboard;
    if (data.dashboardScope !== undefined) rep.dashboardScope = data.dashboardScope;

    saveDb(db);
    return rep;
  });
}

export async function toggleRepresentativeStatus(
  id: string,
  ownerId: string,
  active: boolean
): Promise<Representative> {
  return mockFetch(() => {
    const db = getDb();
    const rep = db.representatives.find((r) => r.id === id && r.ownerId === ownerId);
    if (!rep) throw new Error('ثبت کننده غرفه پیدا نشد.');

    rep.status = active ? 'active' : 'inactive';

    // If deactivating, also check user status
    const repUser = db.users.find((u) => u.id === rep.userId);
    if (repUser && !active) {
      // Rep cannot login when inactive (FR-005, SC-005 in 006)
      repUser.status = 'inactive';
    } else if (repUser && active) {
      repUser.status = 'active';
    }

    saveDb(db);
    return rep;
  });
}

export async function deleteRepresentative(id: string, ownerId: string): Promise<void> {
  return mockFetch(() => {
    const db = getDb();
    const index = db.representatives.findIndex((r) => r.id === id && r.ownerId === ownerId);
    if (index === -1) throw new Error('ثبت کننده غرفه پیدا نشد.');

    const rep = db.representatives[index];

    // FR-011: If rep has recorded data, deletion is impossible; only deactivation! (SC-003)
    const hasLeads = db.leads.some((l) => l.collectedByUserId === rep.userId);
    if (rep.hasRecordedData || hasLeads) {
      throw new Error('این ثبت کننده غرفه لید ثبت کرده است و حذف آن مجاز نیست. فقط می‌توانید او را غیرفعال کنید.');
    }

    db.representatives.splice(index, 1);
    saveDb(db);
  });
}

export interface RepStats {
  repId: string;
  name: string;
  phone: string;
  totalLeads: number;
  hotCount: number;
  warmCount: number;
  coldCount: number;
}

export async function getRepStats(ownerId: string): Promise<RepStats[]> {
  return mockFetch(() => {
    const db = getDb();
    const reps = db.representatives.filter((r) => r.ownerId === ownerId);

    return reps.map((r) => {
      const repLeads = db.leads.filter((l) => l.ownerExhibitorId === ownerId && l.collectedByUserId === r.userId);
      return {
        repId: r.id,
        name: r.name,
        phone: r.phone,
        totalLeads: repLeads.length,
        hotCount: repLeads.filter((l) => l.badge === 'hot').length,
        warmCount: repLeads.filter((l) => l.badge === 'warm').length,
        coldCount: repLeads.filter((l) => l.badge === 'cold').length,
      };
    });
  });
}
