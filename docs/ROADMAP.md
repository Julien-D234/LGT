# Roadmap

## Logs des modifications

| Date | Auteur | Modification |
|---|---|---|
| 2025-01-XX | Vibe | Création initiale de la roadmap (MVP + V1.1 + V1.2 + V2) |
| 2025-01-XX | Vibe | Auth MVP : email + mdp Auth0 (SSO/OIDC reporté en V1.1+) |

---

## MVP — Fondations (8–12 semaines)

### Infra & socle
- [ ] Initialiser le projet (npm install, workspaces fonctionnels)
- [ ] Docker Compose PostgreSQL + migration du schéma initial
- [ ] Config Auth0 (realm UE, Database Connection email+mdp, 2FA Admin/N2)
- [ ] Config Brevo (envoi + inbound webhook)
- [ ] CI/CD de base (lint, test, build)

### Back — core
- [ ] Entités & migrations (User, Group, Ticket, Comment, Attachment, Role, AuditLog, MagicToken)
- [ ] Auth middleware (JWT Auth0 + magic link)
- [ ] RBAC middleware (permissions granulaires par rôle/groupe)
- [ ] Module tickets (CRUD, statuts, priorités, assign-self, assign-other)
- [ ] Module comments (public/interne)
- [ ] Module email inbound (routage par adresse → groupe) + outbound
- [ ] Module notifications SSE
- [ ] Recherche full-text PostgreSQL + filtres
- [ ] Module audit log
- [ ] Rate limiting + helmet + sécurité headers

### Front — core
- [ ] Setup Vite + React Router + Auth0 provider
- [ ] Pages : Login, Dashboard, Tickets (liste + filtres + recherche)
- [ ] Page TicketDetail (timeline, commentaires, PJ, assignation)
- [ ] Page NewTicket (avec sélection groupe via raccourcis d'URL)
- [ ] Portail externe MyTickets + MagicLink
- [ ] Composants : TicketList, CommentThread, badges, NotificationBell (SSE), LanguageSwitcher
- [ ] i18n FR/EN
- [ ] Admin : Users, Roles (CRUD + matrice), Groups, Settings (SLA, rétention RGPD)

### RGPD
- [ ] AuditLog fonctionnel et immutable
- [ ] Conservation auto désactivable + date personnalisable
- [ ] Droit d'export / effacement manuel
- [ ] Chiffrement au repos + TLS

---

## V1.1 (+4 semaines)

- [ ] SSO entreprise Auth0 (OIDC/SAML)
- [ ] Intégration Microsoft Teams (bot `/ticket`, notifications canal)
- [ ] SLA avancés (alertes deadline, escalade SLA)

## V1.2

- [ ] Traduction automatique des tickets (DeepL API)

## V2 (+6–8 semaines)

- [ ] Base de connaissances (KBArticle, visibilité par groupe)
- [ ] Rapports & statistiques (tableaux de bord, export CSV/PDF)
- [ ] API publique (clés API, rate limiting)
