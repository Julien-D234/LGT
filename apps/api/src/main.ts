import { createApp } from './app';
import { config } from './config';
import { pool } from './db';
import { startRetentionJob } from './jobs/retention';
import { startSlaJob } from './jobs/sla';

const app = createApp();

async function start(): Promise<void> {
  try {
    await pool.query('SELECT 1');
    console.log('✓ Connexion PostgreSQL établie');
  } catch (err) {
    console.error('✗ Impossible de se connecter à PostgreSQL:', err);
    process.exit(1);
  }

  app.listen(config.port, () => {
    console.log(`✓ API LGT démarrée sur le port ${config.port} (${config.nodeEnv})`);
  });

  if (process.env.NODE_ENV !== 'test') {
    startRetentionJob();
    startSlaJob();
  }
}

start();
