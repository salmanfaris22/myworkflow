# myFlow

Notion-style project planner — **React + Vite** frontend, **Go + PostgreSQL** API.

## Quick start (one command — local dev)

```bash
make run
# or just: make
```

Opens **http://localhost:5173** (API on :8080+, pgAdmin on **http://localhost:5050**).

Login app: `admin@gmail.com` / `admin@123`  
Login pgAdmin: `admin@gmail.com` / `admin@123` → server **myFlow** is pre-configured.

## Quick start (Docker — all services)

```bash
make docker-up
# UI → http://localhost:3000   API → http://localhost:8080
```

## Individual targets (optional)

```bash
make db-migrate     # Postgres on :5433 + schema
make dev-backend    # API only
make dev-frontend   # UI only
make run-prod       # production build + binary
```

Login: `admin@gmail.com` / `admin@123`

### pgAdmin (included in `make run`)

Open **http://localhost:5050** after `make run` (or `make db-up`).

| pgAdmin login | Value |
|---------------|--------|
| Email | `admin@gmail.com` |
| Password | `admin@123` |

Server **myFlow** is auto-configured under **Servers** in the sidebar.

Direct DB (psql / desktop pgAdmin): host `localhost`, port **5433**, user `myflow`, password `myflow`.

Copy env examples:

- `backend/.env.example` → `backend/.env`
- `frontend/.env.example` → `frontend/.env.local`

See [ARCHITECTURE.md](./ARCHITECTURE.md).
