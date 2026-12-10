import { Router } from 'express';
import type { SlaPolicy, TicketPriority } from '@ticketing/shared';
import { TICKET_PRIORITIES } from '@ticketing/shared';
import { query, queryOne } from '../db';
import { authMiddleware } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { ApiError } from '../middleware/errorHandler';

export const slaRouter = Router();

slaRouter.use(authMiddleware);

export const SLA_FALLBACK_HOURS = 72;
export const SLA_FALLBACK_ALERTE_HEURES = 12;

interface SlaPolicyRow extends SlaPolicy {
  group_nom: string | null;
}

/**
 * Calcule la deadline SLA d'un ticket à sa création.
 * Ordre de résolution : policy du groupe + priorité → policy globale + priorité → fallback.
 */
export async function computeSlaDeadline(
  groupId: string,
  priorite: TicketPriority,
  from: Date = new Date(),
): Promise<{ deadline: Date; alerteAvantHeures: number }> {
  const policy = await queryOne<{ delai_resolution_heures: number; alerte_avant_heures: number }>(
    `SELECT delai_resolution_heures, alerte_avant_heures FROM sla_policies
     WHERE active = true AND priorite = $1
       AND (group_id = $2 OR group_id IS NULL)
     ORDER BY (group_id IS NULL) ASC
     LIMIT 1`,
    [priorite, groupId],
  );
  const heures = policy?.delai_resolution_heures ?? SLA_FALLBACK_HOURS;
  const alerte = policy?.alerte_avant_heures ?? SLA_FALLBACK_ALERTE_HEURES;
  const deadline = new Date(from.getTime() + heures * 3600 * 1000);
  return { deadline, alerteAvantHeures: alerte };
}

export async function recomputeTicketDeadline(ticketId: string): Promise<void> {
  const ticket = await queryOne<{ group_id: string; priorite: TicketPriority; created_at: Date }>(
    'SELECT group_id, priorite, created_at FROM tickets WHERE id = $1',
    [ticketId],
  );
  if (!ticket) return;
  const { deadline } = await computeSlaDeadline(ticket.group_id, ticket.priorite, new Date(ticket.created_at));
  await query('UPDATE tickets SET sla_deadline = $1, sla_warning_sent_at = NULL, sla_breached_at = NULL WHERE id = $2', [
    deadline,
    ticketId,
  ]);
}

slaRouter.get('/', requirePermission('group.view'), async (req, res, next) => {
  try {
    const rows = await query<SlaPolicyRow>(
      `SELECT p.*, g.nom AS group_nom FROM sla_policies p
       LEFT JOIN groups g ON g.id = p.group_id
       ORDER BY (p.group_id IS NULL) DESC, g.nom ASC, p.priorite ASC`,
    );
    res.json({ policies: rows });
  } catch (err) {
    next(err);
  }
});

slaRouter.post('/', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const { groupId = null, priorite, delaiResolutionHeures, alerteAvantHeures } = req.body as {
      groupId?: string | null;
      priorite?: TicketPriority;
      delaiResolutionHeures?: number;
      alerteAvantHeures?: number;
    };

    if (!priorite || !TICKET_PRIORITIES.includes(priorite)) {
      throw new ApiError(400, 'Priorité invalide', 'VALIDATION_ERROR');
    }
    const delai = Number(delaiResolutionHeures);
    const alerte = Number(alerteAvantHeures);
    if (!Number.isInteger(delai) || delai <= 0) {
      throw new ApiError(400, 'delaiResolutionHeures doit être un entier > 0', 'VALIDATION_ERROR');
    }
    if (!Number.isInteger(alerte) || alerte < 0) {
      throw new ApiError(400, 'alerteAvantHeures doit être un entier >= 0', 'VALIDATION_ERROR');
    }
    if (groupId) {
      const group = await queryOne('SELECT id FROM groups WHERE id = $1', [groupId]);
      if (!group) throw new ApiError(400, 'Groupe inexistant', 'GROUP_NOT_FOUND');
    }

    const policy = await queryOne<SlaPolicy>(
      `INSERT INTO sla_policies (group_id, priorite, delai_resolution_heures, alerte_avant_heures)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [groupId ?? null, priorite, delai, alerte],
    );
    res.status(201).json({ policy });
  } catch (err) {
    next(err);
  }
});

slaRouter.put('/:id', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const { delaiResolutionHeures, alerteAvantHeures, active } = req.body as {
      delaiResolutionHeures?: number;
      alerteAvantHeures?: number;
      active?: boolean;
    };
    const existing = await queryOne<SlaPolicy>('SELECT * FROM sla_policies WHERE id = $1', [req.params.id]);
    if (!existing) throw new ApiError(404, 'Policy SLA non trouvée', 'SLA_NOT_FOUND');

    if (delaiResolutionHeures !== undefined && (!Number.isInteger(delaiResolutionHeures) || delaiResolutionHeures <= 0)) {
      throw new ApiError(400, 'delaiResolutionHeures doit être un entier > 0', 'VALIDATION_ERROR');
    }
    if (alerteAvantHeures !== undefined && (!Number.isInteger(alerteAvantHeures) || alerteAvantHeures < 0)) {
      throw new ApiError(400, 'alerteAvantHeures doit être un entier >= 0', 'VALIDATION_ERROR');
    }

    const policy = await queryOne<SlaPolicy>(
      `UPDATE sla_policies SET
         delai_resolution_heures = $1,
         alerte_avant_heures = $2,
         active = $3,
         updated_at = now()
       WHERE id = $4 RETURNING *`,
      [
        delaiResolutionHeures ?? existing.delai_resolution_heures,
        alerteAvantHeures ?? existing.alerte_avant_heures,
        active ?? existing.active,
        req.params.id,
      ],
    );
    res.json({ policy });
  } catch (err) {
    next(err);
  }
});

slaRouter.delete('/:id', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const deleted = await queryOne('DELETE FROM sla_policies WHERE id = $1 RETURNING id', [req.params.id]);
    if (!deleted) throw new ApiError(404, 'Policy SLA non trouvée', 'SLA_NOT_FOUND');
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
