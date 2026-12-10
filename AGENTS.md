# Infos sur le dépôt

## Projet

Application web de ticketing généraliste (support interne & externe) — monorepo front React / back Node.js / PostgreSQL.

## Où trouver quoi

| Info | Fichier |
|---|---|
| Cahier des charges complet | `docs/CDC.md` |
| Arborescence détaillée + graph | `docs/ARBORESCENCE.md` |
| Tâches à réaliser (MVP → V2) | `docs/ROADMAP.md` |
| Règles de sécurité | `docs/SECURITE.md` |
| Démarrage rapide | `README.md` |

## Commandes utiles

```bash
npm install          # installer les dépendances (workspaces)
npm run dev          # lance API (3000) + Web (5173) en parallèle
docker compose up    # PostgreSQL local sur 5432
```

## Stack

React 18 + Vite (front) · Node.js + Express (back) · PostgreSQL · SSE · Auth interne (bcrypt + JWT, gratuit) · Brevo · i18n FR/EN.
