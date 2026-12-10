import { Router } from 'express';
import type { Ticket, TicketPriority, TicketStatus } from '@ticketing/shared';
import { TICKET_PRIORITIES, TICKET_STATUSES } from '@ticketing/shared';
import { query, queryOne } from '../db';
import { authMiddleware } from '../middleware/auth';
import { requirePermission, getUserPermissions } from '../middleware/rbac';
import { ApiError } from '../middleware/errorHandler';
import { notifyTicketCreated } from './notifications';
import { sendTicketCreatedEmail } from './email';
import { computeSlaDeadline, recomputeTicketDeadline } from './sla';
import { sendTeamsMessage } from './teams';

export const ticketsRouter = Router();

ticketsRouter.use(authMiddleware);

interface TicketRow extends Ticket {
  demandeur_email: string;
  demandeur_nom: string;
  agent_email: string | null;
  agent_nom: string | null;
  group_nom: string;
}

function generateNumero(): string {
  const now = new Date();
  const y = now.getFullYear();
  const seq = String(Math.floor(Math.random() * 100000)).padStart(5, '0');
  return `LGT-${y}-${seq}`;
}

async function canViewTicket(userId: string, ticket: TicketRow): Promise<boolean> {
  const perms = await getUserPermissions(userId);
  if (perms.has('ticket.view.group')) return true;
  if (perms.has('ticket.view.own') && ticket.demandeur_id === userId) return true;
  return false;
}

ticketsRouter.get('/', async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');
    const perms = await getUserPermissions(req.dbUser.id);

    const { statut, priorite, groupId, agentId, q, page = '1', limit = '20' } = req.query;
    const conditions: string[] = [];
    const params: unknown[] = [];
    let idx = 1;

    if (!perms.has('ticket.view.group')) {
      conditions.push(`t.demandeur_id = $${idx++}`);
      params.push(req.dbUser.id);
    }

    if (typeof statut === 'string' && TICKET_STATUSES.includes(statut as TicketStatus)) {
      conditions.push(`t.statut = $${idx++}`);
      params.push(statut);
    }
    if (typeof priorite === 'string' && TICKET_PRIORITIES.includes(priorite as TicketPriority)) {
      conditions.push(`t.priorite = $${idx++}`);
      params.push(priorite);
    }
    if (typeof groupId === 'string') {
      conditions.push(`t.group_id = $${idx++}`);
      params.push(groupId);
    }
    if (typeof agentId === 'string') {
      conditions.push(`t.agent_id = $${idx++}`);
      params.push(agentId);
    }
    if (typeof q === 'string' && q.trim().length >= 2) {
      conditions.push(`(t.sujet ILIKE $${idx} OR t.description ILIKE $${idx} OR t.numero ILIKE $${idx})`);
      params.push(`%${q.trim()}%`);
      idx++;
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const pageNum = Math.max(1, parseInt(page as string, 10));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit as string, 10)));
    const offset = (pageNum - 1) * limitNum;

    const countRows = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM tickets t ${where}`,
      params,
    );
    const total = parseInt(countRows[0]?.count ?? '0', 10);

    const rows = await query<TicketRow>(
      `SELECT t.*, u.email AS demandeur_email, u.nom AS demandeur_nom,
              a.email AS agent_email, a.nom AS agent_nom, g.nom AS group_nom
       FROM tickets t
       JOIN users u ON u.id = t.demandeur_id
       LEFT JOIN users a ON a.id = t.agent_id
       JOIN groups g ON g.id = t.group_id
       ${where}
       ORDER BY t.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limitNum, offset],
    );

    res.json({ tickets: rows, total, page: pageNum, limit: limitNum });
  } catch (err) {
    next(err);
  }
});

ticketsRouter.get('/:id', async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');

    const ticket = await queryOne<TicketRow>(
      `SELECT t.*, u.email AS demandeur_email, u.nom AS demandeur_nom,
              a.email AS agent_email, a.nom AS agent_nom, g.nom AS group_nom
       FROM tickets t
       JOIN users u ON u.id = t.demandeur_id
       LEFT JOIN users a ON a.id = t.agent_id
       JOIN groups g ON g.id = t.group_id
       WHERE t.id = $1`,
      [req.params.id],
    );

    if (!ticket) throw new ApiError(404, 'Ticket non trouvé', 'TICKET_NOT_FOUND');
    if (!(await canViewTicket(req.dbUser.id, ticket))) {
      throw new ApiError(403, 'Accès refusé à ce ticket', 'FORBIDDEN');
    }

    res.json({ ticket });
  } catch (err) {
    next(err);
  }
});

