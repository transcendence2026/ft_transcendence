*This project has been created as part of the 42 curriculum by aboussem, patquesa, adruz-to, ancanale, anagarri.*

# TasteSync

## Description

**TasteSync** is a real-time social gastronomy web application. It helps users discover restaurants and dishes, compare options, share ratings and social posts, find friends, chat live, and receive personalized food recommendations.

The key features are:
- email/password and 42 OAuth authentication, with optional TOTP 2FA;
- user profiles, avatars, privacy controls, friend requests, blocks, and online presence;
- real-time direct chat and persistent message history;
- notifications for social activity;
- restaurant discovery with cuisine, price, rating, and text filters;
- reviews, favorite restaurants, social posts, likes, and file uploads;
- cosine-similarity recommendations and Bayesian cold-start ranking;
- an AI menu assistant backed by Ollama or an OpenAI-compatible provider;
- GDPR-style account export and deletion tools;
- Prometheus, Grafana, and cAdvisor monitoring;
- Docker Compose deployment with HTTP, HTTPS, PWA support, and database backups.

## Instructions

### Prerequisites

- Docker Engine with Docker Compose.
- `make`.
- OpenSSL for the local self-signed certificates.
- A `.env` file based on `.env.example`.
- Optional: NVIDIA Container Toolkit and an NVIDIA Docker runtime for GPU-accelerated Ollama.

Supported versions used by the project include React 19, Vite 7, NestJS 12, TypeScript 5, Prisma 5, PostgreSQL 15, and Node.js 20. Use Docker for the evaluated environment to avoid installing every local dependency.

### Configuration

Copy the environment template:

```sh
cp .env.example .env
```

At minimum, set a unique `JWT_SECRET` and replace development database credentials outside local evaluation. OAuth requires `FORTY_TWO_CLIENT_ID`, `FORTY_TWO_CLIENT_SECRET`, and `FORTY_TWO_REDIRECT_URI`. The AI settings are `AI_PROVIDER_URL`, `AI_MODEL`, and optional `AI_API_KEY`.

Example AI defaults:

```text
AI_PROVIDER_URL=http://ollama:11434/v1
AI_MODEL=qwen3:4b
AI_API_KEY=
OLLAMA_KEEP_ALIVE=5m
```

Development database defaults are defined in `.env.example` and the Compose files. Never commit real secrets or OAuth credentials.

### Run the production-style stack

```sh
make up
```

The default `docker-compose-prod.yml` stack starts PostgreSQL, NestJS, Nginx, Ollama, database backups, and monitoring. It also generates a local certificate when needed, pushes the Prisma schema, and runs the seed script.

**Warning:** `make up` seeds the database. The seed script clears and recreates demo users, posts, messages, restaurants, dishes, reviews, and related records. Do not run it against data that must be preserved.

Default URLs:
- application over HTTPS: `https://localhost:8443`;
- application over HTTP: `http://localhost:8080`;
- Prometheus: `http://localhost:9090`;
- Grafana: `http://localhost:9000`;
- cAdvisor: `http://localhost:8081`.

The Makefile automatically enables GPU Compose settings when Docker detects a usable NVIDIA runtime. Otherwise Ollama runs on CPU.

### Run the development stack

```sh
make up COMPOSE_FILE=docker-compose-dev.yml
```

The development stack provides Vite hot reload on `http://localhost:8080`, the NestJS API on `http://localhost:3000`, and PostgreSQL on `localhost:5432`. Pass the same `COMPOSE_FILE` value to Make commands that manage this stack.

### Common commands

```sh
make ps
make logs
make down
make push
make seed
make users
make backup
make restore BACKUP_FILE=backups/file.sql.gz
make monitor
make monitor-down
make clean
```

`make seed` and `make clean` are destructive. `make restore` replaces the database contents. `make clean` removes application and monitoring volumes and local certificates while preserving the external Ollama model volume.

### PWA and local certificates

Nginx serves the application over HTTPS with `proxy/certs/selfsigned.crt` and `proxy/certs/selfsigned.key`. Browsers will initially trust the local certificate. In Chrome, the certificate can be imported through `chrome://certificate-manager` under local certificates and trusted certificates, and Chrome must then be restarted. Running `make clean` deletes the certificate, so it must be regenerated and imported again after the next `make up`.

## Resources

