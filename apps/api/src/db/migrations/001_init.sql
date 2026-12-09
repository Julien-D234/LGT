-- Migration 001 — Schéma initial complet (9 tables + index + contraintes)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ── users ──────────────────────────────────────────────────
CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT NOT NULL UNIQUE,
  nom           TEXT NOT NULL,
  langue        TEXT NOT NULL DEFAULT 'fr' CHECK (langue IN ('fr', 'en')),
  auth0_sub     TEXT UNIQUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── groups ─────────────────────────────────────────────────
CREATE TABLE groups (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nom           TEXT NOT NULL,
  slug          TEXT NOT NULL UNIQUE,
  email_inbound TEXT UNIQUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── roles ──────────────────────────────────────────────────
CREATE TABLE roles (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nom           TEXT NOT NULL UNIQUE,
  description   TEXT,
  permissions   TEXT[] NOT NULL DEFAULT '{}',
  is_system     BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── user_group_roles (table de liaison N-N avec rôle par groupe) ──
CREATE TABLE user_group_roles (
  user_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  role_id  UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, group_id, role_id)
);

-- ── categories ─────────────────────────────────────────────
CREATE TABLE categories (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id   UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  nom        TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (group_id, nom)
);

-- ── tickets ────────────────────────────────────────────────
CREATE TABLE tickets (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero          TEXT NOT NULL UNIQUE,
  sujet           TEXT NOT NULL,
  description     TEXT NOT NULL,
  statut          TEXT NOT NULL DEFAULT 'nouveau'
                  CHECK (statut IN ('nouveau','ouvert','en_cours','en_attente','resolu','ferme')),
  priorite        TEXT NOT NULL DEFAULT 'normale'
                  CHECK (priorite IN ('basse','normale','haute','critique')),
  demandeur_id    UUID NOT NULL REFERENCES users(id),
  agent_id        UUID REFERENCES users(id),
  group_id        UUID NOT NULL REFERENCES groups(id),
  category_id     UUID REFERENCES categories(id),
  sla_deadline    TIMESTAMPTZ,
  retention_until TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at     TIMESTAMPTZ,
  closed_at       TIMESTAMPTZ
);

CREATE INDEX idx_tickets_group ON tickets(group_id);
CREATE INDEX idx_tickets_statut ON tickets(statut);
CREATE INDEX idx_tickets_demandeur ON tickets(demandeur_id);
CREATE INDEX idx_tickets_agent ON tickets(agent_id);
CREATE INDEX idx_tickets_created ON tickets(created_at DESC);
CREATE INDEX idx_tickets_search ON tickets USING gin (sujet gin_trgm_ops, description gin_trgm_ops);

-- ── comments ───────────────────────────────────────────────
CREATE TABLE comments (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id  UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  auteur_id  UUID NOT NULL REFERENCES users(id),
  contenu    TEXT NOT NULL,
  is_public  BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_comments_ticket ON comments(ticket_id, created_at);

-- ── attachments ────────────────────────────────────────────
CREATE TABLE attachments (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id      UUID REFERENCES tickets(id) ON DELETE CASCADE,
  comment_id     UUID REFERENCES comments(id) ON DELETE CASCADE,
  nom            TEXT NOT NULL,
  taille         INTEGER NOT NULL,
  chemin_chiffre TEXT NOT NULL,
  mime_type      TEXT NOT NULL,
  uploaded_by    UUID NOT NULL REFERENCES users(id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (ticket_id IS NOT NULL OR comment_id IS NOT NULL)
);

CREATE INDEX idx_attachments_ticket ON attachments(ticket_id);
CREATE INDEX idx_attachments_comment ON attachments(comment_id);

-- ── audit_log ──────────────────────────────────────────────
CREATE TABLE audit_log (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID REFERENCES users(id),
  action     TEXT NOT NULL,
  entite     TEXT NOT NULL,
  entite_id  TEXT NOT NULL,
  ip         TEXT,
  detail     JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_entite ON audit_log(entite, entite_id);
CREATE INDEX idx_audit_user ON audit_log(user_id);
CREATE INDEX idx_audit_created ON audit_log(created_at DESC);

-- ── magic_tokens ───────────────────────────────────────────
CREATE TABLE magic_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email       TEXT NOT NULL,
  token_hash  TEXT NOT NULL,
  expire_le   TIMESTAMPTZ NOT NULL,
  revoque     BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_magic_tokens_email ON magic_tokens(email);

-- ── magic_token_tickets ────────────────────────────────────
CREATE TABLE magic_token_tickets (
  magic_token_id UUID NOT NULL REFERENCES magic_tokens(id) ON DELETE CASCADE,
  ticket_id      UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  PRIMARY KEY (magic_token_id, ticket_id)
);

-- ── kb_articles ────────────────────────────────────────────
CREATE TABLE kb_articles (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titre       TEXT NOT NULL,
  contenu     TEXT NOT NULL,
  visibilite  TEXT NOT NULL DEFAULT 'interne'
              CHECK (visibilite IN ('public','groupe','interne')),
  group_id    UUID REFERENCES groups(id),
  category_id UUID REFERENCES categories(id),
  version     INTEGER NOT NULL DEFAULT 1,
  created_by  UUID NOT NULL REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_kb_visibilite ON kb_articles(visibilite);

-- ── notifications ──────────────────────────────────────────
CREATE TABLE notifications (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ticket_id  UUID REFERENCES tickets(id) ON DELETE CASCADE,
  type       TEXT NOT NULL,
  message    TEXT NOT NULL,
  lu         BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user ON notifications(user_id, lu, created_at DESC);

-- ── updated_at auto ────────────────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated   BEFORE UPDATE ON users        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_groups_updated  BEFORE UPDATE ON groups       FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_roles_updated   BEFORE UPDATE ON roles        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_tickets_updated BEFORE UPDATE ON tickets      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_comments_updated BEFORE UPDATE ON comments    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_kb_updated      BEFORE UPDATE ON kb_articles  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ── audit_log immutable (anti UPDATE/DELETE via trigger) ───
CREATE OR REPLACE FUNCTION audit_log_immutable()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'audit_log est immutable — suppression/modification interdite';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_immutable
BEFORE UPDATE OR DELETE ON audit_log
FOR EACH ROW EXECUTE FUNCTION audit_log_immutable();
