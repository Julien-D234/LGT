# Déploiement local (sans Docker)

Guide pour déployer LGT sur un serveur interne, sans conteneurisation.

## Prérequis

| Outil | Version | Installation |
|---|---|---|
| Node.js | 20+ | `curl -fsSL https://deb.nodesource.com/setup_20.x \| sudo -E bash - && sudo apt install -y nodejs` |
| PostgreSQL | 16 | `sudo apt install postgresql-16` |
| Nginx | - | `sudo apt install nginx` |
| PM2 | - | `sudo npm install -g pm2` |

## Déploiement rapide

```bash
# 1. Cloner le repo sur le serveur
sudo mkdir -p /var/www/lgt
sudo chown $USER /var/www/lgt
git clone <repo-url> /var/www/lgt

# 2. Lancer le script de déploiement
cd /var/www/lgt
chmod +x deploy/scripts/deploy-local.sh
./deploy/scripts/deploy-local.sh
```

Le script s'arrête la première fois pour te demander de remplir le `.env`.

## Déploiement manuel (étape par étape)

```bash
cd /var/www/lgt

# 1. Variables d'environnement
cp .env.example .env
nano .env   # remplir les valeurs

# 2. PostgreSQL
sudo -u postgres psql -c "CREATE USER ticketing WITH PASSWORD 'xxx';"
sudo -u postgres psql -c "CREATE DATABASE ticketing OWNER ticketing;"

# 3. Build
npm install
npm run build

# 4. Front statique
sudo mkdir -p /var/www/lgt/web
sudo cp -r apps/web/dist/. /var/www/lgt/web/

# 5. API avec PM2
sudo mkdir -p /var/log/lgt
pm2 start deploy/ecosystem.config.js
pm2 save
pm2 startup systemd

# 6. Nginx
sudo cp deploy/nginx/lgt.conf /etc/nginx/sites-available/lgt
sudo ln -sf /etc/nginx/sites-available/lgt /etc/nginx/sites-enabled/lgt
sudo nginx -t && sudo systemctl reload nginx
```

## Accès

| Service | URL |
|---|---|
| Application | `http://lgt.local` (ou IP du serveur) |
| API | `http://lgt.local/api` |

Ajouter `lgt.local` dans le fichier `hosts` des postes clients :
```
192.168.x.x   lgt.local
```

## Commandes utiles

```bash
pm2 logs lgt-api          # logs API
pm2 restart lgt-api       # redémarrer l'API
pm2 status                # état des process
sudo systemctl status nginx
sudo tail -f /var/log/nginx/error.log
```

## Mise à jour

```bash
cd /var/www/lgt
git pull
./deploy/scripts/deploy-local.sh
```

## Fichiers

| Fichier | Rôle |
|---|---|
| `.env.example` | Template des variables d'environnement |
| `deploy/nginx/lgt.conf` | Config Nginx (reverse proxy) |
| `deploy/ecosystem.config.js` | Config PM2 pour l'API |
| `deploy/scripts/deploy-local.sh` | Script de déploiement automatisé |
