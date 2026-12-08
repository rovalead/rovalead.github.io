import { describe, it, expect, beforeEach } from 'vitest';
import { captureLead } from '../api/leads';

describe('Duplicate scope: same exhibition only', () => {
  beforeEach(() => localStorage.clear());

  it('warns only for a repeat in the same space and hides other spaces', async () => {
    const input = { phone: '09121234500', badge: 'hot' as const };

    await captureLead('exh-2', { ...input, workspaceId: 'ws-3' });
    const otherSpace = await captureLead('exh-2', { ...input, boothId: 'booth-17' });
    expect(otherSpace.isDuplicate).toBe(false);
    expect(otherSpace.lead.scanHistory).toHaveLength(0);

    const sameSpace = await captureLead('exh-2', { ...input, boothId: 'booth-17' });
    expect(sameSpace.isDuplicate).toBe(true);
    expect(sameSpace.lead.scanHistory).toHaveLength(1);
  });
});
