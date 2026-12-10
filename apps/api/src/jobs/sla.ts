import type { TicketPriority } from '@ticketing/shared';
import { query } from '../db';
import { createNotification } from '../modules/notifications';
import { sendTeamsMessage } from '../modules/teams';

const PRIORITY_ORDER: TicketPriority[] = ['basse', 'normale', 'haute', 'critique'];

export function escalatePriority(p: TicketPriority): TicketPriority {
  const idx = PRIORITY_ORDER.indexOf(p);
  return PRIORITY_ORDER[Math.min(idx + 1, PRIORITY_ORDER.length - 1)];
}

interface SlaTicketRow {
  id: string;
  numero: string;
  sujet: string;
  priorite: TicketPriority;
  statut: string;
  demandeur_id: string;
  agent_id: string | null;
  group_id: string;
  sla_deadline: Date;
  alerte_avant_heures: number;
}

async function notifyGroupAgents(groupId: string, type: string, message: string, ticketId: string): Promise<void> {
  const agents = await query<{ user_id: string }>(
    `SELECT DISTINCT ugr.user_id FROM user_group_roles ugr
     JOIN roles r ON r.id = ugr.role_id
     WHERE ugr.group_id = $1 AND 'ticket.view.group' = ANY(r.permissions)`,
    [groupId],
  );
  for (const agent of agents) {
    await createNotification(agent.user_id, type, message, ticketId);
  }
}

async function processWarnings(): Promise<number> {
  const rows = await query<SlaTicketRow>(
    `SELECT t.id, t.numero, t.sujet, t.priorite, t.statut, t.demandeur_id, t.agent_id, t.group_id,
            t.sla_deadline,
            COALESCE(p.alerte_avant_heures, 12) AS alerte_avant_heures
     FROM tickets t
     LEFT JOIN sla_policies p
       ON p.active = true AND p.priorite = t.priorite
      AND (p.group_id = t.group_id OR p.group_id IS NULL)
     WHERE t.sla_deadline IS NOT NULL
       AND t.sla_warning_sent_at IS NULL
       AND t.sla_breached_at IS NULL
       AND t.statut NOT IN ('resolu', 'ferme')
       AND t.sla_deadline > now()
       AND t.sla_deadline <= now() + make_interval(hours => COALESCE(p.alerte_avant_heures, 12))
     ORDER BY (p.group_id IS NULL) ASC
     LIMIT 200`,
  );

  for (const t of rows) {
    await query('UPDATE tickets SET sla_warning_sent_at = now() WHERE id = $1', [t.id]);
    const msg = `Ticket ${t.numero} : deadline SLA atteinte dans moins de ${t.alerte_avant_heures}h (${new Date(t.sla_deadline).toISOString()})`;
    if (t.agent_id) await createNotification(t.agent_id, 'sla.warning', msg, t.id);
    await createNotification(t.demandeur_id, 'sla.warning', msg, t.id);
    await notifyGroupAgents(t.group_id, 'sla.warning', msg, t.id);
    await sendTeamsMessage(`⚠️ Alerte SLA — ${t.numero}`, `${msg} — « ${t.sujet} »`);
  }
  return rows.length;
}

async function processBreaches(): Promise<number> {
  const rows = await query<SlaTicketRow>(
    `SELECT t.id, t.numero, t.sujet, t.priorite, t.statut, t.demandeur_id, t.agent_id, t.group_id, t.sla_deadline
     FROM tickets t
     WHERE t.sla_deadline IS NOT NULL
       AND t.sla_breached_at IS NULL
       AND t.statut NOT IN ('resolu', 'ferme')
       AND t.sla_deadline <= now()
     LIMIT 200`,
  );

  for (const t of rows) {
    const newPriority = escalatePriority(t.priorite);
    await query(
      `UPDATE tickets SET sla_breached_at = now(), priorite = $1, updated_at = now() WHERE id = $2`,
      [newPriority, t.id],
    );
    await query(
      `INSERT INTO audit_log (user_id, action, entite, entite_id, detail)
       VALUES (NULL, 'SLA_BREACH', 'tickets', $1, $2)`,
      [t.id, JSON.stringify({ numero: t.numero, priorite_avant: t.priorite, priorite_apres: newPriority, sla_deadline: t.sla_deadline })],
    );
    const msg = `Ticket ${t.numero} : SLA dépassée (deadline ${new Date(t.sla_deadline).toISOString()}) — priorité escaladée à « ${newPriority} »`;
    if (t.agent_id) await createNotification(t.agent_id, 'sla.breach', msg, t.id);
    await createNotification(t.demandeur_id, 'sla.breach', msg, t.id);
    await notifyGroupAgents(t.group_id, 'sla.breach', msg, t.id);
    await sendTeamsMessage(`🚨 SLA dépassée — ${t.numero}`, `${msg} — « ${t.sujet} »`);
  }
  return rows.length;
}

export async function checkSla(): Promise<{ warnings: number; breaches: number }> {
  const warnings = await processWarnings();
  const breaches = await processBreaches();
  if (warnings > 0 || breaches > 0) {
    console.log(`⏱️ SLA : ${warnings} alerte(s), ${breaches} dépassement(s)`);
  }
  return { warnings, breaches };
}

export function startSlaJob(
  intervalMs = Number(process.env.SLA_CHECK_INTERVAL_MS ?? 15 * 60 * 1000),
): NodeJS.Timeout {
  const timer = setInterval(() => {
    checkSla().catch((err) => console.error('Erreur lors du contrôle SLA:', err));
  }, intervalMs);
  timer.unref?.();
  console.log(`⏱️ Job SLA démarré (intervalle ${intervalMs} ms)`);
  return timer;
}
