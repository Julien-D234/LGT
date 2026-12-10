import { describe, it, expect, vi } from 'vitest';

vi.mock('../src/db', () => ({
  query: vi.fn(),
  queryOne: vi.fn(),
}));

vi.mock('../src/config', () => ({
  config: {
    brevo: { apiKey: '', senderEmail: 'noreply@lgt.local', senderName: 'LGT', inboundWebhookSecret: '' },
  },
}));

vi.mock('../src/middleware/auth', () => ({
  authMiddleware: (_req: unknown, _res: unknown, next: () => void) => next(),
}));

import { routeInboundEmail } from '../src/modules/email';

describe('Brevo inbound — routage', () => {
  it('email simple sans In-Reply-To → création de ticket', () => {
    const routing = routeInboundEmail({
      from: 'client@example.com',
      subject: 'Problème imprimante',
      text: 'Bonjour, mon imprimante ne marche plus.',
      deliveredTo: 'support-groupe-a@lgt.local',
      messageId: 'abc123@example.com',
    });
    expect(routing.action).toBe('create');
  });

  it('email avec In-Reply-To → commentaire sur ticket existant', () => {
    const routing = routeInboundEmail({
      from: 'client@example.com',
      subject: 'Re: Problème imprimante',
      text: 'Merci pour votre retour.',
      inReplyTo: '<parent-msg-id@lgt.local>',
    });
    expect(routing.action).toBe('comment');
    expect(routing.parentMessageId).toBe('parent-msg-id@lgt.local');
  });

  it('email avec References (thread) → commentaire', () => {
    const routing = routeInboundEmail({
      from: 'client@example.com',
      text: 'Suite du fil.',
      references: ['<root@lgt.local>', '<mid@lgt.local>'],
    });
    expect(routing.action).toBe('comment');
    expect(routing.parentMessageId).toBe('root@lgt.local');
  });

  it('In-Reply-To sans chevrons est accepté tel quel', () => {
    const routing = routeInboundEmail({
      from: 'a@b.c',
      text: 'x',
      inReplyTo: 'plain-id@lgt.local',
    });
    expect(routing.action).toBe('comment');
    expect(routing.parentMessageId).toBe('plain-id@lgt.local');
  });

  it('References vide + pas de In-Reply-To → création', () => {
    const routing = routeInboundEmail({
      from: 'a@b.c',
      text: 'x',
      references: [],
    });
    expect(routing.action).toBe('create');
  });
});
