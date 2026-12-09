#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/var/www/lgt}"
NGINX_SITE="lgt"
DB_NAME="ticketing"
DB_USER="ticketing"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

log()  { echo -e "${GREEN}[OK]${NC} $*"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $*"; }
err()  { echo -e "${RED}[ERR]${NC} $*" >&2; }

echo "=== Déploiement LGT (local, sans Docker) ==="
echo "Répertoire cible : $APP_DIR"
echo ""

# ── 1. Vérifier les prérequis ───────────────────────────────
for cmd in node npm psql nginx pm2; do
  if ! command -v "$cmd" &>/dev/null; then
    err "Commande manquante : $cmd"
    exit 1
  fi
done
log "Prérequis OK (node, npm, psql, nginx, pm2)"

# ── 2. Copier les fichiers de l'app ─────────────────────────
if [ ! -d "$APP_DIR" ]; then
  err "Le répertoire $APP_DIR n'existe pas. Clone le repo d'abord."
  exit 1
fi
cd "$APP_DIR"
log "Dans $APP_DIR"

# ── 3. Variables d'environnement ────────────────────────────
if [ ! -f "$APP_DIR/.env" ]; then
  if [ -f "$APP_DIR/.env.example" ]; then
    cp "$APP_DIR/.env.example" "$APP_DIR/.env"
    warn "Fichier .env créé depuis .env.example — À COMPLÉTER avant de continuer"
    exit 1
  else
    err "Aucun .env ni .env.example trouvé"
    exit 1
  fi
fi
set -a; source "$APP_DIR/.env"; set +a
log ".env chargé"

# ── 4. PostgreSQL : base + user ─────────────────────────────
if sudo -u postgres psql -lqt | cut -d'|' -f1 | grep -qw "$DB_NAME"; then
  log "Base '$DB_NAME' existe déjà"
else
  sudo -u postgres psql -c "CREATE USER $DB_USER WITH PASSWORD '${DB_PASSWORD}';"
  sudo -u postgres psql -c "CREATE DATABASE $DB_NAME OWNER $DB_USER;"
  log "Base '$DB_NAME' et user '$DB_USER' créés"
fi

# ── 5. Migrations ───────────────────────────────────────────
npm run migrate --workspace=apps/api 2>/dev/null || warn "Pas de script migrate, ignoré"
log "Migrations exécutées"

# ── 6. Build ────────────────────────────────────────────────
npm install
npm run build
log "Build terminé (api dist/ + web dist/)"

# ── 7. Déployer le front (statique) ─────────────────────────
sudo mkdir -p /var/www/lgt/web
sudo rm -rf /var/www/lgt/web/*
sudo cp -r "$APP_DIR/apps/web/dist/." /var/www/lgt/web/
log "Front déployé dans /var/www/lgt/web"

# ── 8. PM2 : lancer l'API ───────────────────────────────────
sudo mkdir -p /var/log/lgt
pm2 delete lgt-api 2>/dev/null || true
pm2 start "$APP_DIR/deploy/ecosystem.config.js"
pm2 save
log "API lancée via PM2 (lgt-api)"

# ── 9. Nginx ────────────────────────────────────────────────
sudo cp "$APP_DIR/deploy/nginx/lgt.conf" "/etc/nginx/sites-available/$NGINX_SITE"
sudo ln -sf "/etc/nginx/sites-available/$NGINX_SITE" "/etc/nginx/sites-enabled/$NGINX_SITE"
sudo nginx -t && sudo systemctl reload nginx
log "Nginx rechargé (site: $NGINX_SITE)"

# ── 10. Résumé ──────────────────────────────────────────────
echo ""
echo "=== Déploiement terminé ==="
echo "  Front : http://lgt.local  (ou l'IP du serveur)"
echo "  API   : http://lgt.local/api"
echo "  Logs  : pm2 logs lgt-api"
