import dotenv from 'dotenv';

dotenv.config();

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Variable d'environnement requise manquante: ${name}`);
  }
  return value;
}

function optional(name: string, fallback: string): string {
  return process.env[name] ?? fallback;
}

export const config = {
  port: parseInt(optional('PORT', '3000'), 10),
  nodeEnv: optional('NODE_ENV', 'development'),
  isDev: (process.env.NODE_ENV ?? 'development') === 'development',

  databaseUrl:
    process.env.DATABASE_URL ??
    `postgresql://${optional('DB_USER', 'ticketing')}:${optional('DB_PASSWORD', 'ticketing')}@${optional('DB_HOST', 'localhost')}:${optional('DB_PORT', '5432')}/${optional('DB_NAME', 'ticketing')}`,

  auth0: {
    domain: process.env.AUTH0_DOMAIN ?? '',
    audience: process.env.AUTH0_AUDIENCE ?? '',
    issuerBaseUrl: process.env.AUTH0_ISSUER_BASE_URL ?? '',
  },

  brevo: {
    apiKey: process.env.BREVO_API_KEY ?? '',
    senderEmail: optional('BREVO_SENDER_EMAIL', 'noreply@lgt.local'),
    senderName: optional('BREVO_SENDER_NAME', 'LGT Support'),
    inboundWebhookSecret: process.env.BREVO_INBOUND_WEBHOOK_SECRET ?? '',
  },

  teams: {
    webhookUrl: process.env.TEAMS_WEBHOOK_URL ?? '',
  },

  corsOrigin: optional('CORS_ORIGIN', 'http://localhost:5173'),

  rateLimit: {
    windowMs: 15 * 60 * 1000,
    max: 100,
  },

  magicTokenSecret: required('MAGIC_TOKEN_SECRET'),
} as const;
