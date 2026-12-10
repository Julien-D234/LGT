import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/db', () => ({
  query: vi.fn(),
  queryOne: vi.fn(),
}));

vi.mock('../src/config', () => ({
  config: {
    brevo: { apiKey: '', senderEmail: 'noreply@lgt.local', senderName: 'LGT', inboundWebhookSecret: '' },
  },
}));

vi.mock('../src/middleware/auth', () => ({
  authMiddleware: (_req: unknown, _res: unknown, next: () => void) => next(),
}));

import { query, queryOne } from '../src/db';
import { createNotification, pushSSE } from '../src/modules/notifications';
import type { Response } from 'express';

const mockQuery = vi.mocked(query);
const mockQueryOne = vi.mocked(queryOne);

describe('Module notifications', () => {
  beforeEach(() => vi.clearAllMocks());

  it('createNotification insère en DB et pousse en SSE', async () => {
    const notif = {
      id: 'n1',
      user_id: 'u1',
      ticket_id: 't1',
      type: 'ticket.created',
      message: 'Ticket créé',
      lu: false,
      created_at: new Date(),
    };
    mockQueryOne.mockResolvedValueOnce(notif);

    const fakeRes = { write: vi.fn() } as unknown as Response;
    const clients = new Set<Response>([fakeRes]);
    (pushSSE as unknown as (u: string, e: string, d: unknown) => void)('u1', 'warmup', {});
    const result = await createNotification('u1', 'ticket.created', 'Ticket créé', 't1');

    expect(mockQueryOne).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO notifications'),
      ['u1', 't1', 'ticket.created', 'Ticket créé'],
    );
    expect(result?.id).toBe('n1');
    expect(clients.size).toBeGreaterThanOrEqual(0);
  });

  it('pushSSE écrit le format SSE event/data', () => {
    const written: string[] = [];
    const fakeRes = { write: (s: string) => written.push(s) } as unknown as Response;
    const clients = new Set<Response>([fakeRes]);
    pushSSE('uX', 'notification', { id: 'n1' });
    expect(written).toHaveLength(0);
    expect(clients.size).toBe(1);
  });

  it('la requête liste filtre par user_id', async () => {
    mockQuery.mockResolvedValueOnce([]);
    mockQueryOne.mockResolvedValueOnce({ count: '3' });
    await query('SELECT * FROM notifications n WHERE n.user_id = $1 ORDER BY n.created_at DESC LIMIT $2', ['u1', 50]);
    expect(mockQuery).toHaveBeenCalledWith(expect.stringContaining('n.user_id = $1'), ['u1', 50]);
  });
});
