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
- Prometheus, Grafana, and cAdvisor monitoring with pre-provisioned dashboards;
- multi-stage Docker Compose deployment with HTTP/HTTPS Nginx edge proxy, PWA support, and automated PostgreSQL backups.
- Prometheus, Grafana, and cAdvisor monitoring with pre-provisioned dashboards;
- multi-stage Docker Compose deployment with HTTP/HTTPS Nginx edge proxy, PWA support, and automated PostgreSQL backups.

## Instructions

### Prerequisites

- Docker Engine with Docker Compose.
- `make`.
- OpenSSL for generating the local self-signed TLS certificates.
- A `.env` file based on `.env.example` (and optionally `monitoring/.env` based on `monitoring/.env.example`).
- OpenSSL for generating the local self-signed TLS certificates.
- A `.env` file based on `.env.example` (and optionally `monitoring/.env` based on `monitoring/.env.example`).
- Optional: NVIDIA Container Toolkit and an NVIDIA Docker runtime for GPU-accelerated Ollama.

Containerized versions used by the project include React 19, Vite 7, Tailwind CSS 4, NestJS 12, TypeScript 5, Prisma 5, PostgreSQL 15, Node.js 22 (`node:22-alpine`), and Nginx (`nginx:alpine`). Use Docker for the evaluated environment to avoid installing every local dependency.
Containerized versions used by the project include React 19, Vite 7, Tailwind CSS 4, NestJS 12, TypeScript 5, Prisma 5, PostgreSQL 15, Node.js 22 (`node:22-alpine`), and Nginx (`nginx:alpine`). Use Docker for the evaluated environment to avoid installing every local dependency.

### Configuration

Copy the environment template:

```sh
cp .env.example .env
```

At minimum, set unique `JWT_SECRET` and `JWT_REFRESH_SECRET` values and replace development database credentials outside local evaluation. OAuth requires `FORTY_TWO_CLIENT_ID`, `FORTY_TWO_CLIENT_SECRET`, and `FORTY_TWO_REDIRECT_URI`. Frontend build/runtime URLs use `FRONTEND_URL`, `BACKEND_URL`, and `VITE_API_URL`, and optional published ports can be overridden via `HTTPS_PORT` (default `8443`) and `HTTP_PORT` (default `8080`). The AI settings are `AI_PROVIDER_URL`, `AI_MODEL`, `AI_API_KEY` (optional), and `OLLAMA_KEEP_ALIVE`.
At minimum, set unique `JWT_SECRET` and `JWT_REFRESH_SECRET` values and replace development database credentials outside local evaluation. OAuth requires `FORTY_TWO_CLIENT_ID`, `FORTY_TWO_CLIENT_SECRET`, and `FORTY_TWO_REDIRECT_URI`. Frontend build/runtime URLs use `FRONTEND_URL`, `BACKEND_URL`, and `VITE_API_URL`, and optional published ports can be overridden via `HTTPS_PORT` (default `8443`) and `HTTP_PORT` (default `8080`). The AI settings are `AI_PROVIDER_URL`, `AI_MODEL`, `AI_API_KEY` (optional), and `OLLAMA_KEEP_ALIVE`.

Example AI defaults from `.env.example`:
Example AI defaults from `.env.example`:

```text
AI_PROVIDER_URL=http://ollama:11434/v1
AI_MODEL=qwen3:4b
AI_API_KEY=
OLLAMA_KEEP_ALIVE=5m
```

Development database defaults are defined in `.env.example` and the Compose files. For monitoring, you can also copy `monitoring/.env.example` to `monitoring/.env` to customize `GRAFANA_ADMIN_USER` and `GRAFANA_ADMIN_PASSWORD` (both default to `admin`). Never commit real secrets or OAuth credentials.
Development database defaults are defined in `.env.example` and the Compose files. For monitoring, you can also copy `monitoring/.env.example` to `monitoring/.env` to customize `GRAFANA_ADMIN_USER` and `GRAFANA_ADMIN_PASSWORD` (both default to `admin`). Never commit real secrets or OAuth credentials.

