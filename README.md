# Ticketing App

Application web de ticketing généraliste (support interne & externe).

## Stack

- **Front** : React 18 + TypeScript + Vite
- **Back** : Node.js + Express + TypeScript
- **BDD** : PostgreSQL (full-text search)
- **Temps réel** : SSE (Server-Sent Events)
- **Auth** : interne (bcrypt + JWT), gratuit — aucun service externe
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

## Déploiement local (sans Docker)

### Architecture

```
┌──────────────────────────────────────────────┐
│              Serveur local (LAN)             │
│                                              │
│   ┌─────────┐    ┌─────────────────────┐    │
│   │ Navigateur│───→│  Nginx (port 80)    │    │
│   │  users    │    │  ┌───────────────┐  │    │
│   └─────────┘    │  │ Front React   │  │    │
│                  │  │ (statique)    │  │    │
│                  │  └───────────────┘  │    │
│                  │  ┌───────────────┐  │    │
│                  │  │ API Node.js   │◄─┼────┼──→ PostgreSQL
│                  │  │ (PM2, :3000)  │  │    │    (:5432)
│                  │  └───────────────┘  │    │
│                  └─────────────────────┘    │
└──────────────────────────────────────────────┘
```

| Composant | Rôle | Comment il tourne |
|---|---|---|
| **PostgreSQL** | Base de données | Service système |
| **API Node.js** | Back-end (logique métier) | Géré par **PM2** |
| **Front React** | Interface web | Fichiers statiques servis par **Nginx** |
| **Nginx** | Point d'entrée unique | Reverse proxy (front + `/api`) |

### Prérequis

```bash
sudo apt install postgresql-16 nginx
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
```

### Déploiement rapide

```bash
git clone <repo-url> /var/www/lgt
cd /var/www/lgt
./deploy/scripts/deploy-local.sh   # 1er run : crée le .env à remplir
# remplir .env (DB, Auth0, Brevo), puis relancer le script
```

Le script `deploy/scripts/deploy-local.sh` automatise tout :
1. Création de la base PostgreSQL + migrations
2. `npm install` + build (API + front)
3. Copie du front dans `/var/www/lgt/web/`
4. Démarrage de l'API via PM2
5. Installation de la config Nginx

### Accès

```
http://lgt.local    (ou l'IP du serveur, ex: http://192.168.1.50)
```

### Mise à jour

```bash
cd /var/www/lgt
git pull
./deploy/scripts/deploy-local.sh
```

### Commandes utiles

```bash
pm2 status              # état des process
pm2 logs lgt-api        # logs API en temps réel
pm2 restart lgt-api     # redémarrer l'API
sudo systemctl status nginx
```

### Fichiers de déploiement

| Fichier | Rôle |
|---|---|
| `.env.example` | Template des variables d'environnement |
| `deploy/nginx/lgt.conf` | Config Nginx (reverse proxy) |
| `deploy/ecosystem.config.js` | Config PM2 pour l'API |
| `deploy/scripts/deploy-local.sh` | Script de déploiement automatisé |
| `deploy/README.md` | Guide détaillé étape par étape |

## Exploitation & conformité

- **Runbook** (déploiement, TLS, rétention RGPD, purge, export/effacement, sauvegardes, supervision) : [docs/RUNBOOK.md](docs/RUNBOOK.md)
- **Règles de sécurité** : [docs/SECURITE.md](docs/SECURITE.md)
- **Roadmap & sprints** : [docs/ROADMAP.md](docs/ROADMAP.md)