ticketsRouter.post('/', requirePermission('ticket.create'), async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');

    const { sujet, description, priorite, groupId, categoryId } = req.body as {
      sujet?: string;
      description?: string;
      priorite?: TicketPriority;
      groupId?: string;
      categoryId?: string;
    };

    if (!sujet || sujet.trim().length < 3) {
      throw new ApiError(400, 'Sujet requis (3 caractères min)', 'VALIDATION_ERROR');
    }
    if (!description || description.trim().length < 5) {
      throw new ApiError(400, 'Description requise (5 caractères min)', 'VALIDATION_ERROR');
    }
    if (!groupId) {
      throw new ApiError(400, 'Groupe requis', 'VALIDATION_ERROR');
    }
    if (priorite && !TICKET_PRIORITIES.includes(priorite)) {
      throw new ApiError(400, 'Priorité invalide', 'VALIDATION_ERROR');
    }

    const group = await queryOne('SELECT id FROM groups WHERE id = $1', [groupId]);
    if (!group) throw new ApiError(400, 'Groupe inexistant', 'GROUP_NOT_FOUND');

    if (categoryId) {
      const cat = await queryOne('SELECT id FROM categories WHERE id = $1 AND group_id = $2', [
        categoryId,
        groupId,
      ]);
      if (!cat) throw new ApiError(400, 'Catégorie invalide pour ce groupe', 'CATEGORY_INVALID');
    }

    let numero = generateNumero();
    let exists = await queryOne('SELECT id FROM tickets WHERE numero = $1', [numero]);
    while (exists) {
      numero = generateNumero();
      exists = await queryOne('SELECT id FROM tickets WHERE numero = $1', [numero]);
    }

    const effectivePriorite = priorite ?? 'normale';
    const { deadline } = await computeSlaDeadline(groupId, effectivePriorite);

    const ticket = await queryOne<Ticket>(
      `INSERT INTO tickets (numero, sujet, description, priorite, demandeur_id, group_id, category_id, sla_deadline)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [numero, sujet.trim(), description.trim(), effectivePriorite, req.dbUser.id, groupId, categoryId ?? null, deadline],
    );

    if (ticket) {
      notifyTicketCreated(ticket).catch(() => undefined);
      sendTicketCreatedEmail({
        numero: ticket.numero,
        sujet: ticket.sujet,
        demandeurEmail: req.dbUser.email,
      }).catch(() => undefined);
      sendTeamsMessage(
        `Nouveau ticket — ${ticket.numero}`,
        `« ${ticket.sujet} » (priorité ${effectivePriorite}, deadline SLA ${deadline.toISOString()})`,
      ).catch(() => undefined);
    }

    res.status(201).json({ ticket });
  } catch (err) {
    next(err);
  }
});

ticketsRouter.patch('/:id', async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');
    const perms = await getUserPermissions(req.dbUser.id);

    const ticket = await queryOne<Ticket>('SELECT * FROM tickets WHERE id = $1', [req.params.id]);
    if (!ticket) throw new ApiError(404, 'Ticket non trouvé', 'TICKET_NOT_FOUND');
    if (!(await canViewTicket(req.dbUser.id, ticket as unknown as TicketRow))) {
      throw new ApiError(403, 'Accès refusé à ce ticket', 'FORBIDDEN');
    }

    const { sujet, description, statut, priorite, categoryId } = req.body as {
      sujet?: string;
      description?: string;
      statut?: TicketStatus;
      priorite?: TicketPriority;
      categoryId?: string | null;
    };

    const updates: string[] = [];
    const params: unknown[] = [];
    let idx = 1;

    if (sujet !== undefined) {
      if (sujet.trim().length < 3) throw new ApiError(400, 'Sujet trop court', 'VALIDATION_ERROR');
      updates.push(`sujet = $${idx++}`);
      params.push(sujet.trim());
    }
    if (description !== undefined) {
      if (description.trim().length < 5) throw new ApiError(400, 'Description trop courte', 'VALIDATION_ERROR');
      updates.push(`description = $${idx++}`);
      params.push(description.trim());
    }
    if (statut !== undefined) {
      if (!perms.has('ticket.edit.status')) throw new ApiError(403, 'Permission insuffisante', 'FORBIDDEN');
      if (!TICKET_STATUSES.includes(statut)) throw new ApiError(400, 'Statut invalide', 'VALIDATION_ERROR');
      updates.push(`statut = $${idx++}`);
      params.push(statut);
      if (statut === 'resolu') updates.push(`resolved_at = now()`);
      if (statut === 'ferme') updates.push(`closed_at = now()`);
    }
    if (priorite !== undefined) {
      if (!perms.has('ticket.edit.priority')) throw new ApiError(403, 'Permission insuffisante', 'FORBIDDEN');
      if (!TICKET_PRIORITIES.includes(priorite)) throw new ApiError(400, 'Priorité invalide', 'VALIDATION_ERROR');
      updates.push(`priorite = $${idx++}`);
      params.push(priorite);
    }
    if (categoryId !== undefined) {
      if (!perms.has('ticket.edit.category')) throw new ApiError(403, 'Permission insuffisante', 'FORBIDDEN');
      updates.push(`category_id = $${idx++}`);
      params.push(categoryId);
    }

    if (updates.length === 0) {
      res.json({ ticket });
      return;
    }

    params.push(req.params.id);
    const updated = await queryOne<Ticket>(
      `UPDATE tickets SET ${updates.join(', ')} WHERE id = $${idx} RETURNING *`,
      params,
    );

    if (priorite !== undefined && updated) {
      await recomputeTicketDeadline(updated.id);
      const refreshed = await queryOne<Ticket>('SELECT * FROM tickets WHERE id = $1', [updated.id]);
      res.json({ ticket: refreshed ?? updated });
      return;
    }

    res.json({ ticket: updated });
  } catch (err) {
    next(err);
  }
});

ticketsRouter.post('/:id/assign', async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');
    const perms = await getUserPermissions(req.dbUser.id);
    if (!perms.has('ticket.assign.self')) throw new ApiError(403, 'Permission insuffisante', 'FORBIDDEN');

    const ticket = await queryOne<Ticket>('SELECT * FROM tickets WHERE id = $1', [req.params.id]);
    if (!ticket) throw new ApiError(404, 'Ticket non trouvé', 'TICKET_NOT_FOUND');

    const updated = await queryOne<Ticket>(
      `UPDATE tickets SET agent_id = $1, statut = CASE WHEN statut = 'nouveau' THEN 'ouvert' ELSE statut END WHERE id = $2 RETURNING *`,
      [req.dbUser.id, req.params.id],
    );

    res.json({ ticket: updated });
  } catch (err) {
    next(err);
  }
});

ticketsRouter.post('/:id/assign/:agentId', async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');
    const perms = await getUserPermissions(req.dbUser.id);
    if (!perms.has('ticket.assign.other')) throw new ApiError(403, 'Permission insuffisante', 'FORBIDDEN');

    const ticket = await queryOne<Ticket>('SELECT * FROM tickets WHERE id = $1', [req.params.id]);
    if (!ticket) throw new ApiError(404, 'Ticket non trouvé', 'TICKET_NOT_FOUND');

    const agent = await queryOne('SELECT id FROM users WHERE id = $1', [req.params.agentId]);
    if (!agent) throw new ApiError(400, 'Agent inexistant', 'USER_NOT_FOUND');

    const updated = await queryOne<Ticket>(
      `UPDATE tickets SET agent_id = $1, statut = CASE WHEN statut = 'nouveau' THEN 'ouvert' ELSE statut END WHERE id = $2 RETURNING *`,
      [req.params.agentId, req.params.id],
    );

    res.json({ ticket: updated });
  } catch (err) {
    next(err);
  }
});

ticketsRouter.patch('/:id/retention', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const { retention_until } = req.body as { retention_until?: string | null };
    let value: string | null = null;
    if (retention_until !== null && retention_until !== undefined) {
      const date = new Date(retention_until);
      if (Number.isNaN(date.getTime())) {
        throw new ApiError(400, 'Date de rétention invalide', 'VALIDATION_ERROR');
      }
      value = date.toISOString();
    }
    const ticket = await queryOne<Ticket>(
      'UPDATE tickets SET retention_until = $1 WHERE id = $2 RETURNING *',
      [value, req.params.id],
    );
    if (!ticket) throw new ApiError(404, 'Ticket non trouvé', 'TICKET_NOT_FOUND');
    res.json({ ticket });
  } catch (err) {
    next(err);
  }
});

ticketsRouter.post('/:id/close', requirePermission('ticket.close'), async (req, res, next) => {
  try {
    const ticket = await queryOne<Ticket>('SELECT * FROM tickets WHERE id = $1', [req.params.id]);
    if (!ticket) throw new ApiError(404, 'Ticket non trouvé', 'TICKET_NOT_FOUND');

    const updated = await queryOne<Ticket>(
      `UPDATE tickets SET statut = 'ferme', closed_at = now() WHERE id = $1 RETURNING *`,
      [req.params.id],
    );

    res.json({ ticket: updated });
  } catch (err) {
    next(err);
  }
});

ticketsRouter.delete('/:id', requirePermission('ticket.delete'), async (req, res, next) => {
  try {
    const ticket = await queryOne('SELECT id FROM tickets WHERE id = $1', [req.params.id]);
    if (!ticket) throw new ApiError(404, 'Ticket non trouvé', 'TICKET_NOT_FOUND');

    await query('DELETE FROM tickets WHERE id = $1', [req.params.id]);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
