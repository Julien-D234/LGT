import { Router } from 'express';
import type { User } from '@ticketing/shared';
import { query, queryOne } from '../db';
import { authMiddleware } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { ApiError } from '../middleware/errorHandler';

export const rgpdRouter = Router();

rgpdRouter.use(authMiddleware);

rgpdRouter.get('/export', async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');
    const userId = req.dbUser.id;

    const user = await queryOne(
      'SELECT id, email, nom, langue, created_at FROM users WHERE id = $1',
      [userId],
    );
    const roles = await query(
      `SELECT ugr.group_id, g.nom AS group_nom, ugr.role_id, r.nom AS role_nom
       FROM user_group_roles ugr
       JOIN groups g ON g.id = ugr.group_id
       JOIN roles r ON r.id = ugr.role_id
       WHERE ugr.user_id = $1`,
      [userId],
    );
    const tickets = await query('SELECT * FROM tickets WHERE demandeur_id = $1 OR agent_id = $1', [userId]);
    const comments = await query('SELECT * FROM comments WHERE auteur_id = $1', [userId]);
    const notifications = await query('SELECT * FROM notifications WHERE user_id = $1', [userId]);
    const attachments = await query(
      'SELECT id, ticket_id, comment_id, nom, taille, mime_type, created_at FROM attachments WHERE uploaded_by = $1',
      [userId],
    );

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="lgt-export-rgpd-${new Date().toISOString().slice(0, 10)}.json"`,
    );
    res.json({
      export_date: new Date().toISOString(),
      raison: 'Export RGPD — droit d’accès (art. 15 RGPD)',
      utilisateur: user,
      roles,
      tickets,
      commentaires: comments,
      notifications,
      pieces_jointes: attachments,
    });
  } catch (err) {
    next(err);
  }
});

export async function eraseUser(userId: string, byUserId: string | null): Promise<User> {
  const user = await queryOne<User>('SELECT * FROM users WHERE id = $1', [userId]);
  if (!user) throw new ApiError(404, 'Utilisateur non trouvé', 'USER_NOT_FOUND');

  await query(
    `UPDATE users SET email = $1, nom = 'Compte supprimé', auth0_sub = NULL WHERE id = $2`,
    [`supprime-${userId}@rgpd.local`, userId],
  );
  await query('UPDATE magic_tokens SET revoque = true WHERE email = $1', [user.email]);
  await query(
    `INSERT INTO audit_log (user_id, action, entite, entite_id, detail)
     VALUES ($1, 'RGPD_ERASE', 'users', $2, $3)`,
    [byUserId, userId, JSON.stringify({ email: user.email })],
  );

  const updated = await queryOne<User>('SELECT * FROM users WHERE id = $1', [userId]);
  if (!updated) throw new ApiError(500, 'Échec de l’effacement', 'ERASE_FAILED');
  return updated;
}

rgpdRouter.post('/erase', async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');
    const user = await eraseUser(req.dbUser.id, req.dbUser.id);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

rgpdRouter.post('/erase/:userId', requirePermission('user.manage'), async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');
    const user = await eraseUser(req.params.userId, req.dbUser.id);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});
