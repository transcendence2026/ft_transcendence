# TasteSync

TasteSync is a restaurant discovery and food-focused social application. Users
can explore restaurants and dishes, rate and review dishes, get
recommendations, manage friends and blocked users, share posts, and chat in
real time.

## Architecture

| Component | Technology | Purpose |
| --- | --- | --- |
| Frontend | React, TypeScript, Vite | Single-page web application |
| Backend | NestJS, TypeScript | REST API, authentication, and WebSocket gateway |
| Database | PostgreSQL 15, Prisma | Relational data and schema management |
| Reverse proxy | Nginx | Serves the production build and proxies API, WebSocket, and upload traffic |
| Monitoring | Prometheus, Grafana, cAdvisor | Backend and container metrics |

The repository includes two application Compose configurations:

- `docker-compose-dev.yml` runs PostgreSQL, a watched NestJS backend, and the
  Vite development server. Source directories are bind-mounted.
- `docker-compose-prod.yml` runs PostgreSQL, the backend, and Nginx serving a
  built frontend. PostgreSQL is private to the Compose networks; Nginx is the
  public entry point.

The file named `docker-compose-prod.yml` is a **local production-style setup**,
not a ready-to-deploy production configuration. It uses a self-signed
certificate and development fallbacks, and synchronizes the schema with
`prisma db push`.

## Prerequisites

- Docker Engine or Docker Desktop with Docker Compose v2
- GNU Make
- OpenSSL (used by `make certs` to create a local certificate)

Node.js and npm are only needed if you want to run the frontend or backend
directly on the host.

## Run the development stack

From the repository root:

```sh
docker compose -f docker-compose-dev.yml up --build
```

Open:

- Frontend: <http://localhost:8080>
- Backend API: <http://localhost:3000>
- Health check: <http://localhost:3000/api/health>
- PostgreSQL: `localhost:5432`

The development Compose file supplies local database credentials and starts the
backend with schema synchronization and NestJS watch mode. The frontend runs
Vite in development mode. You do not need to create an environment file for
the default setup.

To stop the development services:

```sh
docker compose -f docker-compose-dev.yml down
```

Named volumes preserve database data and installed container dependencies when
containers are stopped. Add `-v` to `down` only if you intend to delete those
volumes.

### Seed development data

The seed script creates sample restaurants, dishes, users, reviews, and posts:

```sh
docker compose -f docker-compose-dev.yml exec backend npx tsx --no-cache prisma/seed.ts
```

**Warning:** seeding first deletes records from several application tables,
including users, posts, reviews, restaurants, and dishes. Use it only with a
disposable development database.

## Run the Nginx/TLS stack

The production-style Compose file uses a local self-signed certificate. To
start the app without the Makefile's automatic seed step:

```sh
cp .env.example .env
# Edit .env: replace placeholder secrets and configure OAuth if needed.
make certs
docker compose -f docker-compose-prod.yml up --build -d
```

Open <https://localhost:8443> and accept the browser warning for the
self-signed certificate. The current Nginx configuration also serves HTTP at
<http://localhost:8080>; it does not redirect HTTP to HTTPS.

In this stack, Nginx serves the compiled frontend and proxies `/api/` and
`/ws/` requests to the backend. Uploaded files are served from `/uploads/`.
The backend is not published directly to the host, and PostgreSQL is only
reachable on the internal backend network.

Stop the stack while preserving named volumes:

```sh
docker compose -f docker-compose-prod.yml down
```

### Environment configuration

The root `.env.example` documents variables used by the Nginx/TLS stack. Copy
it to `.env` and replace its placeholder values before use. Important
variables include:

| Variable | Purpose |
| --- | --- |
| `JWT_SECRET` | Secret used to sign authentication tokens |
| `DATABASE_URL` | Prisma connection string for PostgreSQL |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Database container credentials and database name |
| `FRONTEND_URL`, `BACKEND_URL` | Public application and API URLs used by the backend |
| `VITE_API_URL` | API base URL compiled into the frontend |
| `FORTY_TWO_CLIENT_ID`, `FORTY_TWO_CLIENT_SECRET`, `FORTY_TWO_REDIRECT_URI` | Optional 42 OAuth configuration |
| `HTTP_PORT`, `HTTPS_PORT` | Optional host port overrides for Nginx |

The Compose files provide local defaults, but the sample secrets and OAuth
values are not suitable for a real deployment. The 42 OAuth callback URL must
match the URL registered with 42. For the development stack, keep
`VITE_API_URL` set to `http://localhost:3000` if you override it.

## Makefile commands

The Makefile defaults to `docker-compose-prod.yml`:

```sh
make help
make build
make logs
make ps
make down
```

`make up` is a convenience workflow that starts the default application stack,
waits for its network, starts monitoring, runs the seed script, and pushes the
Prisma schema. **Because it runs the destructive seed script, do not use it
with data you need to keep. This workflow expects the production-style Compose
network; for ordinary development, use the direct development Compose command
above instead of changing `COMPOSE_FILE`.

Other useful targets:

- `make certs` creates `proxy/certs/selfsigned.crt` and
  `proxy/certs/selfsigned.key` if they do not exist.
- `make push` runs `prisma db push` in the backend container.
- `make seed` runs the destructive seed script.
- `make monitor` and `make monitor-down` start and stop monitoring.
- `make monitor-logs` follows monitoring logs.
- `make clean` removes application and monitoring containers and volumes, and
  deletes the generated local certificates. This permanently deletes stored
  database and monitoring data.

The Compose startup commands synchronize the Prisma schema with `db:push`.
Migration files are stored in `backend/prisma/migrations`; the Compose startup
does not run `prisma migrate deploy`.

## Monitoring

The monitoring stack is defined in `monitoring/docker-compose.yml` and uses
the `ft_transcendence_shared` network created by `docker-compose-prod.yml`.
Start that application stack first, then run `make monitor` if it is not
already running. The development Compose file does not create this network.

- Grafana: <http://localhost:9000> (default login: `admin` / `admin`)
- Prometheus: <http://localhost:9090>
- cAdvisor: <http://localhost:8081>

Set `GRAFANA_ADMIN_USER` and `GRAFANA_ADMIN_PASSWORD` to override the default
Grafana credentials. cAdvisor is configured with privileged access and mounts
the Docker socket and host system directories, so use this monitoring setup
only in an environment you control.

The backend health endpoint is `/api/health`; Prometheus scrapes backend
metrics from `/metrics`.

## Development and validation

Backend commands (run from `backend/`):

```sh
npm ci
npm run prisma:generate
npm test
npm run build
```

Frontend commands (run from `frontend/`):

```sh
npm ci
npm run dev
npm run build
```

The frontend component playground is available at `/components` while the
frontend is running.

Additional backend scripts:

- `npm run test:websocket:stress` opens 50 WebSocket clients by default and
  checks room broadcasts and reconnection. It may start the development
  database/backend and create a test account if the API is unavailable.
- `npm run benchmark:reviews` measures recommendation latency against the
  configured database and creates temporary test data.

Run these scripts only against a local development environment. See
[`frontend/COMPONENTS.md`](frontend/COMPONENTS.md) for shared component
documentation.

## Main directories

```text
backend/
  prisma/       Prisma schema, migrations, and seed script
  src/          NestJS modules, REST controllers, and WebSocket gateway
frontend/
  src/          React application, pages, components, and API clients
db/             PostgreSQL image configuration
monitoring/     Prometheus, Grafana, and cAdvisor configuration
proxy/certs/    Generated local TLS certificates
```
