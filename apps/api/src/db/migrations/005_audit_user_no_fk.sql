-- Migration 005 — audit_log.user_id n'est plus une FK vers users
-- Le journal d'audit est immutable (trigger trg_audit_immutable) : ni DELETE
-- ni UPDATE (y compris le SET NULL d'une FK ON DELETE) n'y est autorisé.
-- Conséquence : toute suppression d'utilisateur ayant une entrée d'audit
-- échouait sur audit_log_user_id_fkey (CI E2E, DELETE /api/users/:id).
-- La colonne user_id devient un UUID simple : la piste d'audit conserve
-- l'identifiant d'origine même après suppression du compte.

ALTER TABLE audit_log DROP CONSTRAINT audit_log_user_id_fkey;
