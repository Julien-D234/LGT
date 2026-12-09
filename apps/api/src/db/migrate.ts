import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { pool, query, closePool } from './index';

const MIGRATIONS_DIR = join(__dirname, 'migrations');

interface MigrationRow {
  name: string;
}

async function ensureMigrationsTable(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id    SERIAL PRIMARY KEY,
      name  TEXT NOT NULL UNIQUE,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
}

async function getAppliedMigrations(): Promise<string[]> {
  const rows = await query<MigrationRow>('SELECT name FROM schema_migrations ORDER BY name');
  return rows.map((r) => r.name);
}

async function applyMigration(name: string, sql: string): Promise<void> {
  await pool.query('BEGIN');
  try {
    await pool.query(sql);
    await pool.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
    await pool.query('COMMIT');
    console.log(`✓ Migration appliquée: ${name}`);
  } catch (err) {
    await pool.query('ROLLBACK');
    console.error(`✗ Échec migration ${name}:`, err);
    throw err;
  }
}

async function runMigrations(): Promise<void> {
  await ensureMigrationsTable();
  const applied = await getAppliedMigrations();
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const pending = files.filter((f) => !applied.includes(f));

  if (pending.length === 0) {
    console.log('Aucune migration en attente.');
    return;
  }

  for (const file of pending) {
    const sql = readFileSync(join(MIGRATIONS_DIR, file), 'utf-8');
    await applyMigration(file, sql);
  }

  console.log(`${pending.length} migration(s) appliquée(s).`);
}

runMigrations()
  .then(() => closePool())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    closePool().finally(() => process.exit(1));
  });
