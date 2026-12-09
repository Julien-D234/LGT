import { Router } from 'express';
import crypto from 'node:crypto';
import { config } from '../config';
import { query, queryOne } from '../db';
import { ApiError } from '../middleware/errorHandler';
import { notifyTicketCreated, notifyNewComment } from './notifications';

export const emailRouter = Router();

interface BrevoEmail {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export async function sendEmail(email: BrevoEmail): Promise<boolean> {
  if (!config.brevo.apiKey) {
    console.log(`[email:dev] To: ${email.to} | Subject: ${email.subject}`);
    return false;
  }
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': config.brevo.apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { email: config.brevo.senderEmail, name: config.brevo.senderName },
      to: [{ email: email.to }],
      subject: email.subject,
      textContent: email.text,
      htmlContent: email.html ?? undefined,
    }),
  });
  if (!res.ok) {
    console.error(`[brevo] échec envoi (${res.status}): ${await res.text()}`);
    return false;
  }
  return true;
}

export async function sendTicketCreatedEmail(ticket: {
  numero: string;
  sujet: string;
  demandeurEmail: string;
}): Promise<void> {
  await sendEmail({
    to: ticket.demandeurEmail,
    subject: `[LGT] Ticket ${ticket.numero} créé`,
    text: `Bonjour,\n\nVotre ticket ${ticket.numero} « ${ticket.sujet} » a bien été créé.\n\nCordialement,\nLGT Support`,
    html: `<p>Bonjour,</p><p>Votre ticket <strong>${ticket.numero}</strong> « ${ticket.sujet} » a bien été créé.</p><p>Cordialement,<br>LGT Support</p>`,
  });
}

interface InboundEmail {
  from: string;
  fromName?: string;
  subject?: string;
  text?: string;
  html?: string;
  deliveredTo?: string;
  messageId?: string;
  inReplyTo?: string;
  references?: string[];
  date?: string;
}

function extractHeader(headers: Record<string, string> | undefined, name: string): string | undefined {
  if (!headers) return undefined;
  const key = Object.keys(headers).find((k) => k.toLowerCase() === name.toLowerCase());
  return key ? headers[key] : undefined;
}

function extractMessageId(raw: string | undefined): string | null {
  if (!raw) return null;
  const match = raw.match(/<([^>]+)>/);
  return match ? match[1] : raw.trim() || null;
}

export function routeInboundEmail(email: InboundEmail): { action: 'create' | 'comment'; groupId?: string; parentMessageId?: string } {
  const refs = [...(email.references ?? [])];
  if (email.inReplyTo) refs.push(email.inReplyTo);
  const messageIds = refs
    .map(extractMessageId)
    .filter((id): id is string => id !== null);
  if (messageIds.length > 0) {
    return { action: 'comment', parentMessageId: messageIds[0] };
  }
  return { action: 'create' };
}

