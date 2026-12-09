import type { Request, Response, NextFunction } from 'express';
import { query } from '../db';

export async function auditMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const userId = (req as Request & { user?: { sub: string } }).user?.sub;

  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
    try {
      await query(
        `INSERT INTO audit_log (user_id, action, entite, entite_id, ip, detail)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          userId ?? null,
          req.method,
          req.path.split('/').filter(Boolean)[1] ?? 'unknown',
          req.params.id ?? '',
          req.ip ?? null,
          JSON.stringify({ body: req.method === 'DELETE' ? undefined : req.body }),
        ],
      );
    } catch (err) {
      console.error("Erreur lors de l'audit log:", err);
    }
  }

  next();
}
