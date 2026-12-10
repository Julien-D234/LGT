# Cahier des Charges — Application Web de Ticketing

> Document de référence complet. Toute l'application doit pouvoir être re-développée à partir de ce fichier.

---

## 1. Vision

Plateforme de ticketing unique servant le **support externe** (clients) et le **support interne** (employés), avec des groupes hermétiques, des rôles dynamiques et une conformité RGPD native.

---

## 2. Groupes de tickets

- Un **groupe** = une équipe/fonction hermétique (ex: IT, SAV, RH)
- BDD partagée, chaque ticket porte un `group_id` → filtrage strict côté back
- Un agent appartient à un ou plusieurs groupes, ne voit que leurs tickets
- Un demandeur voit uniquement ses propres tickets (tous groupes confondus)
- En V1.1 : chaque groupe aura une **adresse email inbound** dédiée (ex: `support-it@`, `support-sav@`, `rh@`) qui routera automatiquement les tickets entrants vers ce groupe

---

## 3. Rôles & Permissions

### 3.1 Rôles par défaut

| Rôle | Description |
|---|---|
| **Demandeur** | Ouvre et suit ses tickets |
| **Agent N1** | Traite les tickets de son groupe |
| **Agent N2** | Traite + réassigne les tickets |
| **Admin** | Configure toute la plateforme |

### 3.2 Liste exhaustive des permissions

```
# Tickets
ticket.create              → créer un ticket
ticket.view.own            → voir ses propres tickets
ticket.view.group          → voir tous les tickets de ses groupes
ticket.assign.self         → s'assigner un ticket (libre-service)
ticket.assign.other        → réassigner un ticket à un autre agent
ticket.edit.status         → changer le statut
ticket.edit.priority       → changer la priorité
ticket.edit.category       → changer la catégorie
ticket.comment.public      → commentaire visible par le demandeur
ticket.comment.internal    → note privée (agents uniquement)
ticket.resolve             → passer en "Résolu"
ticket.close               → fermer le ticket
ticket.reopen              → rouvrir un ticket fermé
ticket.delete              → supprimer définitivement (Admin uniquement)

# Utilisateurs & rôles
user.view                  → voir la liste des utilisateurs
user.manage                → créer/modifier/supprimer des utilisateurs
role.view                  → voir les rôles
role.manage                → créer/modifier/supprimer rôles et permissions

# Groupes & config
group.view                 → voir les groupes
group.manage               → créer/modifier/supprimer des groupes
category.manage            → gérer les catégories
sla.manage                 → configurer les SLA
settings.manage            → paramètres généraux (rétention RGPD, etc.)
integration.manage         → configurer email, Teams, etc.

# Lecture seule
report.view                → voir les statistiques
audit.view                 → voir l'audit log
kb.view                    → voir la base de connaissances
kb.manage                  → gérer la base de connaissances
```

### 3.3 Matrice rôles × permissions (par défaut)

| Permission | Demandeur | Agent N1 | Agent N2 | Admin |
|---|:---:|:---:|:---:|:---:|
| ticket.create | ✅ | ✅ | ✅ | ✅ |
| ticket.view.own | ✅ | ✅ | ✅ | ✅ |
| ticket.view.group | ❌ | ✅ | ✅ | ✅ |
| ticket.assign.self | ❌ | ✅ | ✅ | ✅ |
| ticket.assign.other | ❌ | ❌ | ✅ | ✅ |
| ticket.edit.status | ❌ | ✅ | ✅ | ✅ |
| ticket.edit.priority | ❌ | ✅ | ✅ | ✅ |
| ticket.edit.category | ❌ | ✅ | ✅ | ✅ |
| ticket.comment.public | ✅ (own) | ✅ | ✅ | ✅ |
| ticket.comment.internal | ❌ | ✅ | ✅ | ✅ |
| ticket.resolve | ❌ | ✅ | ✅ | ✅ |
| ticket.close | ✅ (own) | ✅ | ✅ | ✅ |
| ticket.reopen | ✅ (own) | ✅ | ✅ | ✅ |
| ticket.delete | ❌ | ❌ | ❌ | ✅ |
| user.view / user.manage | ❌ | ❌ | ❌ | ✅ |
| role.view / role.manage | ❌ | ❌ | ❌ | ✅ |
| group.view / group.manage | ❌ | ❌ | ❌ | ✅ |
| category.manage | ❌ | ❌ | ❌ | ✅ |
| sla.manage | ❌ | ❌ | ❌ | ✅ |
| settings.manage | ❌ | ❌ | ❌ | ✅ |
| integration.manage | ❌ | ❌ | ❌ | ✅ |
| report.view | ❌ | ❌ | ✅ | ✅ |
| audit.view | ❌ | ❌ | ❌ | ✅ |
| kb.view / kb.manage | ❌ | ❌ | ❌ | ✅ (V2) |

