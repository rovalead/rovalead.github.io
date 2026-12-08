import { getDb } from '../db';
import { Province } from '../types';
import { mockFetch } from '../handlers';

export async function listProvinces(): Promise<Province[]> {
  return mockFetch(() => {
    const db = getDb();
    return db.provinces;
  });
}
