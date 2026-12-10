-- Migration 005 — audit_log.user_id passe en ON DELETE SET NULL
-- Le journal d'audit est immutable (trigger trg_audit_immutable) : on ne peut
-- pas supprimer les entrées d'audit. La colonne user_id est nullable, donc
-- SET NULL préserve la piste d'audit quand un compte utilisateur est supprimé
-- (suppression admin ou purge de test), au lieu d'échouer sur la FK.

ALTER TABLE audit_log DROP CONSTRAINT audit_log_user_id_fkey;
ALTER TABLE audit_log
  ADD CONSTRAINT audit_log_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;
