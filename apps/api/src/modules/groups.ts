import { Router } from 'express';
import type { Group } from '@ticketing/shared';
import { query, queryOne } from '../db';
import { authMiddleware } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { ApiError } from '../middleware/errorHandler';

export const groupsRouter = Router();

let cachedGroups: Group[] | null = null;

async function loadGroups(): Promise<Group[]> {
  if (cachedGroups) return cachedGroups;
  cachedGroups = await query<Group>('SELECT * FROM groups ORDER BY nom');
  return cachedGroups;
}

groupsRouter.use(authMiddleware);

groupsRouter.get('/', requirePermission('group.view'), async (_req, res, next) => {
  try {
    const groups = await loadGroups();
    res.json({ groups });
  } catch (err) {
    next(err);
  }
});

groupsRouter.get('/:id', requirePermission('group.view'), async (req, res, next) => {
  try {
    const group = await queryOne<Group>('SELECT * FROM groups WHERE id = $1', [req.params.id]);
    if (!group) throw new ApiError(404, 'Groupe non trouvé', 'GROUP_NOT_FOUND');
    res.json({ group });
  } catch (err) {
    next(err);
  }
});

groupsRouter.post('/', requirePermission('group.manage'), async (req, res, next) => {
  try {
    const { nom, slug, emailInbound } = req.body as {
      nom?: string;
      slug?: string;
      emailInbound?: string;
    };

    if (!nom || nom.trim().length < 2) throw new ApiError(400, 'Nom requis', 'VALIDATION_ERROR');
    if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
      throw new ApiError(400, 'Slug requis (minuscules, chiffres, tirets)', 'VALIDATION_ERROR');
    }

    const group = await queryOne<Group>(
      `INSERT INTO groups (nom, slug, email_inbound) VALUES ($1, $2, $3) RETURNING *`,
      [nom.trim(), slug, emailInbound ?? null],
    );

    cachedGroups = null;
    res.status(201).json({ group });
  } catch (err) {
    if (err instanceof ApiError) return next(err);
    if (err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === '23505') {
      return next(new ApiError(409, 'Slug ou email déjà utilisé', 'DUPLICATE'));
    }
    next(err);
  }
});

groupsRouter.patch('/:id', requirePermission('group.manage'), async (req, res, next) => {
  try {
    const existing = await queryOne<Group>('SELECT * FROM groups WHERE id = $1', [req.params.id]);
    if (!existing) throw new ApiError(404, 'Groupe non trouvé', 'GROUP_NOT_FOUND');

    const { nom, emailInbound } = req.body as { nom?: string; emailInbound?: string | null };
    const updates: string[] = [];
    const params: unknown[] = [];
    let idx = 1;

    if (nom !== undefined) {
      if (nom.trim().length < 2) throw new ApiError(400, 'Nom trop court', 'VALIDATION_ERROR');
      updates.push(`nom = $${idx++}`);
      params.push(nom.trim());
    }
    if (emailInbound !== undefined) {
      updates.push(`email_inbound = $${idx++}`);
      params.push(emailInbound);
    }

    if (updates.length === 0) {
      res.json({ group: existing });
      return;
    }

    params.push(req.params.id);
    const updated = await queryOne<Group>(
      `UPDATE groups SET ${updates.join(', ')} WHERE id = $${idx} RETURNING *`,
      params,
    );

    cachedGroups = null;
    res.json({ group: updated });
  } catch (err) {
    next(err);
  }
});

groupsRouter.delete('/:id', requirePermission('group.manage'), async (req, res, next) => {
  try {
    const existing = await queryOne('SELECT id FROM groups WHERE id = $1', [req.params.id]);
    if (!existing) throw new ApiError(404, 'Groupe non trouvé', 'GROUP_NOT_FOUND');

    await query('DELETE FROM groups WHERE id = $1', [req.params.id]);
    cachedGroups = null;
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