### Run the production-style stack

```sh
make up
```

The default `docker-compose-prod.yml` stack starts PostgreSQL (`db`), NestJS (`backend`), Nginx (`nginx`), Ollama (`ollama`), automated daily PostgreSQL backups (`backup`), and the monitoring stack (`monitoring/docker-compose.yml`: Prometheus, Grafana, and cAdvisor). Specifically, `make up` executes `app wait-network monitor wait-backend seed`:
1. generates self-signed TLS certificates in `proxy/certs/` if missing and ensures the external `ft_transcendence_ollama_models` volume exists;
2. builds and starts the application containers (`docker-compose-prod.yml`, plus `docker-compose-gpu.yml` when an NVIDIA runtime is detected);
3. waits for the shared Docker network `ft_transcendence_shared` and starts the monitoring stack;
4. waits for `backend` to report `healthy` (after running `npm run db:push` and `npm run start:prod`);
5. runs the Prisma seed script (`prisma/seed.ts`).
The default `docker-compose-prod.yml` stack starts PostgreSQL (`db`), NestJS (`backend`), Nginx (`nginx`), Ollama (`ollama`), automated daily PostgreSQL backups (`backup`), and the monitoring stack (`monitoring/docker-compose.yml`: Prometheus, Grafana, and cAdvisor). Specifically, `make up` executes `app wait-network monitor wait-backend seed`:
1. generates self-signed TLS certificates in `proxy/certs/` if missing and ensures the external `ft_transcendence_ollama_models` volume exists;
2. builds and starts the application containers (`docker-compose-prod.yml`, plus `docker-compose-gpu.yml` when an NVIDIA runtime is detected);
3. waits for the shared Docker network `ft_transcendence_shared` and starts the monitoring stack;
4. waits for `backend` to report `healthy` (after running `npm run db:push` and `npm run start:prod`);
5. runs the Prisma seed script (`prisma/seed.ts`).

**Warning:** `make up` (and `make seed`) seeds the database. The seed script clears and recreates demo users, posts, messages, restaurants, dishes, reviews, and related records. Do not run it against data that must be preserved.
**Warning:** `make up` (and `make seed`) seeds the database. The seed script clears and recreates demo users, posts, messages, restaurants, dishes, reviews, and related records. Do not run it against data that must be preserved.

Default URLs:
- Application over HTTPS: `https://localhost:8443`
- Application over HTTP (redirects `301` to HTTPS on `8443`): `http://localhost:8080`
- Grafana: `http://localhost:9000`
- Prometheus: `http://localhost:9090`
- cAdvisor: `http://localhost:8081`
- Application over HTTPS: `https://localhost:8443`
- Application over HTTP (redirects `301` to HTTPS on `8443`): `http://localhost:8080`
- Grafana: `http://localhost:9000`
- Prometheus: `http://localhost:9090`
- cAdvisor: `http://localhost:8081`

The Makefile automatically enables `docker-compose-gpu.yml` when `nvidia-smi` and the Docker `nvidia` runtime are detected. Otherwise Ollama runs on CPU.
The Makefile automatically enables `docker-compose-gpu.yml` when `nvidia-smi` and the Docker `nvidia` runtime are detected. Otherwise Ollama runs on CPU.

### Run the development stack

```sh
make up COMPOSE_FILE=docker-compose-dev.yml
```

The development stack sets `target: build` in both `backend/Dockerfile` and `frontend/Dockerfile` so containers stop at the `build` stage, mount local source directories as volumes, and run with live reload behind the development Nginx:
- Application (Vite dev server, backend and WebSockets): `https://localhost:8443`
- HTTP entry point: `http://localhost:8080` (redirects to HTTPS)
- Backend (NestJS watch mode) and PostgreSQL: private inside Docker
- Monitoring stack: still started by `make up` and connected to `backend` over `ft_transcendence_shared`.

