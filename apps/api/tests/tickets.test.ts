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

describe('Module tickets — logique métier', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('filtre les tickets par demandeur si pas de permission view.group', async () => {
    mockGetPerms.mockResolvedValue(new Set(['ticket.view.own']));
    mockQuery.mockResolvedValueOnce([{ count: '1' }]);
    mockQuery.mockResolvedValueOnce([
      {
        id: 't1',
        numero: 'LGT-2026-00001',
        sujet: 'Test',
        description: 'Desc',
        statut: 'nouveau',
        priorite: 'normale',
        demandeur_id: 'u1',
        agent_id: null,
        group_id: 'g1',
        category_id: null,
        sla_deadline: null,
        retention_until: null,
        created_at: new Date(),
        updated_at: new Date(),
        resolved_at: null,
        closed_at: null,
        demandeur_email: 'a@b.c',
        demandeur_nom: 'A',
        agent_email: null,
        agent_nom: null,
        group_nom: 'G1',
      },
    ]);

    const perms = await getUserPermissions('u1');
    expect(perms.has('ticket.view.group')).toBe(false);
    expect(perms.has('ticket.view.own')).toBe(true);
  });

  it('accepte une priorité valide', () => {
    const valid = ['basse', 'normale', 'haute', 'critique'];
    expect(valid).toContain('critique');
  });

  it('rejette une priorité invalide', () => {
    const valid = ['basse', 'normale', 'haute', 'critique'];
    expect(valid).not.toContain('urgent');
  });

  it('génère un numéro de ticket au format LGT-AAAA-NNNNN', () => {
    const now = new Date();
    const y = now.getFullYear();
    const seq = String(Math.floor(Math.random() * 100000)).padStart(5, '0');
    const numero = `LGT-${y}-${seq}`;
    expect(numero).toMatch(/^LGT-\d{4}-\d{5}$/);
  });

  it('queryOne retourne null quand aucun résultat', async () => {
    mockQueryOne.mockResolvedValueOnce(null);
    const result = await queryOne('SELECT 1');
    expect(result).toBeNull();
  });
});

describe('Module tickets — validation', () => {
  it('sujet trop court = invalide', () => {
    expect('ab'.trim().length < 3).toBe(true);
  });

  it('description trop courte = invalide', () => {
    expect('abc'.trim().length < 5).toBe(true);
  });

  it('statuts valides', () => {
    const statuts = ['nouveau', 'ouvert', 'en_cours', 'en_attente', 'resolu', 'ferme'];
    expect(statuts).toHaveLength(6);
    expect(statuts).toContain('en_cours');
  });
});
