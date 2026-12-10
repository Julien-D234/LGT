# Runbook — Exploitation LGT

## 1. Architecture

```
Navigateur ──HTTPS──▶ Nginx (:443) ──▶ front React (statique /var/www/lgt/web)
                          │
                          └── /api ──▶ API Node.js (PM2, 127.0.0.1:3000) ──▶ PostgreSQL (:5432)
```

- **TLS 1.2+ obligatoire** : terminaison TLS sur Nginx (voir `deploy/nginx/lgt.conf`, bloc `listen 443 ssl`). Ne jamais exposer l'API en HTTP direct.
- **Chiffrement au repos** : PostgreSQL sur disque chiffré (LUKS) côté hébergeur ; pièces jointes chiffrées AES-256-GCM côté application (voir §4).

## 2. Variables d'environnement (API)

| Variable | Requis | Rôle |
|---|---|---|
| `DATABASE_URL` | oui | Connexion PostgreSQL |
| `MAGIC_TOKEN_SECRET` | oui | Signature JWT des magic links |
| `AUTH0_DOMAIN` / `AUTH0_AUDIENCE` / `AUTH0_ISSUER_BASE_URL` | oui | Vérification des JWT Auth0 |
| `ATTACHMENT_ENCRYPTION_KEY` | prod | 64 caractères hex (32 octets, `openssl rand -hex 32`) — chiffre les pièces jointes au repos. En dev absent = clé éphémère (fichiers illisibles après redémarrage) |
| `BREVO_API_KEY` / `BREVO_SENDER_EMAIL` / `BREVO_INBOUND_WEBHOOK_SECRET` | recommandé | Envoi email + webhook inbound. Sans clé API, les envois sont logués uniquement |
| `CORS_ORIGIN` | oui | Origine autorisée (ex: `https://lgt.example.com`) |
| `RETENTION_PURGE_INTERVAL_MS` | non | Intervalle du job de purge (défaut 3600000 = 1 h) |
| `UPLOAD_DIR` | non | Dossier de stockage des pièces jointes chiffrées (défaut `./uploads`) |

## 3. Déploiement

```bash
npm ci
npm run build --workspace=packages/shared --if-present || true
npm run build --workspace=apps/api
npm run build --workspace=apps/web
npm run migrate --workspace=apps/api   # applique les migrations SQL (001→004+)
pm2 start deploy/ecosystem.config.js   # démarre l'API
# servir apps/web/dist via Nginx (voir deploy/nginx/lgt.conf)
```

Migrations : exécutées au déploiement (`npm run migrate`), jamais à la volée au démarrage de l'app.

## 4. Pièces jointes chiffrées au repos

- Chaque fichier uploadé est chiffré **AES-256-GCM** avant écriture disque ; le nom de fichier en base (`chemin_chiffre`) est un UUID en `.enc` (IV + tag + ciphertext concaténés).
- Rotation de clé : non supportée nativement — prévoir une re-chiffrement offline si la clé doit changer (à documenter lors du premier besoin).
- La purge de rétention supprime les lignes `attachments` (cascade) ; les fichiers `.enc` orphelins peuvent être nettoyés périodiquement (`find uploads -name '*.enc' ...`).

## 5. Rétention RGPD & purge

- Table `settings` : `retention_enabled` (booléen) + `retention_days` (1–3650, défaut 1095).
- Job horaire côté API (`startRetentionJob`) : supprime les tickets dont `retention_until < now()`, ou, si la rétention auto est activée et sans date personnalisée, créés depuis plus de `retention_days`.
- **Désactivation** : `PUT /api/settings {"retention_enabled": false}` (permission `settings.manage`) — la purge manuelle reste possible.
- **Date personnalisée par ticket** : `PATCH /api/tickets/:id/retention {"retention_until": "2027-01-01" | null}`.
- **Purge manuelle** : `POST /api/settings/retention/purge` ou bouton « Purger maintenant » (Admin → Réglages).

## 6. Droits RGPD (export / effacement)

- **Export** : `GET /api/rgpd/export` (JSON téléchargeable) ou front « Mes données → Télécharger mon export ».
- **Effacement** : `POST /api/rgpd/erase` (soi-même) ou `POST /api/rgpd/erase/:userId` (permission `user.manage`). Anonymise l'utilisateur (email `supprime-<id>@rgpd.local`, `auth0_sub` null), révoque les magic links, écrit une entrée `RGPD_ERASE` dans l'audit log. **Action humaine complémentaire** : supprimer aussi le compte côté Auth0.

## 7. Audit

- `audit_log` est **immutable** (trigger PostgreSQL `trg_audit_immutable` : UPDATE/DELETE interdits).
- Consultation : `GET /api/audit` (permission `audit.view`).

## 8. Sauvegardes & restauration

```bash
pg_dump "$DATABASE_URL" -Fc -f /backups/lgt-$(date +%F).dump
pg_restore -d lgt_restore /backups/lgt-YYYY-MM-DD.dump
```

- Rétention des sauvegardes : 30 jours, chiffrées au repos.
- Tester une restauration par trimestre.

## 9. Surveillance

- Healthcheck : `GET /api/health` → `{"status":"ok"}` (superviser toutes les 60 s).
- Logs PM2 : `pm2 logs lgt-api` ; alertes sur `Erreur lors de la purge de rétention` et `Erreur inattendue sur le pool PostgreSQL`.
- Rate limiting : 100 req / 15 min / IP (429 au-delà).

## 10. Revue sécurité humaine (à chaque release)

- [ ] Vérifier `docs/SECURITE.md` point par point (TLS, RBAC, audit, secrets en env uniquement)
- [ ] `npm audit` sans vulnérabilité critique
- [ ] Aucun secret commité (`git log -p | grep -i` sur les patterns de clés)
- [ ] 2FA Auth0 à activer en V1.1 (Admin / Agent N2) — non requis en MVP