### 3.4 Gestion dynamique

L'Admin peut créer/modifier/supprimer des rôles personnalisés et y associer n'importe quelle combinaison de permissions.

---

## 4. Workflow des statuts

### 4.1 Statuts

`Nouveau` → `Ouvert` → `En cours` → `En attente` → `Résolu` → `Fermé`

### 4.2 Transitions autorisées

| De | Vers | Qui peut le faire |
|---|---|---|
| Nouveau | Ouvert | Auto à la prise en charge, ou Agent |
| Ouvert | En cours | Agent assigné |
| En cours | En attente | Agent (ex: attente réponse client) |
| En attente | En cours | Auto à la réponse du demandeur, ou Agent |
| En cours | Résolu | Agent (permission `ticket.resolve`) |
| Résolu | Fermé | Auto après 7 jours sans réponse, ou Agent/Demandeur |
| Fermé | (rouvrir) | Demandeur (own) ou Agent → retour à `En cours` |
| * | Nouveau | Création du ticket |

---

## 5. Priorités & SLA

| Priorité | SLA première réponse | SLA résolution |
|---|---|---|
| Basse | 48h | 7 jours |
| Normale | 24h | 3 jours |
| Haute | 8h | 24h |
| Critique | 2h | 8h |

- `sla_deadline` calculé à la création du ticket selon la priorité
- Alerte visuelle quand le SLA approche (80% du délai écoulé)
- Alerte si SLA dépassé

---

## 6. Catégories de tickets

Catégories configurables par groupe (Admin). Exemples par défaut :

- IT : `Incident`, `Demande d'accès`, `Bug`, `Question`
- SAV : `Réclamation`, `Question produit`, `Retour`, `Facturation`
- RH : `Demande de congés`, `Question paie`, `Autre`

---

## 7. Fonctionnalités MVP

### 7.1 Tickets
- Création via web uniquement (avec sélection du groupe). Création par email : V1.1
- Assignation libre-service ("Prendre en charge")
- Réassignation agent → agent
- Statuts, priorités, catégories (cf. §4-6)
- Historique complet (timeline : créations, changements, commentaires)

### 7.2 Commentaires
- **Public** : visible par le demandeur
- **Interne** : visible uniquement par les agents du groupe
- Pièces jointes sur tickets et commentaires

### 7.3 Pièces jointes
- Taille max : **25 Mo** par fichier
- Types autorisés : images, PDF, documents Office, archives (zip), texte
- Stockage S3 UE, scan antivirus à l'upload

### 7.4 Notifications

| Événement | Destinataire | Canal |
|---|---|---|
| Ticket créé | Demandeur + agents du groupe | SSE |
| Ticket assigné | Agent assigné | SSE |
| Réponse agent (public) | Demandeur | SSE |
| Réponse demandeur | Agent assigné | SSE |
| Changement statut/priorité | Demandeur + agent assigné | SSE |
| Réassignation | Ancien + nouvel agent | SSE |
| SLA bientôt dépassé | Agent assigné + superviseur | SSE |
| Ticket résolu | Demandeur | SSE |

> Notifications par email : V1.1. MVP = SSE (in-app) uniquement.

### 7.5 Recherche
- Full-text PostgreSQL sur sujet, description, commentaires
- Filtres : statut, priorité, catégorie, groupe, agent, demandeur, plage de dates
- Tri : date création, date maj, priorité, SLA

### 7.6 Évaluation
- À la fermeture, le demandeur peut noter la résolution : **1 à 5 étoiles** + commentaire optionnel

