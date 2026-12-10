import { Router, type Response } from 'express';
import type { Notification } from '@ticketing/shared';
import { query, queryOne } from '../db';
import { authMiddleware } from '../middleware/auth';
import { ApiError } from '../middleware/errorHandler';

export const notificationsRouter = Router();

const sseClients = new Map<string, Set<Response>>();

export function pushSSE(userId: string, event: string, data: unknown): void {
  const clients = sseClients.get(userId);
  if (!clients || clients.size === 0) return;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) {
    try {
      res.write(payload);
    } catch {
      clients.delete(res);
    }
  }
}

export async function createNotification(
  userId: string,
  type: string,
  message: string,
  ticketId: string | null = null,
): Promise<Notification | null> {
  const notif = await queryOne<Notification>(
    `INSERT INTO notifications (user_id, ticket_id, type, message)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [userId, ticketId, type, message],
  );
  if (notif) pushSSE(userId, 'notification', notif);
  return notif;
}

export async function notifyTicketCreated(ticket: {
  id: string;
  numero: string;
  sujet: string;
  demandeur_id: string;
  group_id: string;
}): Promise<void> {
  await createNotification(
    ticket.demandeur_id,
    'ticket.created',
    `Ticket ${ticket.numero} créé : ${ticket.sujet}`,
    ticket.id,
  );
  const agents = await query<{ user_id: string }>(
    `SELECT DISTINCT ugr.user_id FROM user_group_roles ugr
     JOIN roles r ON r.id = ugr.role_id
     WHERE ugr.group_id = $1 AND 'ticket.view.group' = ANY(r.permissions)`,
    [ticket.group_id],
  );
  for (const agent of agents) {
    if (agent.user_id !== ticket.demandeur_id) {
      await createNotification(
        agent.user_id,
        'ticket.new',
        `Nouveau ticket ${ticket.numero} : ${ticket.sujet}`,
        ticket.id,
      );
    }
  }
}

export async function notifyNewComment(comment: {
  id: string;
  ticket_id: string;
  auteur_id: string;
  contenu: string;
  is_public: boolean;
}): Promise<void> {
  const ticket = await queryOne<{ demandeur_id: string; agent_id: string | null; numero: string }>(
    'SELECT demandeur_id, agent_id, numero FROM tickets WHERE id = $1',
    [comment.ticket_id],
  );
  if (!ticket) return;
  const targets = new Set<string>([ticket.demandeur_id]);
  if (ticket.agent_id) targets.add(ticket.agent_id);
  targets.delete(comment.auteur_id);
  const preview = comment.contenu.slice(0, 120);
  for (const userId of targets) {
    await createNotification(
      userId,
      'comment.new',
      `Nouveau commentaire sur ${ticket.numero} : ${preview}`,
      comment.ticket_id,
    );
  }
}

notificationsRouter.get('/', authMiddleware, async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');
    const { lu, limit = '50' } = req.query;
    const limitNum = Math.min(200, Math.max(1, parseInt(limit as string, 10)));
    const conditions = ['n.user_id = $1'];
    const params: unknown[] = [req.dbUser.id];
    if (lu === 'true') conditions.push('n.lu = true');
    if (lu === 'false') conditions.push('n.lu = false');
    const rows = await query<Notification>(
      `SELECT * FROM notifications n WHERE ${conditions.join(' AND ')}
       ORDER BY n.created_at DESC LIMIT $2`,
      [...params, limitNum],
    );
    const unread = await queryOne<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM notifications WHERE user_id = $1 AND lu = false`,
      [req.dbUser.id],
    );
    res.json({ notifications: rows, unread: parseInt(unread?.count ?? '0', 10) });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.get('/stream', async (req, res, next) => {
  try {
    if (!req.dbUser && typeof req.query.token === 'string') {
      const { authMiddleware } = await import('../middleware/auth');
      await new Promise<void>((resolve, reject) => {
        authMiddleware(req, res, (err?: unknown) => (err ? reject(err) : resolve()));
      });
    }
    const userId = req.dbUser?.id;
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentification requise' } });
      return;
    }
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write(`event: ready\ndata: ${JSON.stringify({ userId })}\n\n`);
  let clients = sseClients.get(userId);
  if (!clients) {
    clients = new Set();
    sseClients.set(userId, clients);
  }
  clients.add(res);
  const heartbeat = setInterval(() => {
    try {
      res.write(`: ping\n\n`);
    } catch {
      clearInterval(heartbeat);
    }
  }, 25_000);
  req.on('close', () => {
    clearInterval(heartbeat);
    clients.delete(res);
    if (clients.size === 0) sseClients.delete(userId);
  });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post('/read-all', authMiddleware, async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');
    await query('UPDATE notifications SET lu = true WHERE user_id = $1 AND lu = false', [
      req.dbUser.id,
    ]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post('/:id/read', authMiddleware, async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');
    const notif = await queryOne(
      'UPDATE notifications SET lu = true WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.dbUser.id],
    );
    if (!notif) throw new ApiError(404, 'Notification non trouvée', 'NOT_FOUND');
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
