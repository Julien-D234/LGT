import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import jwt from 'jsonwebtoken';

const { publicKeyPem, privateKeyPem } = await vi.hoisted(async () => {
  const nodeCrypto = await import('node:crypto');
  const pair = nodeCrypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  return {
    publicKeyPem: pair.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    privateKeyPem: pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
  };
});

vi.mock('jwks-rsa', () => ({
  JwksClient: class {
    getSigningKey(_kid: string, cb: (err: Error | null, key?: { getPublicKey(): string }) => void): void {
      cb(null, { getPublicKey: () => publicKeyPem });
    }
  },
}));

const canRun = !!process.env.DATABASE_URL && !!process.env.MAGIC_TOKEN_SECRET;

describe.skipIf(!canRun)('E2E — scénario complet (DB réelle + HTTP)', () => {
  let base = '';
  let server: { close: (cb?: () => void) => void };
  let pool: { end: () => Promise<void> };
  let queryFn: <T = unknown>(text: string, params?: unknown[]) => Promise<T[]>;
  let demandeurToken = '';
  let agentToken = '';
  let adminToken = '';
  let groupId = '';
  let demandeurId = '';
  let agentId = '';
  let adminId = '';
  const suffix = Date.now().toString(36);

  function makeToken(sub: string, email: string, name: string): string {
    return jwt.sign({ sub, email, name }, privateKeyPem, {
      algorithm: 'RS256',
      expiresIn: '1h',
      audience: 'https://api.test.local',
      issuer: 'https://test.eu.auth0.com/',
      keyid: 'e2e-kid',
    });
  }

  async function api<T>(
    method: string,
    urlPath: string,
    token: string,
    body?: unknown,
  ): Promise<{ status: number; json: T }> {
    const res = await fetch(`${base}${urlPath}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = (await res.json().catch(() => null)) as T;
    return { status: res.status, json };
  }

  beforeAll(async () => {
    vi.stubEnv('AUTH0_DOMAIN', 'test.eu.auth0.com');
    vi.stubEnv('AUTH0_AUDIENCE', 'https://api.test.local');
    vi.stubEnv('AUTH0_ISSUER_BASE_URL', 'https://test.eu.auth0.com/');
    vi.stubEnv('NODE_ENV', 'test');

    const db = await import('../src/db');
    pool = db.pool;
    queryFn = db.query;

    const tableExists = await queryFn('SELECT to_regclass($1) AS reg', ['public.users']);
    if (!tableExists[0]?.reg) {
      const dir = path.join(__dirname, '../src/db/migrations');
      for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
        await queryFn(fs.readFileSync(path.join(dir, file), 'utf-8'));
      }
    }

    const group = await queryFn<{ id: string }>(
      `INSERT INTO groups (nom, slug) VALUES ($1, $2) RETURNING id`,
      [`Groupe E2E ${suffix}`, `e2e-${suffix}`],
    );
    groupId = group[0].id;

    const insertUser = async (sub: string, email: string, nom: string): Promise<string> => {
      const rows = await queryFn<{ id: string }>(
        `INSERT INTO users (email, nom, auth0_sub) VALUES ($1, $2, $3) RETURNING id`,
        [email, nom, sub],
      );
      return rows[0].id;
    };
    demandeurId = await insertUser(`auth0|dem-${suffix}`, `dem-${suffix}@test.local`, 'Demandeur E2E');
    agentId = await insertUser(`auth0|agent-${suffix}`, `agent-${suffix}@test.local`, 'Agent E2E');
    adminId = await insertUser(`auth0|admin-${suffix}`, `admin-${suffix}@test.local`, 'Admin E2E');

    const roleId = async (nom: string): Promise<string> => {
      const rows = await queryFn<{ id: string }>('SELECT id FROM roles WHERE nom = $1', [nom]);
      return rows[0].id;
    };
    await queryFn('INSERT INTO user_group_roles (user_id, group_id, role_id) VALUES ($1, $2, $3)', [
      demandeurId, groupId, await roleId('Demandeur'),
    ]);
    await queryFn('INSERT INTO user_group_roles (user_id, group_id, role_id) VALUES ($1, $2, $3)', [
      agentId, groupId, await roleId('Agent N1'),
    ]);
    await queryFn('INSERT INTO user_group_roles (user_id, group_id, role_id) VALUES ($1, $2, $3)', [
      adminId, groupId, await roleId('Admin'),
    ]);

    demandeurToken = makeToken(`auth0|dem-${suffix}`, `dem-${suffix}@test.local`, 'Demandeur E2E');
    agentToken = makeToken(`auth0|agent-${suffix}`, `agent-${suffix}@test.local`, 'Agent E2E');
    adminToken = makeToken(`auth0|admin-${suffix}`, `admin-${suffix}@test.local`, 'Admin E2E');

    const { createApp } = await import('../src/app');
    const app = createApp();
    server = app.listen(0);
    await new Promise<void>((resolve) => {
      server.once('listening', () => resolve());
    });
    const address = server.address() as { port: number };
    base = `http://127.0.0.1:${address.port}/api`;
  }, 30000);

  afterAll(async () => {
    server.close();
    await queryFn('DELETE FROM groups WHERE slug = $1', [`e2e-${suffix}`]);
    await queryFn('DELETE FROM users WHERE id = ANY($1)', [[demandeurId, agentId, adminId]]);
    await pool.end();
  });

  it('scénario complet : création → commentaire → assignation → résolution → clôture → RGPD → purge', async () => {
    const created = await api<{ ticket: { id: string; numero: string; statut: string } }>(
      'POST', '/tickets', demandeurToken,
      { sujet: `Ticket E2E ${suffix}`, description: 'Description du scénario E2E complet', priorite: 'normale', groupId },
    );
    expect(created.status).toBe(201);
    const ticketId = created.json.ticket.id;
    expect(created.json.ticket.numero).toMatch(/^LGT-\d{4}-\d{5}$/);

    const listed = await api<{ tickets: { id: string }[] }>('GET', '/tickets', demandeurToken);
    expect(listed.status).toBe(200);
    expect(listed.json.tickets.some((t) => t.id === ticketId)).toBe(true);

    const comment = await api('POST', `/comments/ticket/${ticketId}`, demandeurToken, {
      contenu: 'Premier commentaire E2E',
      isPublic: true,
    });
    expect(comment.status).toBe(201);

    const assigned = await api<{ ticket: { agent_id: string; statut: string } }>(
      'POST', `/tickets/${ticketId}/assign`, agentToken,
    );
    expect(assigned.status).toBe(200);
    expect(assigned.json.ticket.agent_id).toBe(agentId);
    expect(assigned.json.ticket.statut).toBe('ouvert');

    const updated = await api<{ ticket: { statut: string; priorite: string } }>(
      'PATCH', `/tickets/${ticketId}`, agentToken,
      { statut: 'en_cours', priorite: 'haute' },
    );
    expect(updated.status).toBe(200);
    expect(updated.json.ticket.statut).toBe('en_cours');
    expect(updated.json.ticket.priorite).toBe('haute');

    const resolved = await api<{ ticket: { statut: string } }>(
      'PATCH', `/tickets/${ticketId}`, agentToken, { statut: 'resolu' },
    );
    expect(resolved.json.ticket.statut).toBe('resolu');

    const closed = await api<{ ticket: { statut: string } }>(
      'POST', `/tickets/${ticketId}/close`, agentToken,
    );
    expect(closed.status).toBe(200);
    expect(closed.json.ticket.statut).toBe('ferme');

    const exportRgpd = await api<{ utilisateur: { email: string }; tickets: unknown[] }>(
      'GET', '/rgpd/export', demandeurToken,
    );
    expect(exportRgpd.status).toBe(200);
    expect(exportRgpd.json.utilisateur.email).toBe(`dem-${suffix}@test.local`);
    expect(exportRgpd.json.tickets.length).toBeGreaterThan(0);

    const audit = await api<{ logs: unknown[] }>('GET', '/audit', adminToken);
    expect(audit.status).toBe(200);
    expect(audit.json.logs.length).toBeGreaterThan(0);

    const settings = await api<{ settings: { retention_enabled: boolean; retention_days: number } }>(
      'GET', '/settings', adminToken,
    );
    expect(settings.status).toBe(200);
    expect(typeof settings.json.settings.retention_enabled).toBe('boolean');

    const past = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const retention = await api('PATCH', `/tickets/${ticketId}/retention`, adminToken, {
      retention_until: past,
    });
    expect(retention.status).toBe(200);

    const purge = await api<{ deleted: number }>('POST', '/settings/retention/purge', adminToken);
    expect(purge.status).toBe(200);
    expect(purge.json.deleted).toBeGreaterThanOrEqual(1);

    const gone = await api('GET', `/tickets/${ticketId}`, adminToken);
    expect(gone.status).toBe(404);

    const erase = await api<{ user: { email: string } }>('POST', '/rgpd/erase', demandeurToken);
    expect(erase.status).toBe(200);
    expect(erase.json.user.email).toBe(`supprime-${demandeurId}@rgpd.local`);

    const row = await queryFn<{ email: string; auth0_sub: string | null }>(
      'SELECT email, auth0_sub FROM users WHERE id = $1', [demandeurId],
    );
    expect(row[0].email).toBe(`supprime-${demandeurId}@rgpd.local`);
    expect(row[0].auth0_sub).toBeNull();
  }, 30000);
});