Pass the same `COMPOSE_FILE=docker-compose-dev.yml` value to Make commands (`ps`, `logs`, `down`, `restart`, `push`, `seed`, `backup`, `restore`, `clean`) when managing the development stack.

### Common commands

```sh
make help
make build
make up
make app
make help
make build
make up
make app
make ps
make logs
make down
make restart
make restart
make push
make seed
make users
make backup
make restore BACKUP_FILE=backups/file.sql.gz
make monitor
make monitor-down
make monitor-logs
make monitor-logs
make clean
```

`make seed` and `make clean` are destructive. `make restore` replaces the database contents. `make clean` stops both application and monitoring stacks and removes their volumes and orphan containers while preserving the external Ollama model volume (`ft_transcendence_ollama_models`) and existing `proxy/certs/` TLS certificates.

### Multi-stage deployment architecture (Backend, Frontend, and Nginx)

Both `backend/Dockerfile` and `frontend/Dockerfile` use Docker multi-stage builds so development/build tools are separated from production runtime images:

- **Frontend + Nginx (`frontend/Dockerfile` + `frontend/nginx.conf`):**
  - *Stage 1 (`node:22-alpine AS build`):* installs dependencies (`npm ci`) and builds the static React/Vite/PWA bundle into `/app/dist`.
  - *Stage 2 (`nginx:alpine`):* discards Node.js and source files, copies `/app/dist` into `/usr/share/nginx/html`, and loads `nginx.conf`. In `docker-compose-prod.yml`, Nginx is the **only service publishing public ports** (`8080:80` and `8443:443`), terminating TLS, serving the SPA and `/uploads/` (mounted read-only from the shared `uploads_data` volume), and proxying `/api/` and `/ws/` to `backend:3000` over `proxy-net`.
- **Backend (`backend/Dockerfile`):**
  - *Stage 1 (`node:22-alpine AS build`):* installs `openssl`, dependencies (`npm ci`), generates Prisma Client types (`npx prisma generate`), and compiles NestJS TypeScript into `/app/dist` (`npm run build`).
  - *Stage 2 (`node:22-alpine`):* starts from a clean image without `src/` or `tsconfig*.json`, installs `openssl`, dependencies, and Prisma Client, and copies only `/app/dist` from Stage 1. In `docker-compose-prod.yml`, port `3000` is only `expose`d internally (not published to the host), and the startup command runs `npm run db:push && npm run start:prod`.
- **Network isolation (`docker-compose-prod.yml`):**
  - `proxy-net`: connects `nginx` and `backend`.
  - `backend-net` (`internal: true`): connects `backend`, `db`, and `backup` with no external access.
  - `ai-net`: connects `backend` and `ollama`.
  - `shared` (`ft_transcendence_shared`): connects `backend` to the monitoring stack (`prometheus`, `grafana`, `cadvisor`).
`make seed` and `make clean` are destructive. `make restore` replaces the database contents. `make clean` stops both application and monitoring stacks and removes their volumes and orphan containers while preserving the external Ollama model volume (`ft_transcendence_ollama_models`) and existing `proxy/certs/` TLS certificates.

### Multi-stage deployment architecture (Backend, Frontend, and Nginx)

Both `backend/Dockerfile` and `frontend/Dockerfile` use Docker multi-stage builds so development/build tools are separated from production runtime images:

- **Frontend + Nginx (`frontend/Dockerfile` + `frontend/nginx.conf`):**
  - *Stage 1 (`node:22-alpine AS build`):* installs dependencies (`npm ci`) and builds the static React/Vite/PWA bundle into `/app/dist`.
  - *Stage 2 (`nginx:alpine`):* discards Node.js and source files, copies `/app/dist` into `/usr/share/nginx/html`, and loads `nginx.conf`. In `docker-compose-prod.yml`, Nginx is the **only service publishing public ports** (`8080:80` and `8443:443`), terminating TLS, serving the SPA and `/uploads/` (mounted read-only from the shared `uploads_data` volume), and proxying `/api/` and `/ws/` to `backend:3000` over `proxy-net`.
