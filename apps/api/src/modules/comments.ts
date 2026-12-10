import { Router } from 'express';
import type { Comment } from '@ticketing/shared';
import { query, queryOne } from '../db';
import { authMiddleware } from '../middleware/auth';
import { getUserPermissions } from '../middleware/rbac';
import { ApiError } from '../middleware/errorHandler';
import { notifyNewComment } from './notifications';

export const commentsRouter = Router();

commentsRouter.use(authMiddleware);

interface CommentRow extends Comment {
  auteur_email: string;
  auteur_nom: string;
}

async function getTicketDemandeurId(ticketId: string): Promise<string | null> {
  const row = await queryOne<{ demandeur_id: string }>(
    'SELECT demandeur_id FROM tickets WHERE id = $1',
    [ticketId],
  );
  return row?.demandeur_id ?? null;
}

commentsRouter.get('/ticket/:ticketId', async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');
    const perms = await getUserPermissions(req.dbUser.id);

    const isInternal = req.query.internal === 'true';
    const demandeurId = await getTicketDemandeurId(req.params.ticketId);
    if (!demandeurId) throw new ApiError(404, 'Ticket non trouvé', 'TICKET_NOT_FOUND');

    const canViewGroup = perms.has('ticket.view.group');
    const isOwner = perms.has('ticket.view.own') && demandeurId === req.dbUser.id;
    if (!canViewGroup && !isOwner) {
      throw new ApiError(403, 'Accès refusé à ce ticket', 'FORBIDDEN');
    }

    const conditions = ['c.ticket_id = $1'];
    const params: unknown[] = [req.params.ticketId];

    if (!perms.has('ticket.comment.internal')) {
      conditions.push('c.is_public = true');
    } else if (!isInternal) {
      conditions.push('c.is_public = true');
    }

    const rows = await query<CommentRow>(
      `SELECT c.*, u.email AS auteur_email, u.nom AS auteur_nom
       FROM comments c JOIN users u ON u.id = c.auteur_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY c.created_at ASC`,
      params,
    );

    res.json({ comments: rows });
  } catch (err) {
    next(err);
  }
});

commentsRouter.post('/ticket/:ticketId', async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');
    const perms = await getUserPermissions(req.dbUser.id);

    const { contenu, isPublic = true } = req.body as { contenu?: string; isPublic?: boolean };
    if (!contenu || contenu.trim().length < 2) {
      throw new ApiError(400, 'Contenu requis (2 caractères min)', 'VALIDATION_ERROR');
    }

    const demandeurId = await getTicketDemandeurId(req.params.ticketId);
    if (!demandeurId) throw new ApiError(404, 'Ticket non trouvé', 'TICKET_NOT_FOUND');

    const isOwner = demandeurId === req.dbUser.id;
    const canCommentGroup = perms.has('ticket.comment.group');
    const canCommentOwn = perms.has('ticket.comment.own') && isOwner;

    if (!canCommentGroup && !canCommentOwn) {
      throw new ApiError(403, 'Permission de commenter insuffisante', 'FORBIDDEN');
    }

    let finalIsPublic = isPublic;
    if (!isPublic && !perms.has('ticket.comment.internal')) {
      finalIsPublic = true;
    }

    const comment = await queryOne<Comment>(
      `INSERT INTO comments (ticket_id, auteur_id, contenu, is_public)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [req.params.ticketId, req.dbUser.id, contenu.trim(), finalIsPublic],
    );

    if (comment) notifyNewComment(comment).catch(() => undefined);

    res.status(201).json({ comment });
  } catch (err) {
    next(err);
  }
});

commentsRouter.patch('/:id', async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');

    const existing = await queryOne<Comment>('SELECT * FROM comments WHERE id = $1', [req.params.id]);
    if (!existing) throw new ApiError(404, 'Commentaire non trouvé', 'COMMENT_NOT_FOUND');
    if (existing.auteur_id !== req.dbUser.id) {
      throw new ApiError(403, 'Seul l’auteur peut modifier son commentaire', 'FORBIDDEN');
    }

    const { contenu } = req.body as { contenu?: string };
    if (!contenu || contenu.trim().length < 2) {
      throw new ApiError(400, 'Contenu requis', 'VALIDATION_ERROR');
    }

    const updated = await queryOne<Comment>(
      'UPDATE comments SET contenu = $1 WHERE id = $2 RETURNING *',
      [contenu.trim(), req.params.id],
    );

    res.json({ comment: updated });
  } catch (err) {
    next(err);
  }
});

commentsRouter.delete('/:id', async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');
    const perms = await getUserPermissions(req.dbUser.id);

    const existing = await queryOne<Comment>('SELECT * FROM comments WHERE id = $1', [req.params.id]);
    if (!existing) throw new ApiError(404, 'Commentaire non trouvé', 'COMMENT_NOT_FOUND');

    if (existing.auteur_id !== req.dbUser.id && !perms.has('ticket.delete')) {
      throw new ApiError(403, 'Permission insuffisante', 'FORBIDDEN');
    }

    await query('DELETE FROM comments WHERE id = $1', [req.params.id]);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
