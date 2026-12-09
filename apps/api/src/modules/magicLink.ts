import { createHash, randomUUID } from 'crypto';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { query, queryOne } from '../db';
import { authMiddleware } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { ApiError } from '../middleware/errorHandler';
import { MAGIC_TOKEN_TTL_DAYS } from '@ticketing/shared';

export const magicLinkRouter = Router();

interface MagicTokenRow {
  id: string;
  email: string;
  token_hash: string;
  expire_le: Date;
  revoque: boolean;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

magicLinkRouter.post(
  '/request',
  authMiddleware,
  requirePermission('ticket.view.group'),
  async (req, res, next) => {
    try {
      const { email, ticketIds } = req.body as { email?: string; ticketIds?: string[] };

      if (!email || typeof email !== 'string') {
        throw new ApiError(400, 'Email requis', 'VALIDATION_ERROR');
      }
      if (!Array.isArray(ticketIds) || ticketIds.length === 0) {
        throw new ApiError(400, 'Au moins un ticket requis', 'VALIDATION_ERROR');
      }

      const jti = randomUUID();
      const token = jwt.sign({ email, jti, scope: 'magic' }, config.magicTokenSecret, {
        algorithm: 'HS256',
        expiresIn: `${MAGIC_TOKEN_TTL_DAYS}d`,
      });

      const expireLe = new Date(Date.now() + MAGIC_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
      const row = await queryOne<MagicTokenRow>(
        `INSERT INTO magic_tokens (email, token_hash, expire_le) VALUES ($1, $2, $3) RETURNING *`,
        [email.toLowerCase(), hashToken(token), expireLe],
      );

      if (row) {
        await query(
          `INSERT INTO magic_token_tickets (magic_token_id, ticket_id)
           SELECT $1, unnest($2::uuid[]) ON CONFLICT DO NOTHING`,
          [row.id, ticketIds],
        );
      }

      res.status(201).json({ magicLink: `/t/${token}` });
    } catch (err) {
      next(err);
    }
  },
);

magicLinkRouter.get('/verify', async (req, res, next) => {
  try {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    if (!token) {
      throw new ApiError(400, 'Token requis', 'VALIDATION_ERROR');
    }

    let payload: { email?: string; jti?: string };
    try {
      payload = jwt.verify(token, config.magicTokenSecret, { algorithms: ['HS256'] }) as {
        email?: string;
        jti?: string;
      };
    } catch {
      throw new ApiError(401, 'Lien invalide ou expiré', 'MAGIC_TOKEN_INVALID');
    }

    const row = await queryOne<MagicTokenRow>(
      'SELECT * FROM magic_tokens WHERE token_hash = $1',
      [hashToken(token)],
    );

    if (!row || row.revoque || new Date(row.expire_le) < new Date()) {
      throw new ApiError(401, 'Lien invalide, révoqué ou expiré', 'MAGIC_TOKEN_INVALID');
    }

    const tickets = await query<{ id: string; numero: string; sujet: string; statut: string }>(
      `SELECT t.id, t.numero, t.sujet, t.statut
       FROM magic_token_tickets mtt JOIN tickets t ON t.id = mtt.ticket_id
       WHERE mtt.magic_token_id = $1 ORDER BY t.created_at DESC`,
      [row.id],
    );

    res.json({ email: row.email, tickets });
  } catch (err) {
    next(err);
  }
});