### 7.7 Authentification
- **Avec compte** : authentification interne (email + mot de passe, bcrypt + JWT). Aucune dépendance externe, gratuit. 2FA prévue en V1.1.
- **Sans compte (externe)** : non prévu en MVP (magic link dépend de l'email → V1.1, cf. §8)
- SSO OIDC/SAML : V1.1
- Mot de passe oublié : V1.1 (nécessite l'envoi d'email) ; en MVP, l'Admin réinitialise le mot de passe manuellement

### 7.8 Portail externe (magic link) — V1.1
- Chaque email envoyé crée un **nouveau ticket**
- Le demandeur reçoit un magic link par email après chaque création
- Le magic link ouvre une page listant **tous ses tickets ouverts** avec accès individuel
- Depuis cette page : voir le détail, ajouter un commentaire public, joindre un fichier

### 7.9 Admin
- CRUD utilisateurs (email, nom, langue, groupes, rôles)
- CRUD rôles + matrice de permissions
- CRUD groupes (nom, slug, email inbound)
- Catégories, SLA, paramètres généraux
- Audit log (lecture seule)

---

## 8. Sécurité du magic link (externe sans compte)

| Mesure | Détail |
|---|---|
| Token | JWT signé, payload = `{ email, ticket_ids }` |
| Portée | Uniquement les tickets de l'email — jamais l'app générale |
| Expiration | 30 jours d'inactivité, renouvelable à chaque visite |
| Rate limiting | 10 requêtes/heure par token, 5 tickets/heure par email externe |
| Révocation | Admin peut révoquer un token (champ `révoqué`) |
| Transport | HTTPS obligatoire |
| Audit | Chaque accès logué dans AuditLog (IP, ticket, date) |
| Perte du lien | Page "Retrouver mes tickets" → entre son email → reçoit un nouveau magic link |

---

## 9. Parcours utilisateurs

### 9.1 Demandeur (avec ou sans compte)
1. Ouvre un ticket (web ou email) → reçoit numéro + confirmation
2. Suit l'avancement (web ou magic link)
3. Reçoit les réponses, peut répondre
4. À la fermeture : évalue 1-5 étoiles

### 9.2 Agent
1. Voit la file des tickets non assignés de ses groupes
2. Clique "Prendre en charge" → le ticket lui est assigné
3. Change statut/priorité, échange (public/interne), joint des fichiers
4. Résout, ou réassigne à un autre agent (N2)

### 9.3 Admin
1. Configure groupes, rôles, utilisateurs, catégories, SLA
2. Consulte l'audit log et les statistiques

---

## 10. Modèle de données (schéma SQL indicatif)

```sql
users        (id UUID PK, email TEXT UNIQUE, nom TEXT, langue TEXT DEFAULT 'fr',
              password_hash TEXT NULL, actif BOOLEAN, créé_le, maj_le)
refresh_tokens (id UUID PK, user_id FK, token_hash TEXT, expire_le, révoqué BOOLEAN)
groups       (id UUID PK, nom TEXT, slug TEXT UNIQUE, email_inbound TEXT UNIQUE,
              sla_config JSONB, rétention_jours INT NULL, créé_le)
roles        (id UUID PK, nom TEXT UNIQUE, permissions JSONB, par_défaut BOOLEAN)
user_groups  (user_id FK, group_id FK, role_id FK, PK(user_id, group_id))
categories   (id UUID PK, group_id FK, nom TEXT, slug TEXT)
tickets      (id UUID PK, numéro TEXT UNIQUE, sujet TEXT, description TEXT,
              statut TEXT, priorité TEXT, category_id FK, group_id FK,
              demandeur_id FK, agent_id FK NULL, sla_deadline TIMESTAMP,
              résolu_le TIMESTAMP NULL, évaluation INT NULL, évaluation_commentaire TEXT NULL,
              créé_le, maj_le)
comments     (id UUID PK, ticket_id FK, auteur_id FK NULL, contenu TEXT,
              public BOOLEAN, créé_le)
attachments  (id UUID PK, ticket_id FK NULL, comment_id FK NULL, nom TEXT,
              taille INT, type_mime TEXT, chemin_s3 TEXT, créé_le)
magic_tokens (id UUID PK, email TEXT, ticket_ids JSONB, token_hash TEXT,
              expire_le TIMESTAMP, révoqué BOOLEAN DEFAULT false, créé_le)
audit_logs   (id UUID PK, user_id FK NULL, action TEXT, entité TEXT, entité_id TEXT,
              ip TEXT, détail JSONB, date TIMESTAMP)
kb_articles  (id UUID PK, group_id FK NULL, titre TEXT, contenu TEXT,
              visibilité TEXT, version INT, créé_le, maj_le)  -- V2
```

Index : `tickets(group_id, statut)`, `tickets(agent_id)`, `tickets(demandeur_id)`, full-text sur `tickets(sujet, description)` et `comments(contenu)`.

---

## 11. API REST (endpoints principaux)

```
POST   /api/auth/register           → créer un compte (email + mdp)
POST   /api/auth/login              → login → access JWT (15 min) + refresh token (7 j)
POST   /api/auth/refresh            → renouveler l'access token
POST   /api/auth/logout             → révoquer le refresh token
GET    /api/auth/me                 → profil + rôles + groupes

# V1.1 (dépendent de l'envoi d'email) :
# POST /api/auth/forgot-password    → lien de reset par email
# POST /api/auth/reset-password     → reset avec token
# POST /api/auth/magic-link/verify  → vérifier token magic → accès externe
# POST /api/auth/magic-link/request → "retrouver mes tickets" par email

GET    /api/tickets                 → liste (filtres: statut, priorité, groupe, agent, recherche, tri)
POST   /api/tickets                 → créer
GET    /api/tickets/:id             → détail + commentaires + PJ
PATCH  /api/tickets/:id             → modifier (statut, priorité, catégorie, agent)
POST   /api/tickets/:id/assign-self → prendre en charge
POST   /api/tickets/:id/assign      → réassigner (body: agent_id)
POST   /api/tickets/:id/resolve     → résoudre
POST   /api/tickets/:id/close       → fermer
POST   /api/tickets/:id/reopen      → rouvrir
POST   /api/tickets/:id/evaluate    → évaluer (1-5 + commentaire)
DELETE /api/tickets/:id             → supprimer (Admin)

GET    /api/tickets/:id/comments    → liste commentaires
POST   /api/tickets/:id/comments    → ajouter commentaire (public/interne)
POST   /api/comments/:id/attachments → upload PJ
GET    /api/attachments/:id         → télécharger PJ

POST   /api/email/inbound           → webhook email (création ticket par email) — V1.1

GET    /api/groups                  → liste groupes
POST   /api/groups / PATCH / DELETE → CRUD groupes (Admin)
GET    /api/categories?group_id=    → catégories d'un groupe

GET    /api/users / POST / PATCH / DELETE → CRUD users (Admin)
GET    /api/roles / POST / PATCH / DELETE → CRUD rôles (Admin)

GET    /api/audit-logs              → audit (Admin)
GET    /api/stats                   → statistiques (N2/Admin)

GET    /api/notifications/stream    → SSE (notifications temps réel)
```

---

## 12. Intégrations

### 12.1 Email — V1.1 (reporté hors MVP)
| Élément | Détail |
|---|---|
| Adresses inbound | Une par groupe, routage par en-tête `Delivered-To` |
| Envoi | SMTP hébergeur UE (OVH/Scaleway) via nodemailer — gratuit, conforme RGPD |
| Réception | Cloudflare Email Routing (gratuit) + cron IMAP, ou webhook inbound |
| Threading | `Message-ID` / `In-Reply-To` — réponse = commentaire, nouvel email = nouveau ticket |
| Sécurité | SPF/DKIM/DMARC vérifiés, rate limiting par expéditeur |

> MVP : aucun email. Notifications SSE uniquement, tickets créés via le web uniquement.

### 12.2 Authentification (interne, gratuite)
- MVP : email + mot de passe stocké hashé (bcrypt, cost 12), JWT signé (HS256, secret en env) — access 15 min + refresh 7 j stocké hashé en BDD
- Mot de passe oublié : V1.1 (reset par email) ; en MVP, réinitialisation manuelle par l'Admin
- V1.1 : 2FA TOTP (Admin, Agent N2) + SSO OIDC/SAML entreprise (Keycloak ou équivalent) + email (envoi/inbound) + magic link

### 12.3 Teams (V1.1)
Bot/app : commande `/ticket` ou carte adaptative → crée un ticket ; notifications push dans un canal.

---

## 13. RGPD & conformité

- Hébergement 100 % UE, chiffrement TLS 1.3 + au repos
- AuditLog immutable (action, user, IP, timestamp, avant/après)
- Conservation auto des tickets fermés (défaut 2 ans), **désactivable** par Admin, date personnalisable par ticket
- Droit d'accès / export / effacement manuel (bouton + confirmation + log)
- Pas de consentement marketing
- Scan antivirus des PJ à l'upload
- Registre des traitements tenu par l'Admin

---

## 14. Stack technique

| Couche | Technologie |
|---|---|
| Front | React 18 + TypeScript + Vite |
| Back | Node.js + Express + TypeScript |
| BDD | PostgreSQL 16 + full-text search |
| Temps réel | SSE (Server-Sent Events) |
| Auth | Interne : bcrypt + JWT (gratuit, aucune dépendance). SSO en V1.1 si besoin |
| Email | Brevo (envoi UE + inbound webhook) |
| Stockage PJ | S3 compatible UE (Scaleway/OVH) |
| Hébergement | Cloud UE — région France (OVH/Scaleway/Hetzner), sauvegardes BDD quotidiennes |
| i18n | FR / EN |
| Tests | Vitest (unit) + tests d'intégration API |
| CI/CD | GitHub Actions (lint, test, build, déploiement) |

---

## 15. Phases de livraison

| Phase | Contenu |
|---|---|---|
| **MVP** | Tout le §7 (web + SSE uniquement, sans email), §13, FR/EN | 8–12 semaines |
| **V1.1** | Email (envoi SMTP UE + inbound + magic link + reset mdp), SSO OIDC/SAML, 2FA TOTP, intégration Teams, SLA avancés | +4 semaines |
| **V1.2** | Traduction automatique des tickets (DeepL) | +2 semaines |
| **V2** | Base de connaissances, rapports/statistiques avancés, API publique | +6–8 semaines |

---

## 16. Arborescence

Voir `docs/ARBORESCENCE.md`.
