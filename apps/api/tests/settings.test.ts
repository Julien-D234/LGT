import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.hoisted(() => {
  process.env.MAGIC_TOKEN_SECRET = process.env.MAGIC_TOKEN_SECRET ?? 'secret-test-unitaires';
});

vi.mock('../src/db', () => ({
  query: vi.fn(),
  queryOne: vi.fn(),
}));

vi.mock('../src/middleware/rbac', () => ({
  getUserPermissions: vi.fn(),
  requirePermission: vi.fn(() => (_req: unknown, _res: unknown, next: () => void) => next()),
}));

import { query } from '../src/db';
import { getRetentionSettings, purgeExpiredTickets } from '../src/jobs/retention';

const mockQuery = vi.mocked(query);

describe('Rétention — lecture des settings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('retourne enabled=true et days=1095 avec les valeurs par défaut', async () => {
    mockQuery.mockResolvedValueOnce([
      { key: 'retention_enabled', value: true },
      { key: 'retention_days', value: 1095 },
    ]);
    const settings = await getRetentionSettings();
    expect(settings).toEqual({ enabled: true, days: 1095 });
  });

  it('interprète la valeur JSON string "false" comme désactivée', async () => {
    mockQuery.mockResolvedValueOnce([
      { key: 'retention_enabled', value: 'false' },
      { key: 'retention_days', value: 30 },
    ]);
    const settings = await getRetentionSettings();
    expect(settings.enabled).toBe(false);
    expect(settings.days).toBe(30);
  });
});

describe('Rétention — purge', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('supprime les tickets expirés et retourne le compte', async () => {
    mockQuery.mockResolvedValueOnce([
      { key: 'retention_enabled', value: true },
      { key: 'retention_days', value: 365 },
    ]);
    mockQuery.mockResolvedValueOnce([{ id: 't1' }, { id: 't2' }]);
    const deleted = await purgeExpiredTickets();
    expect(deleted).toBe(2);
    const sql = mockQuery.mock.calls[1][0] as string;
    expect(sql).toContain('retention_until < now()');
    expect(sql).toContain('DELETE FROM tickets');
  });

  it('ne purge rien si aucun ticket expiré', async () => {
    mockQuery.mockResolvedValueOnce([
      { key: 'retention_enabled', value: false },
      { key: 'retention_days', value: 365 },
    ]);
    mockQuery.mockResolvedValueOnce([]);
    const deleted = await purgeExpiredTickets();
    expect(deleted).toBe(0);
    expect(mockQuery.mock.calls[1][1]).toEqual([false, 365]);
  });
});
