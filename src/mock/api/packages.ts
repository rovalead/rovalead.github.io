import { getDb, saveDb } from '../db';
import { ProPackage, PackagePurchase } from '../types';
import { mockFetch } from '../handlers';

export interface ExhibitorPlanStatus {
  hasProPackage: boolean;
  isInTrial: boolean;
  trialDaysRemaining: number;
  canAccessReportsAndBadges: boolean;
}

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

export function getExhibitorPlanStatus(exhibitorId: string): ExhibitorPlanStatus {
  const db = getDb();
  const hasProPackage = db.purchases.some(
    (p) => p.exhibitorId === exhibitorId && p.status === 'success'
  );
  const owner = db.users.find((u) => u.id === exhibitorId);
  const createdMs = owner?.createdAt ? new Date(owner.createdAt).getTime() : Date.now();
  const trialEndsMs = createdMs + THREE_DAYS_MS;
  const remainingMs = trialEndsMs - Date.now();
  const isInTrial = remainingMs > 0;
  const trialDaysRemaining = isInTrial ? Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000))) : 0;

  return {
    hasProPackage,
    isInTrial,
    trialDaysRemaining,
    canAccessReportsAndBadges: hasProPackage || isInTrial,
  };
}

export async function listPackages(): Promise<ProPackage[]> {
  return mockFetch(() => {
    const db = getDb();
    return db.packages;
  });
}

export interface CreatePackageInput {
  title: string;
  leadsCount: number;
  price: number;
  isSample?: boolean;
  hasCustomSms?: boolean;
}

export async function createPackage(input: CreatePackageInput): Promise<ProPackage> {
  return mockFetch(() => {
    const title = input.title.trim();
    if (!title) {
      throw new Error('عنوان بسته الزامی است.');
    }
    if (!Number.isFinite(input.leadsCount) || input.leadsCount <= 0) {
      throw new Error('تعداد لید بسته باید بزرگ‌تر از صفر باشد.');
    }
    if (!Number.isFinite(input.price) || input.price < 0) {
      throw new Error('قیمت بسته نامعتبر است.');
    }

    const db = getDb();
    const newPack: ProPackage = {
      id: `pack-${Date.now()}`,
      title,
      leadsCount: Math.round(input.leadsCount),
      price: Math.round(input.price),
      isSample: input.isSample ?? true,
      hasCustomSms: input.hasCustomSms ?? false,
    };
    db.packages.push(newPack);
    saveDb(db);
    return newPack;
  });
}

export async function listPurchases(exhibitorId: string): Promise<PackagePurchase[]> {
  return mockFetch(() => {
    const db = getDb();
    return db.purchases.filter((p) => p.exhibitorId === exhibitorId);
  });
}

export interface PurchaseSimulateResult {
  purchase: PackagePurchase;
  unlockedCount: number;
}

export async function processPackagePurchase(
  exhibitorId: string,
  packageId: string,
  simulateSuccess = true
): Promise<PurchaseSimulateResult> {
  return mockFetch(() => {
    const db = getDb();
    const pack = db.packages.find((p) => p.id === packageId);
    if (!pack) throw new Error('بسته پرو یافت نشد.');

    const purchase: PackagePurchase = {
      id: `pur-${Date.now()}`,
      exhibitorId,
      packageId: pack.id,
      leadsCount: pack.leadsCount,
      amount: pack.price,
      status: simulateSuccess ? 'success' : 'failed',
      date: new Date().toISOString(),
      gateway: 'زرین‌پال',
      referenceCode: simulateSuccess ? `ZP-${Math.floor(10000000 + Math.random() * 90000000)}` : undefined,
    };

    db.purchases.push(purchase);

    let unlockedCount = 0;

    if (simulateSuccess) {
      // Unlock older locked leads in chronological order (FR-009 in 010, SC-004)
      const lockedLeads = db.leads
        .filter((l) => l.ownerExhibitorId === exhibitorId && l.isLocked)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

      const toUnlock = lockedLeads.slice(0, pack.leadsCount);
      toUnlock.forEach((l) => {
        l.isLocked = false;
        unlockedCount++;
      });
    }

    saveDb(db);
    return {
      purchase,
      unlockedCount,
    };
  });
}
