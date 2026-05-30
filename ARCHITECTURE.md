# myFlow architecture

Monorepo: **React + Vite** (`frontend/`) and **Go API** (`backend/`).

## Backend — MVC + Repository + PostgreSQL

```
backend/
  config/config.yaml      # defaults (overridden by env)
  .env.example
  db/migrations/          # SQL schema
  db/queries/             # sqlc queries
  cmd/server/             # entrypoint
  internal/
    config/               # YAML + MYFLOW_* env loader
    model/                # domain models (JSON tags)
    repository/postgres/  # pgx pool + sqlc generated code
    service/              # business logic
    controller/           # HTTP handlers
    middleware/           # auth, metrics
    router/               # chi routes
    bootstrap/            # seed demo data
```

| Layer | Role |
|-------|------|
| **controller** | Parse HTTP, call services, write JSON |
| **service** | Rules, transactions, audit logs |
| **repository** | PostgreSQL via **pgx** + **sqlc** (typed SQL) |
| **model** | Structs shared across layers |

Stack: **net/http + chi** (Fiber and gob storage removed).

### Config

- File: `backend/config/config.yaml`
- Overrides: `backend/.env` or `MYFLOW_*` variables (see `.env.example`)
- Key vars: `MYFLOW_DATABASE_URL`, `MYFLOW_SERVER_PORT`, `MYFLOW_DEFAULT_ADMIN_*`

### Database

```bash
make db-up       # Docker Postgres
make db-migrate  # apply schema
make sqlc        # regenerate Go from SQL
make dev-backend
```

## Frontend — Feature-Sliced Design

```
frontend/src/
  app/ pages/ widgets/ features/ entities/ shared/
```

Config:

- `frontend/config.yaml` — documented defaults
- `frontend/.env.local` — Vite env (`VITE_API_URL`, `VITE_DEV_PORT`, …)

```bash
make dev-frontend   # http://localhost:5173 → proxies /api to backend
```

## Docker (separate frontend + backend images)

| Service | Dockerfile | Port |
|---------|------------|------|
| `postgres` | official image | 5433 (host) → 5432 (container) |
| `backend` | `backend/Dockerfile` | 8080 |
| `frontend` | `frontend/Dockerfile` (nginx) | 3000 → 80 |

```bash
make docker-up      # build & run all
make docker-down
make docker-logs
```

Nginx in the frontend container serves the SPA and proxies `/api` to `backend:8080`.

## Run full stack (local dev)

```bash
make db-migrate
make dev-backend    # terminal 1
make dev-frontend   # terminal 2
```

Login: `admin@gmail.com` / `admin@123`
