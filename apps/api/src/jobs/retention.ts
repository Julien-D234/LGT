import { query } from '../db';

export interface RetentionSettings {
  enabled: boolean;
  days: number;
}

export async function getRetentionSettings(): Promise<RetentionSettings> {
  const rows = await query<{ key: string; value: unknown }>(
    `SELECT key, value FROM settings WHERE key IN ('retention_enabled', 'retention_days')`,
  );
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    enabled: map.get('retention_enabled') === true || map.get('retention_enabled') === 'true',
    days: Number(map.get('retention_days') ?? 1095),
  };
}

export async function purgeExpiredTickets(): Promise<number> {
  const { enabled, days } = await getRetentionSettings();
  const rows = await query<{ id: string }>(
    `DELETE FROM tickets
     WHERE (retention_until IS NOT NULL AND retention_until < now())
        OR (retention_until IS NULL AND $1 AND created_at < now() - make_interval(days => $2))
     RETURNING id`,
    [enabled, days],
  );
  if (rows.length > 0) {
    console.log(`🗑️ Rétention RGPD : ${rows.length} ticket(s) supprimé(s)`);
  }
  return rows.length;
}

export function startRetentionJob(
  intervalMs = Number(process.env.RETENTION_PURGE_INTERVAL_MS ?? 60 * 60 * 1000),
): NodeJS.Timeout {
  const timer = setInterval(() => {
    purgeExpiredTickets().catch((err) => console.error('Erreur lors de la purge de rétention:', err));
  }, intervalMs);
  timer.unref?.();
  console.log(`🗓️ Job de rétention démarré (intervalle ${intervalMs} ms)`);
  return timer;
}