- **Backend (`backend/Dockerfile`):**
  - *Stage 1 (`node:22-alpine AS build`):* installs `openssl`, dependencies (`npm ci`), generates Prisma Client types (`npx prisma generate`), and compiles NestJS TypeScript into `/app/dist` (`npm run build`).
  - *Stage 2 (`node:22-alpine`):* starts from a clean image without `src/` or `tsconfig*.json`, installs `openssl`, dependencies, and Prisma Client, and copies only `/app/dist` from Stage 1. In `docker-compose-prod.yml`, port `3000` is only `expose`d internally (not published to the host), and the startup command runs `npm run db:push && npm run start:prod`.
- **Network isolation (`docker-compose-prod.yml`):**
  - `proxy-net`: connects `nginx` and `backend`.
  - `backend-net` (`internal: true`): connects `backend`, `db`, and `backup` with no external access.
  - `ai-net`: connects `backend` and `ollama`.
  - `shared` (`ft_transcendence_shared`): connects `backend` to the monitoring stack (`prometheus`, `grafana`, `cadvisor`).

### PWA and local certificates

Nginx serves the application over HTTPS using `proxy/certs/selfsigned.crt` and `proxy/certs/selfsigned.key` (mounted read-only). Browsers will **not** initially trust the self-signed certificate. In Chrome, the certificate can be imported through `chrome://certificate-manager` under local/trusted certificates, after which Chrome should be restarted. If you manually delete `proxy/certs/`, the next `make certs` or `make up` regenerates a fresh certificate that must be trusted again.

---

## Monitoring & Observability (Grafana, Prometheus & cAdvisor)

The monitoring stack is defined in `monitoring/docker-compose.yml` and communicates with the backend over the external Docker network `ft_transcendence_shared`.

### Starting and managing monitoring

- Automatically started as part of `make up`.
- To start, inspect logs, or stop monitoring independently (assuming `ft_transcendence_shared` already exists from `make up` / `make app`):

```sh
make monitor       # Build and start cAdvisor, Prometheus, and Grafana
make monitor-logs  # Follow monitoring container logs
make monitor-down  # Stop and remove monitoring containers
```

### How to access Grafana

1. Open **`http://localhost:9000`** in your browser (mapped `9000:3000` in `monitoring/docker-compose.yml`).
2. Sign in with the configured credentials:
   - **Username:** `admin` (or `GRAFANA_ADMIN_USER` in `monitoring/.env`)
   - **Password:** `admin` (or `GRAFANA_ADMIN_PASSWORD` in `monitoring/.env`)
3. **Pre-configured Data Source:** Grafana automatically provisions the **Prometheus** data source pointing to `http://prometheus:9090` as the default (`monitoring/grafana/provisioning/datasources/grafana-config.yml`). No manual setup is required.
4. **Pre-provisioned Dashboards:** Go to **Dashboards** in the left sidebar and open the **`test`** folder (`monitoring/grafana/provisioning/dashboards/provisioning-dashboards.yml`). Three dashboards are loaded automatically:
   - **`ft_transcendence Backend Observability`** (`backend_observability.json`): HTTP request counts by status (`2xx`, `4xx`, `5xx`), latency buckets/durations, and upload volume from NestJS.
   - **`NodeJS Application Dashboard`** (`node-dashboard.json`): Node.js runtime telemetry collected by `prom-client` (heap total/used, event loop, CPU, garbage collection).
   - **`cAdvisor Docker Insightsasdf`** (`cadvisor-dashboard.json`): per-container CPU usage, memory usage, and container restart counts.

