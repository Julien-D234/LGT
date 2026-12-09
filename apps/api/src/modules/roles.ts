import { Router } from 'express';
import type { Permission, Role } from '@ticketing/shared';
import { ALL_PERMISSIONS } from '@ticketing/shared';
import { query, queryOne } from '../db';
import { authMiddleware } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { ApiError } from '../middleware/errorHandler';

export const rolesRouter = Router();

rolesRouter.use(authMiddleware);

rolesRouter.get('/', requirePermission('role.view'), async (_req, res, next) => {
  try {
    const roles = await query<Role>('SELECT * FROM roles ORDER BY nom');
    res.json({ roles, allPermissions: ALL_PERMISSIONS });
  } catch (err) {
    next(err);
  }
});

rolesRouter.get('/:id', requirePermission('role.view'), async (req, res, next) => {
  try {
    const role = await queryOne<Role>('SELECT * FROM roles WHERE id = $1', [req.params.id]);
    if (!role) throw new ApiError(404, 'Rôle non trouvé', 'ROLE_NOT_FOUND');
    res.json({ role });
  } catch (err) {
    next(err);
  }
});

rolesRouter.post('/', requirePermission('role.manage'), async (req, res, next) => {
  try {
    const { nom, description, permissions } = req.body as {
      nom?: string;
      description?: string;
      permissions?: Permission[];
    };

    if (!nom || nom.trim().length < 2) throw new ApiError(400, 'Nom requis', 'VALIDATION_ERROR');
    if (!Array.isArray(permissions)) throw new ApiError(400, 'permissions requis (tableau)', 'VALIDATION_ERROR');

    const invalid = permissions.filter((p) => !ALL_PERMISSIONS.includes(p));
    if (invalid.length > 0) {
      throw new ApiError(400, `Permissions invalides: ${invalid.join(', ')}`, 'VALIDATION_ERROR');
    }

    const role = await queryOne<Role>(
      `INSERT INTO roles (nom, description, permissions, is_system) VALUES ($1, $2, $3, false) RETURNING *`,
      [nom.trim(), description ?? null, permissions],
    );

    res.status(201).json({ role });
  } catch (err) {
    if (err instanceof ApiError) return next(err);
    if (err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === '23505') {
      return next(new ApiError(409, 'Nom de rôle déjà utilisé', 'DUPLICATE'));
    }
    next(err);
  }
});

rolesRouter.patch('/:id', requirePermission('role.manage'), async (req, res, next) => {
  try {
    const existing = await queryOne<Role>('SELECT * FROM roles WHERE id = $1', [req.params.id]);
    if (!existing) throw new ApiError(404, 'Rôle non trouvé', 'ROLE_NOT_FOUND');
    if (existing.is_system) throw new ApiError(403, 'Rôle système non modifiable', 'FORBIDDEN');

    const { nom, description, permissions } = req.body as {
      nom?: string;
      description?: string | null;
      permissions?: Permission[];
    };

    const updates: string[] = [];
    const params: unknown[] = [];
    let idx = 1;

    if (nom !== undefined) {
      if (nom.trim().length < 2) throw new ApiError(400, 'Nom trop court', 'VALIDATION_ERROR');
      updates.push(`nom = $${idx++}`);
      params.push(nom.trim());
    }
    if (description !== undefined) {
      updates.push(`description = $${idx++}`);
      params.push(description);
    }
    if (permissions !== undefined) {
      const invalid = permissions.filter((p) => !ALL_PERMISSIONS.includes(p));
      if (invalid.length > 0) {
        throw new ApiError(400, `Permissions invalides: ${invalid.join(', ')}`, 'VALIDATION_ERROR');
      }
      updates.push(`permissions = $${idx++}`);
      params.push(permissions);
    }

    if (updates.length === 0) {
      res.json({ role: existing });
      return;
    }

    params.push(req.params.id);
    const updated = await queryOne<Role>(
      `UPDATE roles SET ${updates.join(', ')} WHERE id = $${idx} RETURNING *`,
      params,
    );
    res.json({ role: updated });
  } catch (err) {
    next(err);
  }
});

rolesRouter.delete('/:id', requirePermission('role.manage'), async (req, res, next) => {
  try {
    const existing = await queryOne<Role>('SELECT * FROM roles WHERE id = $1', [req.params.id]);
    if (!existing) throw new ApiError(404, 'Rôle non trouvé', 'ROLE_NOT_FOUND');
    if (existing.is_system) throw new ApiError(403, 'Rôle système non supprimable', 'FORBIDDEN');

    await query('DELETE FROM roles WHERE id = $1', [req.params.id]);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
