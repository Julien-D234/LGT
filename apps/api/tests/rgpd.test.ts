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

import { query, queryOne } from '../src/db';
import { eraseUser } from '../src/modules/rgpd';
import { ApiError } from '../src/middleware/errorHandler';

const mockQuery = vi.mocked(query);
const mockQueryOne = vi.mocked(queryOne);

describe('RGPD — effacement manuel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('anonymise l’utilisateur, révoque ses magic tokens et audite l’action', async () => {
    mockQueryOne
      .mockResolvedValueOnce({ id: 'u1', email: 'a@b.c', nom: 'Alice' } as never)
      .mockResolvedValueOnce({ id: 'u1', email: 'supprime-u1@rgpd.local', nom: 'Compte supprimé' } as never);

    const result = await eraseUser('u1', 'u1');

    expect(result.email).toBe('supprime-u1@rgpd.local');
    expect(mockQuery.mock.calls[0][0]).toContain('auth0_sub = NULL');
    expect(mockQuery.mock.calls[0][1]).toEqual(['supprime-u1@rgpd.local', 'u1']);
    expect(mockQuery.mock.calls[1][0]).toContain('revoque = true');
    expect(mockQuery.mock.calls[1][1]).toEqual(['a@b.c']);
    expect(mockQuery.mock.calls[2][0]).toContain('RGPD_ERASE');
  });

  it('lève une erreur 404 si l’utilisateur n’existe pas', async () => {
    mockQueryOne.mockResolvedValueOnce(null);
    await expect(eraseUser('inconnu', null)).rejects.toMatchObject({
      statusCode: 404,
      code: 'USER_NOT_FOUND',
    });
    await expect(eraseUser('inconnu', null)).rejects.toBeInstanceOf(ApiError);
  });
});
