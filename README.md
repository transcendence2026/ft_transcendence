*This project has been created as part of the 42 curriculum by aboussem, patquesa, adruz-to, ancanale, BelGarrido.*

# TasteSync

## Description

**TasteSync** is a real-time social gastronomy web application. Users discover restaurants and dishes, rate food, follow friends, chat live, receive notifications, and get personalized dish recommendations based on their taste profile.

Key features:
- Secure authentication (email/password, 42 OAuth, optional TOTP 2FA)
- Profiles, avatars, friends, online presence
- Real-time chat and notifications (WebSockets)
- Restaurant discovery with advanced search (filters, sorting, cursor pagination)
- Reviews, social posts, file uploads
- ML-style recommendation engine (cosine similarity + Bayesian cold start)
- GDPR export/delete tools
- Prometheus + Grafana monitoring
- Dockerized single-command deployment with HTTPS

## Instructions

### Prerequisites
- Docker + Docker Compose
- `make`
- OpenSSL (for local self-signed certs)
- Copy environment template: `cp .env.example .env` and fill secrets (especially `JWT_SECRET` and 42 OAuth credentials)

### Run (production-like stack — default)
```sh
make up
```

This builds and starts PostgreSQL, the NestJS backend, Nginx (static frontend + TLS), Ollama, and monitoring. Certificates are generated automatically if missing. NVIDIA Docker support is enabled automatically when available. `make up` does not seed or erase demo data; run `make seed` explicitly if needed.

- App (HTTPS): https://localhost:8443 (accept the self-signed certificate warning)
- App (HTTP, PWA-friendly local eval): http://localhost:8080
- Grafana/Prometheus: see `monitoring/` (started by `make monitor` / included in `make up`)

#### PWA & Local HTTPS Certificate Setup

Because the production stack serves traffic over HTTPS using a locally generated self-signed certificate (`proxy/certs/selfsigned.crt`), Chromium isolates TLS verification for installed PWAs. Without trusting the local certificate, the browser blocks Service Worker offline caching and shows a certificate warning when returning from external 42 OAuth redirects (`https://localhost:8443/api/auth/oauth/42/callback`).

To test the full PWA (installability, offline mode, and 42 OAuth login) over `https://localhost:8443` without warnings:

1. Run `make up` (generates `proxy/certs/selfsigned.crt` if missing).
2. Open Google Chrome and navigate to `chrome://certificate-manager`.
3. Go to **Local certificates** → **Custom** → **Installed by you**.
4. Under **Trusted Certificates**, click **Import** and select `proxy/certs/selfsigned.crt`.
5. Restart Chrome completely before opening `https://localhost:8443` and installing the PWA.

Note: `http://localhost:8080` is also kept open for basic local PWA testing without HTTPS, though 42 OAuth callbacks default to HTTPS `:8443`. Running `make clean` removes `proxy/certs/`, so a newly generated certificate must be re-imported on the next `make up`.


### Seed demo data (optional, destructive to seed rows)
```sh
make seed
```

Default seeded users use password `Password123!` and emails like `*@tastesync.dev` (run `make users` to list emails).

### Development Compose
```sh
make up COMPOSE_FILE=docker-compose-dev.yml
```