*(Note: provisioned dashboards have `allowUiUpdates: false` and `disableDeletion: true`; edit the JSON files in `monitoring/grafana/dashboards/` and rebuild/restart `grafana` to persist dashboard changes.)*

### How to access Prometheus & raw metrics

1. Open **`http://localhost:9090`** in your browser.
2. **Verify scrape targets:** Navigate to **Status → Targets** (`http://localhost:9090/targets`). Both jobs configured in `monitoring/docker-compose.yml` (`scrape_interval: 5s` for both targets) should appear as **`UP`**:
   - `backend` → `http://backend:3000/metrics`
   - `cadvisor` → `http://cadvisor:8080/metrics`
3. **Explore metrics (PromQL):** Open the **Graph** tab (`http://localhost:9090/graph`) and query metrics collected by `MetricsService` and `MetricsInterceptor` (`backend/src/metrics/`):
   - `http_requests_total` — counter of HTTP requests labeled by `method`, `route`, and `status_code` (excluding `/metrics` and `/api/health`).
   - `http_request_duration_seconds_bucket` / `_sum` / `_count` — histogram of HTTP latency with buckets from `0.005`s to `5`s.
   - `http_upload_bytes_total` — counter of uploaded file sizes in bytes labeled by `route`.
   - `process_*` and `nodejs_*` — default Node.js process metrics from `prom-client`.
   - Example PromQL queries:
     - Request rate per route (5m window): `sum(rate(http_requests_total[5m])) by (route, status_code)`
     - 95th percentile HTTP latency: `histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le, route))`
4. **Inspecting `/metrics` directly:**
   - In **production (`docker-compose-prod.yml`)**, port `3000` is not published to the host and Nginx only proxies `/api/` and `/ws/`, keeping `/metrics` internal to Docker. You can inspect the raw Prometheus text output from inside the backend container:
     ```sh
     docker compose -f docker-compose-prod.yml exec backend wget -qO- http://localhost:3000/metrics
     ```
   - In **development (`docker-compose-dev.yml`)**, `/metrics` is available through the private backend service and can be inspected with `docker compose -f docker-compose-dev.yml exec backend wget -qO- http://localhost:3000/metrics`.

### How to access cAdvisor

- Open **`http://localhost:8081`** in your browser (mapped `8081:8080` in `monitoring/docker-compose.yml`).
- cAdvisor exposes real-time Linux cgroup telemetry (CPU, memory, disk I/O, and network traffic) for all running Docker containers.
- The `Makefile` automatically inspects the active Docker context (`DOCKER_SOCK`) so cAdvisor works seamlessly on both standard Docker and rootless Docker environments (such as 42 workstations).

