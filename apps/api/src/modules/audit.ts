import { Router } from 'express';
import type { AuditLog } from '@ticketing/shared';
import { query } from '../db';
import { authMiddleware } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { ApiError } from '../middleware/errorHandler';

export const auditRouter = Router();

auditRouter.use(authMiddleware);
auditRouter.use(requirePermission('audit.view'));

interface AuditRow extends AuditLog {
  user_email: string | null;
  user_nom: string | null;
}

auditRouter.get('/', async (req, res, next) => {
  try {
    const { entite, entiteId, userId, action, page = '1', limit = '50' } = req.query;
    const conditions: string[] = [];
    const params: unknown[] = [];
    let idx = 1;

    if (typeof entite === 'string' && entite) {
      conditions.push(`a.entite = $${idx++}`);
      params.push(entite);
    }
    if (typeof entiteId === 'string' && entiteId) {
      conditions.push(`a.entite_id = $${idx++}`);
      params.push(entiteId);
    }
    if (typeof userId === 'string' && userId) {
      conditions.push(`a.user_id = $${idx++}`);
      params.push(userId);
    }
    if (typeof action === 'string' && action) {
      conditions.push(`a.action = $${idx++}`);
      params.push(action);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const pageNum = Math.max(1, parseInt(page as string, 10));
    const limitNum = Math.min(200, Math.max(1, parseInt(limit as string, 10)));
    const offset = (pageNum - 1) * limitNum;

    const countRows = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM audit_log a ${where}`,
      params,
    );
    const total = parseInt(countRows[0]?.count ?? '0', 10);

    const rows = await query<AuditRow>(
      `SELECT a.*, u.email AS user_email, u.nom AS user_nom
       FROM audit_log a LEFT JOIN users u ON u.id = a.user_id
       ${where}
       ORDER BY a.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limitNum, offset],
    );

    res.json({ logs: rows, total, page: pageNum, limit: limitNum });
  } catch (err) {
    next(err);
  }
});

auditRouter.get('/:id', async (req, res, next) => {
  try {
    const rows = await query<AuditRow>(
      `SELECT a.*, u.email AS user_email, u.nom AS user_nom
       FROM audit_log a LEFT JOIN users u ON u.id = a.user_id
       WHERE a.id = $1`,
      [req.params.id],
    );
    if (rows.length === 0) throw new ApiError(404, 'Entrée d’audit non trouvée', 'AUDIT_NOT_FOUND');
    res.json({ log: rows[0] });
  } catch (err) {
    next(err);
  }
});