The development stack exposes the Vite frontend (typically http://localhost:8080) with hot reload and also starts monitoring. Prefer the production Compose file for evaluation (HTTPS + single public entry).

### Useful commands
```sh
make logs
make ps
make down
make clean          # tear down app/monitoring volumes + certs; preserve Ollama models
make monitor        # monitoring only
make monitor-down
```

## Resources

- [NestJS documentation](https://docs.nestjs.com/)
- [React documentation](https://react.dev/)
- [Prisma documentation](https://www.prisma.io/docs)
- [PostgreSQL documentation](https://www.postgresql.org/docs/)
- [Tailwind CSS](https://tailwindcss.com/docs)
- [Prometheus](https://prometheus.io/docs/) / [Grafana](https://grafana.com/docs/)
- [Passport 42 strategy](https://www.passportjs.org/)
- Intra OAuth: https://api.intra.42.fr/apidoc

### AI usage
AI assistants (Cursor / Copilot-style tools) were used to:
- Scaffold and refactor Nest modules, DTOs, and Prisma relations
- Draft UI layout variants and Tailwind utility class cleanup
- Help write search/recommendation explanations and docs under `docs/`
- Accelerate README restructuring against the subject checklist

All AI-generated output was reviewed, tested, and adapted by the team before merge. Team members remain responsible for explaining every claimed module during evaluation.

## Team Information

| Login | Role(s) | Responsibilities |
|-------|---------|------------------|
| aboussem | Tech Lead / Developer | Architecture, Docker/HTTPS, auth/security, backend core, monitoring integration |
| patquesa | Product Owner / Developer | Product backlog, feature priorities, social/profile UX validation |
| adruz-to | Developer | Frontend UI, design system components, profile/dashboard surfaces |
| ancanale | Project Manager / Developer | Coordination, task tracking, restaurants/search/recommendation areas |
| BelGarrido | Developer | Frontend features, GDPR/privacy surfaces, QA and polish |

Roles may be shared across a 5-person team; every member contributes to both mandatory work and modules.

## Project Management

- Work organized via GitHub Issues / PRs on `transcendence2026/ft_transcendence`
- Feature branches merged through pull requests into shared integration branches
- Sync through Discord / intra communication for blockers and planning
- Code review expected on non-trivial PRs; Tech Lead reviews architecture-sensitive changes

## Technical Stack

| Layer | Choice | Why |
|-------|--------|-----|
| Frontend | React 19 + Vite 7 + Tailwind CSS 4 | Component model, fast DX, utility styling for responsive UI |
| Backend | NestJS 12 (Express platform) | Structured modules, guards, validation pipes, WS gateway |
| Database | PostgreSQL 15 + Prisma ORM | Relational integrity for social graph; typed migrations/schema |
| Real-time | Native WebSockets (`@nestjs/websockets` + `ws`) | Chat, presence, live notifications |
| Auth | JWT cookies, bcrypt, Passport 42, otplib 2FA | Mandatory auth + OAuth/2FA modules |
| Edge | Nginx + TLS (self-signed locally) | HTTPS termination, static SPA, upload proxy |
| Monitoring | Prometheus + Grafana | Metrics scraping and dashboards |
| Deploy | Docker Compose + Makefile | Single-command reproducible stack |

Major choices favor a coherent Nest monolith with clear module boundaries over premature microservices, while still shipping multi-container isolation (db / api / proxy / monitoring).

## Database Schema

PostgreSQL schema is defined in `backend/prisma/schema.prisma`.

Core entities and relations:
- **User** ↔ **Profile**, **Preference** (1:1)
- **User** ↔ **Friendship**, **Block** (social graph)
- **User** ↔ **Post** / **PostImage** / **PostLike**
- **Restaurant** ↔ **Dish** ↔ **Review**, **Tag**
- **User** ↔ **FavoriteRestaurant**
- **User** ↔ **Message** (direct chat) + **ConversationArchive**
- **User** ↔ **Notification**

Enums include `Role`, `Status` (ONLINE/OFFLINE), `Cuisine`, `FriendshipStatus`. Indexes cover search/feed paths (`cuisine+priceRange`, keyset `createdAt+id`, notification unread queries).

## Features List

| Feature | Who (primary) | Notes |
|---------|---------------|-------|
| Register / login / JWT cookies | aboussem | Hashed passwords, validation FE+BE |
| 42 OAuth | aboussem | Intra OAuth 2.0 |
| TOTP 2FA | aboussem | Setup + login challenge |
| Profiles + avatars | adruz-to / team | Default avatar when unset |
| Friends + online status | patquesa / team | WS presence |
| Real-time chat | team | Persist history |
| Notifications | team | Friends/posts events over WS |
| Discover / restaurants / reviews | ancanale / team | Social gastronomy core |
| Advanced search | ancanale | Filters + cursor pagination |
| Recommendations | ancanale | Preference vectors |
| File uploads | team | Avatars/posts with type checks |
| GDPR export/delete | BelGarrido / team | User data tools |
| Privacy + Terms pages | BelGarrido / team | Footer links |
| Design system + `/components` | adruz-to | Reusable UI kit |
| PWA installability | team | Service worker via Vite PWA |
| Prometheus/Grafana | aboussem | Ops dashboards |
| Docker HTTPS deploy | aboussem | `make up` |

## Modules

Target: **≥ 14 points**. Claimed modules below are implemented in code and intended for defense.

| Module | Type | Pts | Implementation summary | Owners |
|--------|------|-----|------------------------|--------|
| Framework FE + BE (React + NestJS) | Major | 2 | Full SPA + Nest modular API | team |
| Real-time WebSockets | Major | 2 | Chat, presence, notification push | team |
| User interaction (chat, profile, friends) | Major | 2 | Messaging + profiles + friendship graph | team |
| Standard user management | Major | 2 | Profile edit, avatar, friends online, profile page | team |
| Recommendation system (ML) | Major | 2 | Cosine similarity + Bayesian cold-start | ancanale |
| Prometheus + Grafana monitoring | Major | 2 | Metrics endpoint + dashboards | aboussem |
| ORM (Prisma) | Minor | 1 | Typed schema + relations | team |
| Notification system | Minor | 1 | Persist + live notify on key social events | team |
| Custom design system (≥10 components) | Minor | 1 | Shared kit + playground | adruz-to |
| Advanced search | Minor | 1 | Filters, sort, cursor pagination | ancanale |
| File upload & management | Minor | 1 | Images with validation/storage | team |
| OAuth 2.0 (42) | Minor | 1 | Passport 42 login | aboussem |
| 2FA | Minor | 1 | TOTP enable/verify | aboussem |
| GDPR compliance | Minor | 1 | Export + delete user data | BelGarrido |
| PWA | Minor | 1 | Installable offline-capable shell | team |

**Claimed total: 22 points** (14 mandatory + extras as bonus buffer).

Not claimed (missing or incomplete — do not defend as done):
- Public API with API key + OpenAPI docs
- SSR, collaborative live editing
- i18n (3 languages) / RTL / extra-browser certification
- Advanced roles/permissions enforcement, organizations
- ELK, ModSecurity + Vault
- Product analytics dashboard, blockchain
- Any gaming module (out of scope for TasteSync)

## Individual Contributions

- **aboussem**: Docker/Makefile/HTTPS nginx, Nest auth (JWT, OAuth, 2FA), backend architecture, monitoring wiring, evaluation readiness.
- **patquesa**: Product direction, social flows, friends/profile behaviour, acceptance of UX against backlog.
- **adruz-to**: Design system components, profile/dashboard UI, visual consistency.
- **ancanale**: Restaurants/search/recommendation domain, Prisma schema evolution for gastronomy models, project coordination.
- **BelGarrido**: Privacy/GDPR UI and related flows, frontend polish and feature completion.

Challenges included migrating early Express/Mongo experiments to Nest/Postgres, keeping real-time auth (cookie JWT) consistent across WS proxies, and balancing seed/demo data with safe deploy defaults (`make seed` is explicit, not automatic).