emailRouter.post('/webhooks/brevo/inbound', async (req, res, next) => {
  try {
    const secret = req.headers['x-brevo-secret'] as string | undefined;
    if (config.brevo.inboundWebhookSecret && secret !== config.brevo.inboundWebhookSecret) {
      throw new ApiError(401, 'Signature webhook invalide', 'WEBHOOK_UNAUTHORIZED');
    }

    const payload = req.body as {
      from?: { email?: string; name?: string };
      headers?: Record<string, string>;
      subject?: string;
      text?: string;
      html?: string;
      raw?: { headers?: Record<string, string> };
    };

    const headers = payload.headers ?? payload.raw?.headers ?? {};
    const inbound: InboundEmail = {
      from: payload.from?.email ?? extractHeader(headers, 'From') ?? 'inconnu@lgt.local',
      fromName: payload.from?.name ?? extractHeader(headers, 'From'),
      subject: payload.subject ?? extractHeader(headers, 'Subject') ?? '(sans sujet)',
      text: payload.text ?? '',
      html: payload.html,
      deliveredTo: extractHeader(headers, 'Delivered-To') ?? extractHeader(headers, 'X-Original-To'),
      messageId: extractMessageId(extractHeader(headers, 'Message-ID')) ?? undefined,
      inReplyTo: extractMessageId(extractHeader(headers, 'In-Reply-To')) ?? undefined,
      references: (extractHeader(headers, 'References') ?? '')
        .split(/\s+/)
        .filter(Boolean),
    };

    if (!inbound.text && !inbound.html) {
      throw new ApiError(400, 'Email vide', 'VALIDATION_ERROR');
    }

    const routing = routeInboundEmail(inbound);

    if (routing.action === 'comment' && routing.parentMessageId) {
      const parent = await queryOne<{ id: string; numero: string }>(
        'SELECT id, numero FROM tickets WHERE email_message_id = $1',
        [routing.parentMessageId],
      );
      if (!parent) {
        res.status(202).json({ ok: true, ignored: 'parent_inconnu' });
        return;
      }
      const author = await queryOne<{ id: string }>(
        'SELECT id FROM users WHERE email = $1',
        [inbound.from],
      );
      if (!author) {
        res.status(202).json({ ok: true, ignored: 'expediteur_inconnu' });
        return;
      }
      const contenu = inbound.text || (inbound.html ?? '').replace(/<[^>]+>/g, ' ').trim();
      const comment = await queryOne<{ id: string; ticket_id: string; auteur_id: string; contenu: string; is_public: boolean }>(
        `INSERT INTO comments (ticket_id, auteur_id, contenu, is_public)
         VALUES ($1, $2, $3, true) RETURNING *`,
        [parent.id, author.id, contenu.slice(0, 5000)],
      );
      if (comment) await notifyNewComment(comment);
      res.status(201).json({ ok: true, action: 'comment', ticket: parent.numero });
      return;
    }

    const deliveredTo = (inbound.deliveredTo ?? '').toLowerCase().trim();
    if (!deliveredTo) throw new ApiError(400, 'Adresse Delivered-To manquante', 'VALIDATION_ERROR');
    const group = await queryOne<{ id: string; nom: string }>(
      'SELECT id, nom FROM groups WHERE lower(email_inbound) = $1',
      [deliveredTo],
    );
    if (!group) throw new ApiError(404, `Aucun groupe pour l'adresse ${deliveredTo}`, 'GROUP_NOT_FOUND');

    const user = await queryOne<{ id: string; email: string }>(
      `INSERT INTO users (email, nom) VALUES ($1, $2)
       ON CONFLICT (email) DO UPDATE SET nom = EXCLUDED.nom RETURNING id, email`,
      [inbound.from.toLowerCase(), inbound.fromName ?? inbound.from],
    );
    if (!user) throw new ApiError(500, 'Impossible de créer le demandeur', 'USER_SYNC_FAILED');

    const numero = `LGT-${new Date().getFullYear()}-${crypto.randomInt(0, 100000).toString().padStart(5, '0')}`;
    const sujet = inbound.subject ?? '(sans sujet)';
    const contenu = (inbound.text || (inbound.html ?? '').replace(/<[^>]+>/g, ' ').trim()).slice(0, 5000);

    const ticket = await queryOne<{ id: string; numero: string; sujet: string; demandeur_id: string; group_id: string }>(
      `INSERT INTO tickets (numero, sujet, description, demandeur_id, group_id, email_message_id)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, numero, sujet, demandeur_id, group_id`,
      [numero, sujet, contenu, user.id, group.id, inbound.messageId],
    );
    if (!ticket) throw new ApiError(500, 'Échec création ticket', 'TICKET_CREATE_FAILED');

    await notifyTicketCreated(ticket);
    await sendTicketCreatedEmail({ numero: ticket.numero, sujet: ticket.sujet, demandeurEmail: user.email });

    res.status(201).json({ ok: true, action: 'create', ticket: ticket.numero });
  } catch (err) {
    next(err);
  }
});
