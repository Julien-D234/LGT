import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.hoisted(() => {
  process.env.MAGIC_TOKEN_SECRET = process.env.MAGIC_TOKEN_SECRET ?? 'secret-test-unitaires';
});

vi.mock('../src/db', () => ({
  query: vi.fn(),
  queryOne: vi.fn(),
}));

vi.mock('../src/modules/notifications', () => ({
  createNotification: vi.fn().mockResolvedValue(null),
  pushSSE: vi.fn(),
}));

vi.mock('../src/modules/teams', () => ({
  sendTeamsMessage: vi.fn().mockResolvedValue(false),
}));

import { query, queryOne } from '../src/db';
import { computeSlaDeadline, SLA_FALLBACK_HOURS, SLA_FALLBACK_ALERTE_HEURES } from '../src/modules/sla';
import { checkSla, escalatePriority } from '../src/jobs/sla';
import { createNotification } from '../src/modules/notifications';

const mockQuery = vi.mocked(query);
const mockQueryOne = vi.mocked(queryOne);
const mockNotif = vi.mocked(createNotification);

describe('SLA — computeSlaDeadline', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('utilise la policy du groupe quand elle existe', async () => {
    mockQueryOne.mockResolvedValueOnce({ delai_resolution_heures: 24, alerte_avant_heures: 6 });
    const from = new Date('2026-12-10T10:00:00Z');
    const { deadline, alerteAvantHeures } = await computeSlaDeadline('group-1', 'haute', from);
    expect(deadline.toISOString()).toBe('2026-12-11T10:00:00.000Z');
    expect(alerteAvantHeures).toBe(6);
    expect(mockQueryOne.mock.calls[0][1]).toEqual(['haute', 'group-1']);
  });

  it('retombe sur le fallback quand aucune policy', async () => {
    mockQueryOne.mockResolvedValueOnce(null);
    const from = new Date('2026-12-10T10:00:00Z');
    const { deadline, alerteAvantHeures } = await computeSlaDeadline('group-x', 'normale', from);
    expect(deadline.getTime()).toBe(from.getTime() + SLA_FALLBACK_HOURS * 3600 * 1000);
    expect(alerteAvantHeures).toBe(SLA_FALLBACK_ALERTE_HEURES);
  });
});

describe('SLA — escalatePriority', () => {
  it('escalade d’un niveau', () => {
    expect(escalatePriority('basse')).toBe('normale');
    expect(escalatePriority('normale')).toBe('haute');
    expect(escalatePriority('haute')).toBe('critique');
  });

  it('ne dépasse pas critique', () => {
    expect(escalatePriority('critique')).toBe('critique');
  });
});

describe('SLA — checkSla (job)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('envoie une alerte warning sans doublon et notifie agent + demandeur', async () => {
    const deadline = new Date(Date.now() + 2 * 3600 * 1000);
    mockQuery
      .mockResolvedValueOnce([
        {
          id: 't1', numero: 'LGT-2026-00001', sujet: 'Bug', priorite: 'haute', statut: 'ouvert',
          demandeur_id: 'u-dem', agent_id: 'u-agent', group_id: 'g1', sla_deadline: deadline, alerte_avant_heures: 6,
        },
      ])
      .mockResolvedValueOnce([]);
    mockQuery.mockResolvedValue([]);

    const result = await checkSla();

    expect(result.warnings).toBe(1);
    expect(result.breaches).toBe(0);
    expect(mockQuery).toHaveBeenCalledWith('UPDATE tickets SET sla_warning_sent_at = now() WHERE id = $1', ['t1']);
    const notifTypes = mockNotif.mock.calls.map((c) => c[1]);
    expect(notifTypes.filter((t) => t === 'sla.warning').length).toBeGreaterThanOrEqual(2);
  });

  it('escalade la priorité et audite lors d’un dépassement SLA', async () => {
    const deadline = new Date(Date.now() - 3600 * 1000);
    mockQuery
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 't2', numero: 'LGT-2026-00002', sujet: 'Panne', priorite: 'haute', statut: 'en_cours',
          demandeur_id: 'u-dem', agent_id: null, group_id: 'g1', sla_deadline: deadline,
        },
      ]);

    const result = await checkSla();

    expect(result.breaches).toBe(1);
    expect(mockQuery).toHaveBeenCalledWith(
      'UPDATE tickets SET sla_breached_at = now(), priorite = $1, updated_at = now() WHERE id = $2',
      ['critique', 't2'],
    );
    const auditCall = mockQuery.mock.calls.find((c) => String(c[0]).includes('SLA_BREACH'));
    expect(auditCall).toBeDefined();
    const notifTypes = mockNotif.mock.calls.map((c) => c[1]);
    expect(notifTypes).toContain('sla.breach');
  });

  it('ne traite rien quand aucun ticket SLA actif', async () => {
    mockQuery.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    const result = await checkSla();
    expect(result).toEqual({ warnings: 0, breaches: 0 });
    expect(mockNotif).not.toHaveBeenCalled();
  });
});
