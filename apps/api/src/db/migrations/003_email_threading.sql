-- Migration 003 — Threading email : Message-ID des tickets créés par email

ALTER TABLE tickets ADD COLUMN IF NOT EXISTS email_message_id TEXT UNIQUE;
CREATE INDEX IF NOT EXISTS idx_tickets_email_message_id ON tickets(email_message_id);
