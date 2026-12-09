# Cahier des Charges — Application Web de Ticketing

## 1. Vision

Plateforme de ticketing unique servant le **support externe** (clients) et le **support interne** (employés), avec des groupes hermétiques, plusieurs niveaux d'accès et une conformité RGPD native.

---

## 2. Groupes de tickets

- Un **groupe** = une équipe/fonction hermétique (ex: IT, SAV, RH)
- BDD partagée, chaque ticket porte un `group_id` → filtrage strict
- Un agent appartient à un ou plusieurs groupes, ne voit que leurs tickets
- Un demandeur externe voit uniquement ses propres tickets

---

## 3. Rôles & Permissions

### Rôles par défaut

| Rôle | Permissions clés |
|---|---|
| **Demandeur** | Créer, voir ses tickets, commenter, fermer, évaluer |
| **Agent N1** | + Voir tickets du groupe, s'assigner (libre-service), modifier statut/priorité/catégorie, commenter (public + interne), résoudre |
| **Agent N2** | + Réassigner à un autre agent (`ticket.assign.other`) |
| **Admin** | Tout + gestion users, rôles, groupes, audit log, intégrations |

### Gestion dynamique

L'Admin peut créer/modifier/supprimer des rôles personnalisés. Chaque rôle = ensemble de permissions granulaires (`ticket.create`, `ticket.view.group`, `user.manage`, etc.).

---

## 4. Fonctionnalités

### MVP (indispensables)

- Création de tickets (web + email multi-adresses)
- Assignation en libre-service par les agents
- Réassignation agent → agent (droit `ticket.assign.other`)
- Priorités : Basse / Normale / Haute / Critique
- Statuts : Nouveau → Ouvert → En cours → En attente → Résolu → Fermé
- Historique complet (timeline, commentaires publics vs internes)
- Notifications email + in-app (SSE)
- Recherche full-text (PostgreSQL) avec filtres
- Auth0 : internes (SSO) + externes avec/sans compte
- Magic link pour externes sans compte (accès limité à leurs tickets)
- RGPD : audit log, hébergement UE, chiffrement, conservation auto désactivable
- FR / EN

### V1.1

- Intégration Microsoft Teams
- SLA avancés

### V1.2

- Traduction automatique des tickets

### V2

- Base de connaissances
- Rapports & statistiques avancés
- API publique

---

## 5. Parcours utilisateurs

### Demandeur

Ouvre un ticket → reçoit confirmation + numéro → suit l'avancement → répond → évalue la résolution.

### Agent

Voit les tickets non assignés de son groupe → "Prendre en charge" → échange (public/interne) → résout ou réassigne.

### Externe sans compte

Envoie un email → ticket créé auto → reçoit un magic link (`/t/ABC123?token=...`) → consulte ses tickets, répond. Chaque nouvel email = nouveau ticket. Le magic link donne accès à tous ses tickets ouverts.

---

## 6. Modèle de données

```
User          (id, email, nom, langue, groupes[], rôles_par_groupe)
Group         (id, nom, slug, email_inbound, paramètres)
Ticket        (id, numéro, sujet, description, statut, priorité,
               demandeur_id, agent_id, group_id, category_id, sla_deadline)
Comment       (id, ticket_id, auteur_id, contenu, public/privé)
Attachment    (id, ticket_id/comment_id, nom, taille, chemin_chiffré)
Role          (id, nom, permissions[])
AuditLog      (id, user_id, action, entité, entité_id, IP, timestamp, détail)
KBArticle     (id, titre, contenu, visibilité, catégorie, version)
MagicToken    (id, email, ticket_ids[], token_hash, expire_le, révoqué)
```

---

## 7. Intégrations

### Email

| Élément | Détail |
|---|---|
| Adresses inbound | `support-it@`, `support-sav@`, `rh@` → routage auto par `Delivered-To` vers le bon groupe |
| Envoi | Brevo (hébergé UE) |
| Réception | Webhook inbound Brevo/SES → parse → création ticket |
| Threading | `Message-ID` / `In-Reply-To` |

### Auth0

- **MVP** : Database Connection (email + mot de passe) pour tous les utilisateurs avec compte
- **Plus tard** : SSO entreprise (OIDC/SAML) en V1.1 ou V2
- 2FA pour Admin et Agent N2
- Magic link géré côté app (pas Auth0)

### Teams (V1.1)

Bot/app Teams : `/ticket` ou carte adaptative.

---

## 8. RGPD

- Hébergement UE uniquement, chiffrement TLS + au repos
- AuditLog immutable (qui a vu/modifié quoi)
- Conservation automatique des tickets fermés (ex: 2 ans), **désactivable** par l'Admin, date personnalisable par ticket
- Droit d'accès / export / effacement manuel
- Pas de consentement marketing
- Scan antivirus des pièces jointes

---

## 9. Stack technique

| Couche | Technologie |
|---|---|
| Front | React 18 + TypeScript + Vite |
| Back | Node.js + Express + TypeScript |
| BDD | PostgreSQL + full-text search |
| Temps réel | SSE |
| Auth | Auth0 (OIDC) |
| Email | Brevo (UE) |
| Stockage fichiers | S3 compatible UE |
| Hébergement | Cloud UE (OVH/Scaleway/Hetzner) |
| i18n | FR / EN |

---

## 10. Arborescence

```
apps/
  web/          front React (pages, composants, hooks, i18n)
  api/          back Node (modules, entities, middleware, db)
packages/
  shared/       types et constantes partagés front/back
docs/
  CDC.md        ce document
```
