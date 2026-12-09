# Règles de sécurité

## Authentification

- Auth0 (OIDC) obligatoire pour tous les accès internes — aucun mot de passe stocké localement.
- 2FA (TOTP) obligatoire pour les rôles Admin et Agent N2.
- Magic links externes : token signé (JWT) à portée limitée (ses tickets uniquement), expiration 30 jours, révocable.
- Rate limiting : 10 consultations/heure par magic token, 5 tickets/heure par email externe.

## Autorisation

- RBAC strict : chaque requête vérifie la permission granulaire (`ticket.view.group`, `ticket.assign.other`...).
- Filtrage systématique par `group_id` côté back — jamais confiance au front.
- Les demandeurs externes ne voient que leurs propres tickets.

## Données

- TLS 1.3 obligatoire partout (HTTPS, pas de HTTP).
- Chiffrement au repos (PostgreSQL + S3).
- Pièces jointes : scan antivirus à l'upload, stockage S3 UE, métadonnées chiffrées.
- Secrets (clés API, DB) en variables d'environnement — jamais commités.

## Email

- Vérification SPF / DKIM / DMARC sur tout email entrant.
- Threading par `Message-ID` / `In-Reply-To` pour éviter les tickets dupliqués.

## Audit & conformité

- AuditLog immutable : toute action (login, view, edit, delete) loguée avec IP et timestamp.
- Hébergement 100 % UE (OVH/Scaleway/Hetzner).
- Conservation auto désactivable, effacement manuel possible, export sur demande (RGPD).
- Headers de sécurité : Helmet (CSP, HSTS, X-Frame-Options...).
