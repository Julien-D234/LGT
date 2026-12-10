-- Migration 006 — SLA avancés (policies, alertes, escalade)

-- Règles SLA par groupe et priorité. group_id NULL = policy globale (fallback).
CREATE TABLE IF NOT EXISTS sla_policies (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id              UUID REFERENCES groups(id) ON DELETE CASCADE,
  priorite              TEXT NOT NULL CHECK (priorite IN ('basse','normale','haute','critique')),
  delai_resolution_heures INTEGER NOT NULL CHECK (delai_resolution_heures > 0),
  alerte_avant_heures   INTEGER NOT NULL CHECK (alerte_avant_heures >= 0),
  active                BOOLEAN NOT NULL DEFAULT true,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_sla_policies_unique ON sla_policies (COALESCE(group_id, '00000000-0000-0000-0000-000000000000'), priorite);
CREATE INDEX idx_sla_policies_group ON sla_policies(group_id);

-- Policies globales par défaut (fallback quand aucun groupe ne correspond)
INSERT INTO sla_policies (group_id, priorite, delai_resolution_heures, alerte_avant_heures) VALUES
  (NULL, 'basse',    120, 24),
  (NULL, 'normale',   72, 12),
  (NULL, 'haute',     24,  6),
  (NULL, 'critique',   4,  1)
ON CONFLICT DO NOTHING;

-- Suivi des alertes/escalades par ticket (rend le job SLA idempotent)
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS sla_warning_sent_at TIMESTAMPTZ;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS sla_breached_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_tickets_sla_deadline ON tickets(sla_deadline) WHERE sla_deadline IS NOT NULL;
