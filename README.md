# Ticketing App

Application web de ticketing généraliste (support interne & externe).

## Stack

- **Front** : React 18 + TypeScript + Vite
- **Back** : Node.js + Express + TypeScript
- **BDD** : PostgreSQL (full-text search)
- **Temps réel** : SSE (Server-Sent Events)
- **Auth** : Auth0 (OIDC)
- **Email** : Brevo (envoi) + inbound webhook (réception)
- **i18n** : FR / EN

## Structure

```
apps/
  web/     → front React
  api/     → back Node.js
packages/
  shared/  → types & constantes partagés
docs/
  CDC.md   → cahier des charges
```

## Démarrage

```bash
npm install
npm run dev
```
