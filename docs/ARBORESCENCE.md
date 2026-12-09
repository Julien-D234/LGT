# Arborescence de l'application

## Vue d'ensemble (monorepo)

```mermaid
graph TD
    A[ticketing-app] --> B[apps]
    A --> C[packages]
    A --> D[docs]
    A --> E[docker-compose.yml]
    B --> F[web - React]
    B --> G[api - Node.js]
    C --> H[shared - types communs]
    D --> I[CDC.md]
    D --> J[ARBORESCENCE.md]
```

## Arborescence détaillée

```
ticketing-app/
├── package.json                  # workspaces racine
├── docker-compose.yml            # PostgreSQL local
├── .gitignore
├── README.md
│
├── apps/
│   ├── web/                      # ── FRONT React 18 + Vite + TS ──
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── vite.config.ts
│   │   ├── index.html
│   │   ├── public/
│   │   └── src/
│   │       ├── main.tsx
│   │       ├── App.tsx
│   │       ├── api/              # client HTTP (fetch vers /api)
│   │       ├── auth/             # Auth0 provider, guards, magic link
│   │       ├── pages/
│   │       │   ├── Login/
│   │       │   ├── Dashboard/
│   │       │   ├── Tickets/          # liste + filtres + recherche
│   │       │   ├── TicketDetail/     # timeline, commentaires, PJ
│   │       │   ├── NewTicket/        # formulaire (avec sélection groupe)
│   │       │   ├── MyTickets/        # portail externe (magic link)
│   │       │   ├── MagicLink/        # résolution token → redirect
│   │       │   └── Admin/
│   │       │       ├── Users/
│   │       │       ├── Roles/        # CRUD rôles + permissions
│   │       │       ├── Groups/       # CRUD groupes + email inbound
│   │       │       └── Settings/     # SLA, rétention RGPD, intégrations
│   │       ├── components/
│   │       │   ├── TicketList/
│   │       │   ├── TicketCard/
│   │       │   ├── CommentThread/    # public vs interne
│   │       │   ├── StatusBadge/
│   │       │   ├── PriorityBadge/
│   │       │   ├── SearchBar/
│   │       │   ├── NotificationBell/ # SSE
│   │       │   ├── LanguageSwitcher/ # FR/EN
│   │       │   ├── GroupSelector/
│   │       │   └── Modal/
│   │       ├── hooks/            # useTickets, useAuth, useSSE...
│   │       ├── types/
│   │       ├── i18n/             # fr.json, en.json
│   │       └── styles/
│   │
│   └── api/                      # ── BACK Node.js + Express + TS ──
│       ├── package.json
│       ├── tsconfig.json
│       ├── tests/
│       └── src/
│           ├── main.ts
│           ├── app.ts
│           ├── config/           # env, DB, Auth0, Brevo
│           ├── db/
│           │   ├── index.ts      # pool pg
│           │   ├── migrate.ts
│           │   └── migrations/   # schémas SQL
│           ├── entities/         # User, Group, Ticket, Comment, Attachment, Role, AuditLog, MagicToken, KBArticle
│           ├── modules/
│           │   ├── auth/         # login OIDC, magic link, JWT verify
│           │   ├── tickets/      # CRUD, assign-self, assign-other, statuts, priorités, recherche full-text
│           │   ├── comments/
│           │   ├── attachments/  # upload S3 + scan AV
│           │   ├── groups/
│           │   ├── roles/        # CRUD + matrice permissions
│           │   ├── users/
│           │   ├── email/        # inbound webhook (routage par adresse), outbound (Brevo)
│           │   ├── notifications/# SSE stream
│           │   ├── audit/        # AuditLog read
│           │   └── kb/           # V2
│           ├── middleware/       # authGuard, rbac, audit, errorHandler, rateLimit
│           ├── utils/
│           └── types/
│
├── packages/
│   └── shared/                   # ── TYPES & CONSTANTES PARTAGÉS ──
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── types/            # Ticket, User, Role, Group, Comment...
│           └── constants/        # statuts, priorités, permissions
│
└── docs/
    ├── CDC.md
    └── ARBORESCENCE.md
```

## Flux de données (vue logique)

```mermaid
flowchart LR
    U[Utilisateur] --> W[apps/web React]
    W -->|HTTP/JSON| A[apps/api Express]
    A -->|pg| DB[(PostgreSQL)]
    A -->|SSE| W
    E[Email entrant] -->|webhook| A
    A -->|Brevo| EM[Email sortant]
    A -->|OIDC| AU[Auth0]
    A -->|S3 UE| S[Stockage PJ]
```
