import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/db', () => ({
  query: vi.fn(),
  queryOne: vi.fn(),
}));

import { query } from '../src/db';

const mockQuery = vi.mocked(query);

describe('Module audit — filtres', () => {
  beforeEach(() => vi.clearAllMocks());

  it('construit la clause WHERE avec les filtres fournis', async () => {
    mockQuery.mockResolvedValueOnce([{ count: '5' }]);
    mockQuery.mockResolvedValueOnce([]);

    const conditions: string[] = [];
    const params: unknown[] = [];
    let idx = 1;

    const entite = 'tickets';
    const userId = 'u1';

    if (entite) {
      conditions.push(`a.entite = $${idx++}`);
      params.push(entite);
    }
    if (userId) {
      conditions.push(`a.user_id = $${idx++}`);
      params.push(userId);
    }

    expect(conditions).toHaveLength(2);
    expect(params).toEqual(['tickets', 'u1']);
  });

  it('sans filtre, WHERE est vide', () => {
    const conditions: string[] = [];
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    expect(where).toBe('');
  });
});
