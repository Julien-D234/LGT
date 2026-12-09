-- Migration 004 — Settings applicatifs (rétention RGPD)

CREATE TABLE IF NOT EXISTS settings (
  key        TEXT PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO settings (key, value) VALUES
  ('retention_enabled', 'true'::jsonb),
  ('retention_days', '1095'::jsonb)
ON CONFLICT (key) DO NOTHING;