---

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
- [cAdvisor documentation](https://github.com/google/cadvisor)
- [cAdvisor documentation](https://github.com/google/cadvisor)
- [Docker Compose documentation](https://docs.docker.com/compose/)

### AI usage

AI assistants were used during development to:
- scaffold Nest modules, DTOs, and Prisma relations;
- draft and refactor React UI layouts and Tailwind styles;
- debug Docker Compose, authentication, WebSocket, and PWA issues;
- help document the recommendation engine, benchmark findings, and infrastructure;
- help document the recommendation engine, benchmark findings, and infrastructure;
- restructure this README against the project and subject requirements.

The project also implements a menu assistant: `backend/src/ai-chat/` sends catalog questions to Ollama or an OpenAI-compatible provider and exposes menu lookup tools. All AI-generated code, documentation, and configuration produced during development was reviewed and adapted by team members. The AI assistant is not used to silently replace or validate team implementation work.

## Team Information

| Login | Role(s) | Responsibilities |
|---|---|---|
| `aboussem` | Frontend Developer | Messaging UI, restaurant and dish UI, frontend integration and profile/dashboard work. |
| `patquesa` | Project Manager / Scrum Master / Security Developer | Organizes meetings and planning sessions, tracks progress and blockers, and coordinates communication. Owns authentication, JWT/OAuth hardening, 2FA, validation, security headers, and security-related features. |
| `adruz-to` | Product Owner / Database Developer | Defines the product vision and feature priorities, maintains the backlog, validates completed work, and communicates project decisions. Owns the Prisma schema, migrations, seed data, gastronomic data, and recommendation support. |
| `ancanale` | Frontend UI Developer / AI Developer | Frontend surfaces, restaurant/profile UI, AI menu chat and AI tool integration. |
| `anagarri` | Technical Lead / Containers Developer | Defines the technical architecture and technology choices, ensures code quality and best practices, and reviews critical changes. Owns Docker/Compose infrastructure, container networking, monitoring integration, and evaluation readiness. |

Roles overlap across the team, and each member is expected to understand the work of the modules listed in their name.

## Project Management

- Git and GitHub branches and pull requests are used for feature integration.
- GitHub Issues and pull requests organize work and expose blockers and review items.
- Discord and intra communication are used for team coordination and informal meetings.
- Work is divided by subsystem, but database, API, frontend, container, and security changes are reviewed through shared integration branches.
- `adruz-to` acts as Product Owner for product vision, feature priorities, backlog, and completed-work validation.
- `patquesa` acts as Project Manager / Scrum Master for meetings, progress tracking, communication, risks, and blockers.
- `anagarri` acts as Technical Lead for architecture, technology choices, code quality, and critical reviews.

## Technical Stack

| Area | Choice | Justification |
|---|---|---|
| Frontend | React 19 + Vite 7 + Tailwind CSS 4 | Component-based UI, fast development, responsive styling, and PWA support. |
| Backend | NestJS 12 + TypeScript | Clear modules, dependency injection, validation, guards, REST endpoints, and WebSocket integration. |
| Database | PostgreSQL 15 + Prisma 5 | Relational integrity for social, preference, restaurant, review, and message data, plus a typed Prisma client. |
| Database | PostgreSQL 15 + Prisma 5 | Relational integrity for social, preference, restaurant, review, and message data, plus a typed Prisma client. |
| Real-time | Native WebSockets through `@nestjs/websockets` and `ws` | Live chat, presence, and notifications with a stateful gateway. |
| Authentication | JWT cookies, Passport 42, bcrypt, otplib | Password login, OAuth 2.0, refresh support, role guards, and TOTP 2FA. |
| AI | Ollama or an OpenAI-compatible API | Local inference is the default; provider configuration keeps credentials on the backend. |
| Edge | Nginx + local TLS | One public entry point, static SPA serving, API/WebSocket proxying, uploads, and HTTP/HTTPS. |
| Deployment | Docker Compose (multi-stage) + Make | Reproducible development (`target: build`) and production-style environments with named volumes and private networks. |
| Monitoring | Prometheus + Grafana + cAdvisor | API metrics (`/metrics`), container telemetry, and pre-provisioned operational dashboards. |
| Deployment | Docker Compose (multi-stage) + Make | Reproducible development (`target: build`) and production-style environments with named volumes and private networks. |
| Monitoring | Prometheus + Grafana + cAdvisor | API metrics (`/metrics`), container telemetry, and pre-provisioned operational dashboards. |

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

| Feature | Functionality |
|---|---|
| Authentication | Register/login, bcrypt passwords, JWT cookies, refresh, validation, and logout. |
| 42 OAuth | Passport 42 login and OAuth callback handling. |
| TOTP 2FA | Generate a QR setup, enable TOTP, and validate login challenges. |
| Security hardening | Helmet, throttling, validation pipes, JWT algorithm checks, admin/moderator guards, and block rules. |
| Profiles and avatars | Profile editing, default/removed avatars, privacy, and profile surfaces. |
| Friends and presence | Friend requests, acceptance/rejection, removal, blocking, online status, and presence updates. |
| Real-time chat | Live WebSocket conversations, persistent history, archive controls, and blocked-user handling. |
| Notifications | Persistent notifications and WebSocket delivery for social events. |
| Restaurants and dishes | Seeded catalog, restaurant details, favorite restaurants, dish cards, and review entry points. |
| Advanced search | Cuisine/price/rating/text filters, cursor pagination, sorting, escaped parameters, and user search. |
| Social posts | Create/edit/delete posts, attach images, view feeds, and like posts. |
| Recommendations | Cosine preference vectors, excluded reviewed dishes, similar-friend matching, and Bayesian cold start. |
| AI menu assistant | Ollama/OpenAI-compatible chat and menu-tool calls for the restaurant catalog. |
| GDPR export/delete | Account data export and account deletion flows. |
| File uploads | Validated avatar and post uploads, file storage, and upload proxying. |
| PWA | Installable manifest, service worker, offline app shell, and update behavior. |
| Monitoring | Prometheus metrics, cAdvisor container metrics, and Grafana dashboards. |
| Docker and HTTPS | Development and production multi-stage Compose stacks, Nginx/TLS, private networks, Ollama, GPU support, and backups. |
| Feature | Functionality |
|---|---|
| Authentication | Register/login, bcrypt passwords, JWT cookies, refresh, validation, and logout. |
| 42 OAuth | Passport 42 login and OAuth callback handling. |
| TOTP 2FA | Generate a QR setup, enable TOTP, and validate login challenges. |
| Security hardening | Helmet, throttling, validation pipes, JWT algorithm checks, admin/moderator guards, and block rules. |
| Profiles and avatars | Profile editing, default/removed avatars, privacy, and profile surfaces. |
| Friends and presence | Friend requests, acceptance/rejection, removal, blocking, online status, and presence updates. |
| Real-time chat | Live WebSocket conversations, persistent history, archive controls, and blocked-user handling. |
| Notifications | Persistent notifications and WebSocket delivery for social events. |
| Restaurants and dishes | Seeded catalog, restaurant details, favorite restaurants, dish cards, and review entry points. |
| Advanced search | Cuisine/price/rating/text filters, cursor pagination, sorting, escaped parameters, and user search. |
| Social posts | Create/edit/delete posts, attach images, view feeds, and like posts. |
| Recommendations | Cosine preference vectors, excluded reviewed dishes, similar-friend matching, and Bayesian cold start. |
| AI menu assistant | Ollama/OpenAI-compatible chat and menu-tool calls for the restaurant catalog. |
| GDPR export/delete | Account data export and account deletion flows. |
| File uploads | Validated avatar and post uploads, file storage, and upload proxying. |
| PWA | Installable manifest, service worker, offline app shell, and update behavior. |
| Monitoring | Prometheus metrics, cAdvisor container metrics, and Grafana dashboards. |
| Docker and HTTPS | Development and production multi-stage Compose stacks, Nginx/TLS, private networks, Ollama, GPU support, and backups. |

## Modules

The implementation covers 14 mandatory points and additional bonus points.

| Module | Type | Pts | Implementation |
|---|---|---:|---|
| Frontend + backend framework | Major | 2 | React/Vite SPA backed by a modular NestJS API. |
| Real-time WebSockets | Major | 2 | Chat, presence, and notification gateways using the Nest/`ws` stack. |
| User interaction | Major | 2 | Profiles, friends, blocks, chat, privacy, and social feeds. |
| Standard user management | Major | 2 | Profile editing, avatars, friend management, status, roles, and account privacy. |
| Recommendation system | Major | 2 | Cosine similarity, preference vectors, Bayesian averages, cold start, caching, and friend similarity. |
| Prometheus + Grafana | Major | 2 | Nest metrics endpoint, cAdvisor, Prometheus scraping, Grafana dashboards, and backup visibility. |
| ORM | Minor | 1 | Prisma schema, migrations, typed client, seed script, relations, and indexes. |
| Notification system | Minor | 1 | Persisted notifications plus WebSocket delivery and read-state endpoints. |
| Custom design system | Minor | 1 | Shared React UI components and component documentation. |
| Advanced search | Minor | 1 | Cursor pagination, filters, keyset ordering, raw SQL, escaped search, and user search. |
| File upload | Minor | 1 | Multer configuration, avatar/post uploads, validation, and Nginx-served storage. |
| 42 OAuth 2.0 | Minor | 1 | Passport 42 strategy and callback integration. |
| TOTP 2FA | Minor | 1 | Secret generation, QR code setup, login challenge, and enable/disable endpoints. |
| GDPR compliance | Minor | 1 | PDF/JSON account export and account deletion. |
| PWA | Minor | 1 | Installable manifest, service worker, offline shell, and cached API strategies. |
| Module | Type | Pts | Implementation |
|---|---|---:|---|
| Frontend + backend framework | Major | 2 | React/Vite SPA backed by a modular NestJS API. |
| Real-time WebSockets | Major | 2 | Chat, presence, and notification gateways using the Nest/`ws` stack. |
| User interaction | Major | 2 | Profiles, friends, blocks, chat, privacy, and social feeds. |
| Standard user management | Major | 2 | Profile editing, avatars, friend management, status, roles, and account privacy. |
| Recommendation system | Major | 2 | Cosine similarity, preference vectors, Bayesian averages, cold start, caching, and friend similarity. |
| Prometheus + Grafana | Major | 2 | Nest metrics endpoint, cAdvisor, Prometheus scraping, Grafana dashboards, and backup visibility. |
| ORM | Minor | 1 | Prisma schema, migrations, typed client, seed script, relations, and indexes. |
| Notification system | Minor | 1 | Persisted notifications plus WebSocket delivery and read-state endpoints. |
| Custom design system | Minor | 1 | Shared React UI components and component documentation. |
| Advanced search | Minor | 1 | Cursor pagination, filters, keyset ordering, raw SQL, escaped search, and user search. |
| File upload | Minor | 1 | Multer configuration, avatar/post uploads, validation, and Nginx-served storage. |
| 42 OAuth 2.0 | Minor | 1 | Passport 42 strategy and callback integration. |
| TOTP 2FA | Minor | 1 | Secret generation, QR code setup, login challenge, and enable/disable endpoints. |
| GDPR compliance | Minor | 1 | PDF/JSON account export and account deletion. |
| PWA | Minor | 1 | Installable manifest, service worker, offline shell, and cached API strategies. |

**Point calculation:** 6 major modules × 2 = 12 points, plus 9 minor modules × 1 = 9 points, for a **21-point claimed implementation**. The project is nevertheless grouped around the subject’s mandatory 14-point baseline and extra modules. The exact score defended during evaluation must match the modules demonstrated in the running project.

## Individual Contributions

- **aboussem:** implemented frontend messaging and the restaurant/dish-facing UI. Also contributed to application integration and frontend state/presentation. Backend work was limited compared with the frontend and data/security owners.
- **patquesa:** owned authentication and security work: JWT and OAuth handling, TOTP, security headers, rate limiting, validation, roles, GDPR and PWA integration.
- **adruz-to:** owned the Prisma/PostgreSQL data layer, seed content and demo catalog, recommendation support, search/backend data structures, and project coordination.
- **ancanale:** owned frontend UI surfaces and the AI menu chat, including provider integration and tool calls used to query the menu.
- **anagarri:** served as technical lead for Docker, Compose, Nginx, container networks, monitoring, backups, and deployment configuration.

Main implementation challenges included connecting cookie-based authentication to WebSocket/Nginx routes, keeping the Prisma schema and seed data consistent, merging separate frontend/backend contributions, configuring PWA behavior around local certificates, and keeping Ollama or OpenAI-compatible providers usable behind Docker networking.
