# Roadmap

## Logs des modifications

| Date | Auteur | Modification |
|---|---|---|
| 2025-01-XX | Vibe | Création initiale de la roadmap (MVP + V1.1 + V1.2 + V2) |
| 2025-01-XX | Vibe | Auth MVP : email + mdp Auth0 (SSO/OIDC reporté en V1.1+) |
| 2025-01-XX | Vibe | 2FA TOTP retirée du MVP, reportée en V1.1 |
| 2025-01-XX | Vibe | Auth0 remplacé par auth interne (bcrypt + JWT) — gratuit, zéro dépendance externe |
| 2025-01-XX | Vibe | Email (envoi + inbound + magic link + reset mdp) reporté en V1.1 — MVP 100 % web + SSE |
| 2025-01-XX | Vibe | Refonte en sprints (dev IA) : suppression des délais, découpage en 6 sprints MVP |
| 2026-12-09 | Vibe | Sprint 1 livré (PR #3) : socle complet + fix CI (passWithNoTests) |
| 2026-12-09 | Vibe | Sprint 2 : auth JWT Auth0, RBAC + seed rôles, magic link, guard routes front |
| 2026-12-09 | Vibe | Sprint 3 livré : back métier complet (tickets, comments, groups, users, roles, audit) + 26 tests unitaires |
| 2026-12-09 | Vibe | Sprint 4 livré (PR #6) : front complet — pages, composants, hooks, i18n FR/EN, 30 tests |
| 2026-12-09 | Vibe | Sprint 5 : Brevo (envoi + webhook inbound + threading), notifications SSE, attachments upload, 38 tests |
| 2026-12-09 | Vibe | Sprint 4 livré : front complet (pages, composants, hooks, i18n FR/EN) — PR en revue |
| 2026-12-10 | Vibe | Sprint 6 livré (PR #8) : RGPD, chiffrement au repos, E2E & runbook + fix FK audit_log (migration 005) |
| 2026-12-10 | Vibe | Sprint 7 démarré : V1.1 — SLA avancés, SSO entreprise, intégration Microsoft Teams |
| 2026-12-09 | Vibe | Sprint 5 livré (PR #7) : Brevo (envoi + webhook inbound + threading), notifications SSE, attachments upload |
| 2026-12-09 | Vibe | Sprint 6 livré : settings rétention RGPD + purge auto, export/effacement RGPD, chiffrement AES-256-GCM des pièces jointes, E2E, runbook |

---

## MVP — Fondations (6 sprints, dev IA)

### Sprint 1 — Socle complet
- [x] Types shared complets (`packages/shared/src/types/`, `constants/`)
- [x] Schéma SQL complet (13 tables + index + contraintes) + système de migrations
- [x] API skeleton (Express + config + helmet + cors + errorHandler)
- [x] Front skeleton (Vite + React Router + Auth0 provider)
- [x] Docker Compose PostgreSQL fonctionnel
- [x] CI GitHub Actions (lint + build + test)

### Sprint 2 — Auth + Sécurité + RBAC
- [x] Auth middleware JWT Auth0
- [x] RBAC middleware + seed rôles (Demandeur, Agent N1, Agent N2, Admin)
- [x] Audit middleware (log des actions)
- [x] Sécurité : helmet, rate limiting, security headers
- [x] Page Login front + guard routes
- [x] Magic link (génération JWT signé + vérification)
- [ ] Config Auth0 (realm UE, Database Connection email+mdp) ⚠️ action humaine

### Sprint 3 — Back métier complet
- [x] Module tickets (CRUD, statuts, priorités, assign-self, assign-other)
- [x] Module comments (public/interne)
- [x] Module groups
- [x] Module users
- [x] Module roles (CRUD + matrice permissions)
- [x] Recherche full-text PostgreSQL + filtres
- [x] Module audit log (read)
- [x] Tests unitaires (Vitest) pour chaque module

### Sprint 4 — Front complet
- [x] Pages : Login, Dashboard (stats + récents), Tickets (liste + filtres + recherche + pagination)
- [x] Page TicketDetail (timeline commentaires, assignation self/other, statut/priorité, close, delete)
- [x] Page NewTicket (sélection groupe via raccourcis d'URL `/new/:groupSlug`)
- [x] Portail externe MyTickets + MagicLink (`/t/:token`)
- [x] Pages Admin : Users (CRUD + rôles par groupe), Roles (CRUD + matrice permissions), Groups (CRUD)
- [ ] Page Admin Settings (SLA, rétention RGPD) ⚠️ aucun endpoint `/api/settings` côté back (à livrer avec le back)
- [x] Composants : TicketList, TicketCard, CommentThread, StatusBadge, PriorityBadge, SearchBar, NotificationBell (SSE), LanguageSwitcher, GroupSelector, Modal
- [x] Hooks React (useTickets, useAuth, useComments, useGroups, useSSE)
- [x] i18n FR/EN complet (`fr.json`, `en.json`)
- [x] Client HTTP front + gestion erreurs (ApiError typée)

### Sprint 5 — Intégrations externes
- [x] Brevo envoi (confirmation, notifications email) ⚠️ config Brevo requise (mode log sans clé API)
- [x] Brevo inbound webhook (parse email → création ticket) `POST /api/email/webhooks/brevo/inbound`
- [x] Routage par adresse `Delivered-To` → groupe (`groups.email_inbound`)
- [x] Threading email (`Message-ID` / `In-Reply-To` → commentaire, migration 003)
- [x] Module notifications SSE (back `/api/notifications/stream` + front NotificationBell avec token query)
- [x] Module attachments (upload multer + stockage local `uploads/`, liste/download/delete)

### Sprint 6 — RGPD, polish & recette
- [x] AuditLog immutable (trigger DB PostgreSQL, migration 001)
- [x] Conservation auto désactivable (`settings.retention_enabled`/`retention_days`) + date personnalisable par ticket (`PATCH /api/tickets/:id/retention`) + purge auto horaire
- [x] Droit d'export / effacement manuel (RGPD) : `GET /api/rgpd/export`, `POST /api/rgpd/erase[/:userId]`
- [x] Chiffrement au repos (pièces jointes AES-256-GCM, `ATTACHMENT_ENCRYPTION_KEY`) + TLS (terminaison Nginx 443, voir `deploy/nginx/lgt.conf`)
- [x] Tests d'intégration E2E (scénario complet, `tests/e2e.test.ts` — exécuté en CI avec PostgreSQL)
- [x] Documentation finale (README, déploiement, `docs/RUNBOOK.md`)
- [ ] Review sécurité humaine (vérification `docs/SECURITE.md`) ⚠️ action humaine

---

## V1.1 — Sprint 7

- [ ] SSO entreprise Auth0 (OIDC/SAML) ⚠️ config Auth0 requise (action humaine)
- [ ] Intégration Microsoft Teams (bot `/ticket`, notifications canal)
- [ ] SLA avancés (alertes deadline, escalade SLA)

## V1.2

- [ ] Traduction automatique des tickets (DeepL API)

## V2

- [ ] Base de connaissances (KBArticle, visibilité par groupe)
- [ ] Rapports & statistiques (tableaux de bord, export CSV/PDF)
- [ ] API publique (clés API, rate limiting)
