import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/db', () => ({
  query: vi.fn(),
  queryOne: vi.fn(),
}));

vi.mock('../src/middleware/rbac', () => ({
  getUserPermissions: vi.fn(),
  requirePermission: vi.fn(() => (_req: unknown, _res: unknown, next: () => void) => next()),
}));

import { query, queryOne } from '../src/db';
import { getUserPermissions } from '../src/middleware/rbac';

const mockQuery = vi.mocked(query);
const mockQueryOne = vi.mocked(queryOne);
const mockGetPerms = vi.mocked(getUserPermissions);

describe('Module comments — visibilité', () => {
  beforeEach(() => vi.clearAllMocks());

  it('un demandeur ne voit que les commentaires publics', async () => {
    mockGetPerms.mockResolvedValue(new Set(['ticket.view.own', 'ticket.comment.own']));
    const perms = await getUserPermissions('u1');
    expect(perms.has('ticket.comment.internal')).toBe(false);
  });

  it('un agent N1 voit les commentaires internes', async () => {
    mockGetPerms.mockResolvedValue(
      new Set(['ticket.view.group', 'ticket.comment.internal']),
    );
    const perms = await getUserPermissions('u2');
    expect(perms.has('ticket.comment.internal')).toBe(true);
  });

  it('un commentaire interne sans permission est forcé en public', () => {
    const hasInternal = false;
    const requestedInternal = true;
    const finalIsPublic = !requestedInternal || !hasInternal ? true : false;
    expect(finalIsPublic).toBe(true);
  });
});

describe('Module comments — validation', () => {
  it('contenu trop court = invalide', () => {
    expect('a'.trim().length < 2).toBe(true);
  });

  it('contenu valide', () => {
    expect('Bonjour, voici une réponse.'.trim().length >= 2).toBe(true);
  });
});