- [React documentation](https://react.dev/)
- [Vite documentation](https://vite.dev/)
- [NestJS documentation](https://docs.nestjs.com/)
- [Prisma documentation](https://www.prisma.io/docs)
- [PostgreSQL documentation](https://www.postgresql.org/docs/)
- [Tailwind CSS documentation](https://tailwindcss.com/docs)
- [Passport 42 / OAuth 2.0](https://www.passportjs.org/)
- [Ollama API documentation](https://github.com/ollama/ollama/blob/main/docs/api.md)
- [Prometheus documentation](https://prometheus.io/docs/)
- [Grafana documentation](https://grafana.com/docs/)
- [Docker Compose documentation](https://docs.docker.com/compose/)

### AI usage

AI assistants were used during development to:
- scaffold Nest modules, DTOs, and Prisma relations;
- draft and refactor React UI layouts and Tailwind styles;
- debug Docker Compose, authentication, WebSocket, and PWA issues;
- help document the recommendation engine and benchmark findings;
- restructure this README against the project and subject requirements.

The project also implements a menu assistant: `backend/src/ai-chat/` sends catalog questions to Ollama or an OpenAI-compatible provider and exposes menu lookup tools. All AI-generated code, documentation, and configuration produced during development was reviewed and adapted by team members. The AI assistant is not used to silently replace or validate team implementation work.

## Team Information

| Login | Role(s) | Responsibilities |
|---|---|---|
| `aboussem` | Frontend Developer | Messaging UI, restaurant and dish UI, frontend integration and profile/dashboard work. |
| `patquesa` | Security Developer | Authentication, JWT/OAuth hardening, 2FA, validation, security headers, and security-related features. |
| `adruz-to` | Database Developer / Project Manager | Prisma schema and migrations, seed data, gastronomic data, recommendation support, and project coordination. |
| `ancanale` | Frontend UI Developer / AI Developer | Frontend surfaces, restaurant/profile UI, AI menu chat and AI tool integration. |
| `anagarri` | Tech Lead / Containers Developer | Technical direction, Docker/Compose infrastructure, container networking, monitoring integration, and evaluation readiness. |

Roles overlap across the team, and each member is expected to understand the work of the modules listed in their name.

## Project Management

- Git and GitHub branches and pull requests are used for feature integration.
- GitHub Issues and pull requests organize work and expose blockers and review items.
- Discord and intra communication are used for team coordination and informal meetings.
- Work is divided by subsystem, but database, API, frontend, container, and security changes are reviewed through shared integration branches.
- `anagarri` acts as technical lead for architecture and container-sensitive changes.

## Technical Stack

| Area | Choice | Justification |
|---|---|---|
| Frontend | React 19 + Vite 7 + Tailwind CSS 4 | Component-based UI, fast development, responsive styling, and PWA support. |
| Backend | NestJS 12 + TypeScript | Clear modules, dependency injection, validation, guards, REST endpoints, and WebSocket integration. |
| Database | PostgreSQL 15 + Prisma | Relational integrity for social, preference, restaurant, review, and message data, plus a typed Prisma client. |
| Real-time | Native WebSockets through `@nestjs/websockets` and `ws` | Live chat, presence, and notifications with a stateful gateway. |
| Authentication | JWT cookies, Passport 42, bcrypt, otplib | Password login, OAuth 2.0, refresh support, role guards, and TOTP 2FA. |
| AI | Ollama or an OpenAI-compatible API | Local inference is the default; provider configuration keeps credentials on the backend. |
| Edge | Nginx + local TLS | One public entry point, static SPA serving, API/WebSocket proxying, uploads, and HTTP/HTTPS. |
| Deployment | Docker Compose + Make | Reproducible development and production-style environments with named volumes and private networks. |
| Monitoring | Prometheus + Grafana + cAdvisor | API metrics, container telemetry, and operational dashboards. |

The team chose a modular Nest monolith with PostgreSQL rather than microservices because the features share users, social relations, recommendations, and review data. Docker network separation isolates the database and private AI service while Nginx remains the public edge.

## Database Schema

The PostgreSQL schema is defined in `backend/prisma/schema.prisma`, with migrations in `backend/prisma/migrations/` and demo records in `backend/prisma/seed.ts`.

Main structures and relationships:
- `User` has one `Profile` and one `Preference`; it owns posts, reviews, friend relations, blocks, messages, notifications, and favorite restaurants.
- `Friendship` connects two users with `PENDING`, `ACCEPTED`, or `DECLINED` status.
- `Post` belongs to a user and has `PostImage` and `PostLike` records.
- `Restaurant` belongs to a cuisine and price range and contains multiple `Dish` records.
- `Dish` belongs to a restaurant and has tags and one or more reviews.
- `Review` connects a user to a dish and stores a 1–5 rating plus an optional comment.
- `FavoriteRestaurant` creates a unique user/restaurant relationship.
- `Message` stores direct text plus sender and receiver relations.
- `ConversationArchive` stores a per-user/per-peer archive state.
- `Notification` stores unread or read social events and optional request identifiers.

Key enums are `Role` (`USER`, `ADMIN`, `MODERATOR`), `Status` (`ONLINE`, `OFFLINE`), `Cuisine`, and `FriendshipStatus`. Database indexes support cuisine/price search, keyset pagination, review aggregation, friendship lookups, unread notifications, and social relations.

## Features List

| Feature | Owner(s) | Functionality |
|---|---|---|
| Authentication | `patquesa` | Register/login, bcrypt passwords, JWT cookies, refresh, validation, and logout. |
| 42 OAuth | `patquesa` | Passport 42 login and OAuth callback handling. |
| TOTP 2FA | `patquesa` | Generate a QR setup, enable TOTP, and validate login challenges. |
| Security hardening | `patquesa` | Helmet, throttling, validation pipes, JWT algorithm checks, admin/moderator guards, and block rules. |
| Profiles and avatars | `ancanale`, `patquesa`, `aboussem` | Profile editing, default/removed avatars, privacy, and profile surfaces. |
| Friends and presence | team | Friend requests, acceptance/rejection, removal, blocking, online status, and presence updates. |
| Real-time chat | `aboussem`, `ancanale` | Live WebSocket conversations, persistent history, archive controls, and blocked-user handling. |
| Notifications | team | Persistent notifications and WebSocket delivery for social events. |
| Restaurants and dishes | `adruz-to`, `aboussem`, `ancanale` | Seeded catalog, restaurant details, favorite restaurants, dish cards, and review entry points. |
| Advanced search | `adruz-to`, `ancanale` | Cuisine/price/rating/text filters, cursor pagination, sorting, escaped parameters, and user search. |
| Social posts | team | Create/edit/delete posts, attach images, view feeds, and like posts. |
| Recommendations | `adruz-to`, `ancanale`, `aboussem` | Cosine preference vectors, excluded reviewed dishes, similar-friend matching, and Bayesian cold start. |
| AI menu assistant | `ancanale` | Ollama/OpenAI-compatible chat and menu-tool calls for the restaurant catalog. |
| GDPR export/delete | `patquesa`, team | Account data export and account deletion flows. |
| File uploads | team | Validated avatar and post uploads, file storage, and upload proxying. |
| PWA | `patquesa`, team | Installable manifest, service worker, offline app shell, and update behavior. |
| Monitoring | `anagarri`, `patquesa` | Prometheus metrics, cAdvisor container metrics, and Grafana dashboards. |
| Docker and HTTPS | `anagarri` | Development and production Compose stacks, Nginx/TLS, private networks, Ollama, GPU support, and backups. |

## Modules

The implementation claims 14 mandatory points plus 8 bonus points.

| Module | Type | Pts | Implementation | Owner(s) |
|---|---|---:|---|---|
| Frontend + backend framework | Major | 2 | React/Vite SPA backed by a modular NestJS API. | team |
| Real-time WebSockets | Major | 2 | Chat, presence, and notification gateways using the Nest/`ws` stack. | `aboussem`, `ancanale`, team |
| User interaction | Major | 2 | Profiles, friends, blocks, chat, privacy, and social feeds. | team |
| Standard user management | Major | 2 | Profile editing, avatars, friend management, status, roles, and account privacy. | team |
| Recommendation system | Major | 2 | Cosine similarity, preference vectors, Bayesian averages, cold start, caching, and friend similarity. | `adruz-to`, `ancanale` |
| Prometheus + Grafana | Major | 2 | Nest metrics endpoint, cAdvisor, Prometheus scraping, Grafana dashboards, and backup visibility. | `anagarri`, `patquesa` |
| ORM | Minor | 1 | Prisma schema, migrations, typed client, seed script, relations, and indexes. | `adruz-to` |
| Notification system | Minor | 1 | Persisted notifications plus WebSocket delivery and read-state endpoints. | team |
| Custom design system | Minor | 1 | Shared React UI components and component documentation. | `ancanale`, `aboussem` |
| Advanced search | Minor | 1 | Cursor pagination, filters, keyset ordering, raw SQL, escaped search, and user search. | `adruz-to`, `ancanale` |
| File upload | Minor | 1 | Multer configuration, avatar/post uploads, validation, and Nginx-served storage. | team |
| 42 OAuth 2.0 | Minor | 1 | Passport 42 strategy and callback integration. | `patquesa` |
| TOTP 2FA | Minor | 1 | Secret generation, QR code setup, login challenge, and enable/disable endpoints. | `patquesa` |
| GDPR compliance | Minor | 1 | PDF/JSON account export and account deletion. | `patquesa`, team |
| PWA | Minor | 1 | Installable manifest, service worker, offline shell, and cached API strategies. | `patquesa`, team |

**Point calculation:** 6 major modules × 2 = 12 points, plus 9 minor modules × 1 = 9 points, for a **21-point claimed implementation**. The project is nevertheless grouped around the subject’s mandatory 14-point baseline and extra modules. The exact score defended during evaluation must match the modules demonstrated in the running project.

## Individual Contributions

- **aboussem:** implemented frontend messaging and the restaurant/dish-facing UI. Also contributed to application integration and frontend state/presentation. Backend work was limited compared with the frontend and data/security owners.
- **patquesa:** owned authentication and security work: JWT and OAuth handling, TOTP, security headers, rate limiting, validation, roles, GDPR and PWA integration.
- **adruz-to:** owned the Prisma/PostgreSQL data layer, seed content and demo catalog, recommendation support, search/backend data structures, and project coordination.
- **ancanale:** owned frontend UI surfaces and the AI menu chat, including provider integration and tool calls used to query the menu.
- **anagarri:** served as technical lead for Docker, Compose, Nginx, container networks, monitoring, backups, and deployment configuration.

Main implementation challenges included connecting cookie-based authentication to WebSocket/Nginx routes, keeping the Prisma schema and seed data consistent, merging separate frontend/backend contributions, configuring PWA behavior around local certificates, and keeping Ollama or OpenAI-compatible providers usable behind Docker networking.
