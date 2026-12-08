import { OfflineQueueItem } from '../types';
import { captureLead, CaptureLeadInput } from './leads';
import { manualRegisterByExhibitor } from './participants';

const OFFLINE_QUEUE_KEY = 'rowalead_offline_queue_v1';

export function getOfflineQueue(): OfflineQueueItem[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

export function saveOfflineQueue(queue: OfflineQueueItem[]): void {
  try {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // ignore
  }
}

export function enqueueOfflineItem(
  type: OfflineQueueItem['type'],
  payload: Record<string, unknown>
): OfflineQueueItem {
  const queue = getOfflineQueue();
  const item: OfflineQueueItem = {
    id: `offline-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    type,
    payload,
    timestamp: Date.now(),
    status: 'pending',
  };
  queue.push(item);
  saveOfflineQueue(queue);
  return item;
}

export interface SyncResult {
  syncedCount: number;
  failedCount: number;
  errors: string[];
}

export async function syncOfflineQueue(): Promise<SyncResult> {
  const queue = getOfflineQueue();
  if (queue.length === 0) {
    return { syncedCount: 0, failedCount: 0, errors: [] };
  }

  let syncedCount = 0;
  let failedCount = 0;
  const errors: string[] = [];
  const remainingQueue: OfflineQueueItem[] = [];

  for (const item of queue) {
    try {
      if (item.type === 'create_lead') {
        const payload = item.payload as {
          ownerExhibitorId: string;
          input: CaptureLeadInput;
        };
        await captureLead(payload.ownerExhibitorId, payload.input);
        syncedCount++;
      } else if (item.type === 'register_participant') {
        const p = item.payload as {
          phone: string;
          name: string;
          family: string;
          provinceId?: string;
        };
        await manualRegisterByExhibitor(p.phone, p.name, p.family, p.provinceId);
        syncedCount++;
      }
    } catch (err: unknown) {
      failedCount++;
      errors.push(err instanceof Error ? err.message : 'خطای همگام‌سازی نامشخص');
      remainingQueue.push(item);
    }
  }

  saveOfflineQueue(remainingQueue);
  return {
    syncedCount,
    failedCount,
    errors,
  };
}
