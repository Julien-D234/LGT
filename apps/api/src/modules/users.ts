import { Router } from 'express';
import type { User, UserGroupRole } from '@ticketing/shared';
import { query, queryOne } from '../db';
import { authMiddleware } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { ApiError } from '../middleware/errorHandler';

export const usersRouter = Router();

usersRouter.use(authMiddleware);

interface UserRow extends User {
  roles: { group_id: string; group_nom: string; role_id: string; role_nom: string }[];
}

usersRouter.get('/', requirePermission('user.view'), async (_req, res, next) => {
  try {
    const users = await query<User>('SELECT * FROM users ORDER BY nom');
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

usersRouter.get('/:id', requirePermission('user.view'), async (req, res, next) => {
  try {
    const user = await queryOne<User>('SELECT * FROM users WHERE id = $1', [req.params.id]);
    if (!user) throw new ApiError(404, 'Utilisateur non trouvé', 'USER_NOT_FOUND');

    const roles = await query<UserGroupRole & { group_nom: string; role_nom: string }>(
      `SELECT ugr.*, g.nom AS group_nom, r.nom AS role_nom
       FROM user_group_roles ugr
       JOIN groups g ON g.id = ugr.group_id
       JOIN roles r ON r.id = ugr.role_id
       WHERE ugr.user_id = $1`,
      [req.params.id],
    );

    res.json({ user: { ...user, roles } });
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/', requirePermission('user.manage'), async (req, res, next) => {
  try {
    const { email, nom, langue = 'fr' } = req.body as { email?: string; nom?: string; langue?: string };

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new ApiError(400, 'Email invalide', 'VALIDATION_ERROR');
    }
    if (!nom || nom.trim().length < 2) {
      throw new ApiError(400, 'Nom requis', 'VALIDATION_ERROR');
    }
    if (langue !== 'fr' && langue !== 'en') {
      throw new ApiError(400, 'Langue invalide (fr ou en)', 'VALIDATION_ERROR');
    }

    const user = await queryOne<User>(
      'INSERT INTO users (email, nom, langue) VALUES ($1, $2, $3) RETURNING *',
      [email.toLowerCase(), nom.trim(), langue],
    );

    res.status(201).json({ user });
  } catch (err) {
    if (err instanceof ApiError) return next(err);
    if (err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === '23505') {
      return next(new ApiError(409, 'Email déjà utilisé', 'DUPLICATE'));
    }
    next(err);
  }
});

usersRouter.patch('/:id', requirePermission('user.manage'), async (req, res, next) => {
  try {
    const existing = await queryOne<User>('SELECT * FROM users WHERE id = $1', [req.params.id]);
    if (!existing) throw new ApiError(404, 'Utilisateur non trouvé', 'USER_NOT_FOUND');

    const { nom, langue } = req.body as { nom?: string; langue?: string };
    const updates: string[] = [];
    const params: unknown[] = [];
    let idx = 1;

    if (nom !== undefined) {
      if (nom.trim().length < 2) throw new ApiError(400, 'Nom trop court', 'VALIDATION_ERROR');
      updates.push(`nom = $${idx++}`);
      params.push(nom.trim());
    }
    if (langue !== undefined) {
      if (langue !== 'fr' && langue !== 'en') throw new ApiError(400, 'Langue invalide', 'VALIDATION_ERROR');
      updates.push(`langue = $${idx++}`);
      params.push(langue);
    }

    if (updates.length === 0) {
      res.json({ user: existing });
      return;
    }

    params.push(req.params.id);
    const updated = await queryOne<User>(
      `UPDATE users SET ${updates.join(', ')} WHERE id = $${idx} RETURNING *`,
      params,
    );
    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/:id/roles', requirePermission('user.manage', 'role.manage'), async (req, res, next) => {
  try {
    const { groupId, roleId } = req.body as { groupId?: string; roleId?: string };
    if (!groupId || !roleId) throw new ApiError(400, 'groupId et roleId requis', 'VALIDATION_ERROR');

    const user = await queryOne('SELECT id FROM users WHERE id = $1', [req.params.id]);
    if (!user) throw new ApiError(404, 'Utilisateur non trouvé', 'USER_NOT_FOUND');

    const group = await queryOne('SELECT id FROM groups WHERE id = $1', [groupId]);
    if (!group) throw new ApiError(400, 'Groupe inexistant', 'GROUP_NOT_FOUND');

    const role = await queryOne('SELECT id FROM roles WHERE id = $1', [roleId]);
    if (!role) throw new ApiError(400, 'Rôle inexistant', 'ROLE_NOT_FOUND');

    await query(
      `INSERT INTO user_group_roles (user_id, group_id, role_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [req.params.id, groupId, roleId],
    );

    const roles = await query(
      `SELECT ugr.*, g.nom AS group_nom, r.nom AS role_nom
       FROM user_group_roles ugr
       JOIN groups g ON g.id = ugr.group_id
       JOIN roles r ON r.id = ugr.role_id
       WHERE ugr.user_id = $1`,
      [req.params.id],
    );

    res.status(201).json({ roles });
  } catch (err) {
    next(err);
  }
});

usersRouter.delete('/:id/roles/:groupId/:roleId', requirePermission('user.manage', 'role.manage'), async (req, res, next) => {
  try {
    await query(
      'DELETE FROM user_group_roles WHERE user_id = $1 AND group_id = $2 AND role_id = $3',
      [req.params.id, req.params.groupId, req.params.roleId],
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

usersRouter.delete('/:id', requirePermission('user.manage'), async (req, res, next) => {
  try {
    const existing = await queryOne('SELECT id FROM users WHERE id = $1', [req.params.id]);
    if (!existing) throw new ApiError(404, 'Utilisateur non trouvé', 'USER_NOT_FOUND');

    await query('DELETE FROM users WHERE id = $1', [req.params.id]);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
