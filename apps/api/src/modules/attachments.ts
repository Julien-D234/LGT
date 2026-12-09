import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Attachment } from '@ticketing/shared';
import { query, queryOne } from '../db';
import { authMiddleware } from '../middleware/auth';
import { getUserPermissions } from '../middleware/rbac';
import { ApiError } from '../middleware/errorHandler';
import { encryptBuffer, decryptBuffer } from '../utils/crypto';

export const attachmentsRouter = Router();

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const MAX_SIZE = 10 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/json',
  'application/zip',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, _file, cb) => {
    cb(null, `${crypto.randomUUID()}.enc`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_SIZE, files: 5 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME.has(file.mimetype)) cb(null, true);
    else cb(new ApiError(400, `Type de fichier non autorisé: ${file.mimetype}`, 'FILE_TYPE_REJECTED'));
  },
});

attachmentsRouter.use(authMiddleware);

async function canAccessTicket(userId: string, ticketId: string): Promise<boolean> {
  const perms = await getUserPermissions(userId);
  if (perms.has('ticket.view.group')) return true;
  const ticket = await queryOne<{ demandeur_id: string }>(
    'SELECT demandeur_id FROM tickets WHERE id = $1',
    [ticketId],
  );
  return !!ticket && ticket.demandeur_id === userId;
}

attachmentsRouter.post('/tickets/:ticketId', (req, res, next) => {
  upload.array('files', 5)(req, res, (err) => {
    if (err) next(err);
    else next();
  });
}, async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');
    const { ticketId } = req.params;
    if (!(await canAccessTicket(req.dbUser.id, ticketId))) {
      throw new ApiError(403, 'Accès refusé à ce ticket', 'FORBIDDEN');
    }
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (files.length === 0) throw new ApiError(400, 'Aucun fichier reçu', 'VALIDATION_ERROR');

    const created: Attachment[] = [];
    for (const file of files) {
      const filePath = path.join(UPLOAD_DIR, file.filename);
      const encrypted = encryptBuffer(await fs.promises.readFile(filePath));
      await fs.promises.writeFile(filePath, encrypted);
      const att = await queryOne<Attachment>(
        `INSERT INTO attachments (ticket_id, nom, taille, chemin_chiffre, mime_type, uploaded_by)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [ticketId, file.originalname, file.size, file.filename, file.mimetype, req.dbUser.id],
      );
      if (att) created.push(att);
    }
    res.status(201).json({ attachments: created });
  } catch (err) {
    next(err);
  }
});

attachmentsRouter.get('/tickets/:ticketId', async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');
    if (!(await canAccessTicket(req.dbUser.id, req.params.ticketId))) {
      throw new ApiError(403, 'Accès refusé à ce ticket', 'FORBIDDEN');
    }
    const rows = await query<Attachment>(
      'SELECT * FROM attachments WHERE ticket_id = $1 ORDER BY created_at ASC',
      [req.params.ticketId],
    );
    res.json({ attachments: rows });
  } catch (err) {
    next(err);
  }
});

attachmentsRouter.get('/:id', async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');
    const att = await queryOne<Attachment>('SELECT * FROM attachments WHERE id = $1', [req.params.id]);
    if (!att) throw new ApiError(404, 'Pièce jointe non trouvée', 'ATTACHMENT_NOT_FOUND');
    if (att.ticket_id && !(await canAccessTicket(req.dbUser.id, att.ticket_id))) {
      throw new ApiError(403, 'Accès refusé', 'FORBIDDEN');
    }
    const filePath = path.join(UPLOAD_DIR, att.chemin_chiffre);
    if (!fs.existsSync(filePath)) throw new ApiError(404, 'Fichier introuvable sur le disque', 'FILE_MISSING');
    const decrypted = decryptBuffer(await fs.promises.readFile(filePath));
    res.setHeader('Content-Type', att.mime_type);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(att.nom)}"`);
    res.send(decrypted);
  } catch (err) {
    next(err);
  }
});

attachmentsRouter.delete('/:id', async (req, res, next) => {
  try {
    if (!req.dbUser) throw new ApiError(401, 'Authentification requise', 'UNAUTHORIZED');
    const att = await queryOne<Attachment>('SELECT * FROM attachments WHERE id = $1', [req.params.id]);
    if (!att) throw new ApiError(404, 'Pièce jointe non trouvée', 'ATTACHMENT_NOT_FOUND');
    if (att.uploaded_by !== req.dbUser.id) {
      const perms = await getUserPermissions(req.dbUser.id);
      if (!perms.has('ticket.delete')) throw new ApiError(403, 'Permission insuffisante', 'FORBIDDEN');
    }
    await query('DELETE FROM attachments WHERE id = $1', [req.params.id]);
    const filePath = path.join(UPLOAD_DIR, att.chemin_chiffre);
    fs.promises.unlink(filePath).catch(() => undefined);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
