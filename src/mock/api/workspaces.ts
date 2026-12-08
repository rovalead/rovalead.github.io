import { getDb, saveDb } from '../db';
import { Workspace } from '../types';
import { mockFetch } from '../handlers';

export interface UnifiedExhibitorSpace {
  id: string;
  type: 'workspace' | 'booth';
  title: string;
  subtitle: string;
  provinceId?: string;
  status: 'active' | 'inactive';
  stats: {
    totalLeads: number;
    hotLeads: number;
    warmLeads: number;
    coldLeads: number;
  };
}

export async function listWorkspaces(ownerId: string): Promise<Workspace[]> {
  return mockFetch(() => {
    const db = getDb();
    return db.workspaces.filter((w) => w.ownerId === ownerId);
  });
}

export async function createWorkspace(
  ownerId: string,
  provinceId: string,
  title: string,
  description: string
): Promise<Workspace> {
  return mockFetch(() => {
    const db = getDb();
    if (!title.trim()) throw new Error('موضوع فضای کاری الزامی است.');
    if (!provinceId) throw new Error('انتخاب استان الزامی است.');

    const newWs: Workspace = {
      id: `ws-${Date.now()}`,
      ownerId,
      provinceId,
      title: title.trim(),
      description: description.trim(),
      status: 'active',
      createdAt: new Date().toISOString(),
    };

    db.workspaces.push(newWs);
    saveDb(db);
    return newWs;
  });
}

export async function updateWorkspace(
  id: string,
  ownerId: string,
  data: { title?: string; description?: string; provinceId?: string }
): Promise<Workspace> {
  return mockFetch(() => {
    const db = getDb();
    const ws = db.workspaces.find((w) => w.id === id);
    if (!ws) throw new Error('فضای کاری پیدا نشد.');
    if (ws.ownerId !== ownerId) throw new Error('شما دسترسی ویرایش این فضای کاری را ندارید.');

    if (data.title) ws.title = data.title.trim();
    if (data.description !== undefined) ws.description = data.description.trim();
    if (data.provinceId) ws.provinceId = data.provinceId;

    saveDb(db);
    return ws;
  });
}

export async function deleteWorkspace(id: string, ownerId: string): Promise<void> {
  return mockFetch(() => {
    const db = getDb();
    const index = db.workspaces.findIndex((w) => w.id === id);
    if (index === -1) throw new Error('فضای کاری پیدا نشد.');
    if (db.workspaces[index].ownerId !== ownerId) throw new Error('شما مالک این فضای کاری نیستید.');

    db.workspaces.splice(index, 1);
    saveDb(db);
  });
}

/**
 * Returns the unified list of both assigned booths and self-created workspaces (FR-008).
 */
export async function listUnifiedExhibitorSpaces(
  ownerId: string,
  ownerPhone: string
): Promise<UnifiedExhibitorSpace[]> {
  return mockFetch(() => {
    const db = getDb();
    const spaces: UnifiedExhibitorSpace[] = [];

    // Check if caller is a representative with assigned spaces
    const rep = db.representatives.find((r) => r.phone === ownerPhone || r.userId === ownerId);
    const assignedBoothIds = rep?.assignedBoothIds || [];
    const assignedWorkspaceIds = rep?.assignedWorkspaceIds || [];

    // Also get owner's user phone if ownerId was passed
    const ownerUser = db.users.find((u) => u.id === ownerId);
    const targetOwnerPhone = ownerUser?.phone || ownerPhone;

    // 1. Workspaces
    const userWorkspaces = db.workspaces.filter(
      (w) => w.ownerId === ownerId || assignedWorkspaceIds.includes(w.id)
    );
    userWorkspaces.forEach((w) => {
      const leads = db.leads.filter((l) => l.workspaceId === w.id);
      spaces.push({
        id: w.id,
        type: 'workspace',
        title: w.title,
        subtitle: `فضای کاری مستقل (${leads.length} لید)`,
        provinceId: w.provinceId,
        status: w.status,
        stats: {
          totalLeads: leads.length,
          hotLeads: leads.filter((l) => l.badge === 'hot').length,
          warmLeads: leads.filter((l) => l.badge === 'warm').length,
          coldLeads: leads.filter((l) => l.badge === 'cold').length,
        },
      });
    });

    // 2. Assigned Booths
    const userBooths = db.booths.filter(
      (b) => b.ownerPhone === ownerPhone || b.ownerPhone === targetOwnerPhone || assignedBoothIds.includes(b.id)
    );
    userBooths.forEach((b) => {
      const ev = db.events.find((e) => e.id === b.eventId);
      const leads = db.leads.filter((l) => l.boothId === b.id);
      spaces.push({
        id: b.id,
        type: 'booth',
        title: `${b.name} - ${b.brandName}`,
        subtitle: ev ? `نمایشگاه: ${ev.title}` : `غرفه نمایشگاهی (${leads.length} لید)`,
        provinceId: ev?.provinceId,
        status: b.status,
        stats: {
          totalLeads: leads.length,
          hotLeads: leads.filter((l) => l.badge === 'hot').length,
          warmLeads: leads.filter((l) => l.badge === 'warm').length,
          coldLeads: leads.filter((l) => l.badge === 'cold').length,
        },
      });
    });

    return spaces;
  });
}
