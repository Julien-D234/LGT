import { Router } from 'express';
import { query } from '../db';
import { authMiddleware } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { ApiError } from '../middleware/errorHandler';
import { purgeExpiredTickets } from '../jobs/retention';

export const settingsRouter = Router();

settingsRouter.use(authMiddleware);

const KNOWN_KEYS = ['retention_enabled', 'retention_days'] as const;
type SettingKey = (typeof KNOWN_KEYS)[number];

export async function getAllSettings(): Promise<Record<SettingKey, unknown>> {
  const rows = await query<{ key: string; value: unknown }>(
    `SELECT key, value FROM settings WHERE key = ANY($1)`,
    [KNOWN_KEYS],
  );
  const out = {} as Record<SettingKey, unknown>;
  for (const row of rows) out[row.key as SettingKey] = row.value;
  return out;
}

function validateSetting(key: SettingKey, value: unknown): unknown {
  if (key === 'retention_enabled') {
    if (typeof value !== 'boolean') {
      throw new ApiError(400, 'retention_enabled doit être un booléen', 'VALIDATION_ERROR');
    }
    return value;
  }
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 3650) {
    throw new ApiError(400, 'retention_days doit être un entier entre 1 et 3650', 'VALIDATION_ERROR');
  }
  return n;
}

settingsRouter.get('/', requirePermission('settings.manage'), async (_req, res, next) => {
  try {
    res.json({ settings: await getAllSettings() });
  } catch (err) {
    next(err);
  }
});

settingsRouter.put('/', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const entries = KNOWN_KEYS.filter((k) => body[k] !== undefined);
    if (entries.length === 0) {
      throw new ApiError(400, `Aucune clé valide fournie (attendu: ${KNOWN_KEYS.join(', ')})`, 'VALIDATION_ERROR');
    }
    for (const key of entries) {
      const value = validateSetting(key, body[key]);
      await query(
        `INSERT INTO settings (key, value) VALUES ($1, $2::jsonb)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
        [key, JSON.stringify(value)],
      );
    }
    res.json({ settings: await getAllSettings() });
  } catch (err) {
    next(err);
  }
});

settingsRouter.post('/retention/purge', requirePermission('settings.manage'), async (_req, res, next) => {
  try {
    const deleted = await purgeExpiredTickets();
    res.json({ deleted });
  } catch (err) {
    next(err);
  }
});
