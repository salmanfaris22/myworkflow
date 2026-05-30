#!/usr/bin/env bash
# Local dev: Postgres + pgAdmin (Docker) + API + Vite UI — one command (make run)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

DB_URL="${DB_URL:-postgres://myflow:myflow@localhost:5433/myflow?sslmode=disable}"
API_PORT="${API_PORT:-8080}"
FE_PORT="${FE_PORT:-5173}"
PGADMIN_PORT="${PGADMIN_PORT:-5050}"

pick_api_port() {
  local port="${1:-8080}"
  local max=8099
  while [ "$port" -le "$max" ]; do
    if ! lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
      if [ "$port" != "${1:-8080}" ]; then
        echo "⚠  port ${1:-8080} in use — using $port" >&2
      fi
      echo "$port"
      return 0
    fi
    port=$((port + 1))
  done
  echo "❌  no free API port between ${1:-8080} and $max" >&2
  exit 1
}

echo "▶  Postgres + pgAdmin + schema…"
make -s db-migrate

API_PORT="$(pick_api_port "$API_PORT")"

if [ ! -d "$ROOT/frontend/node_modules" ]; then
  echo "▶  Installing frontend dependencies…"
  (cd "$ROOT/frontend" && npm ci)
fi

cleanup() {
  echo ""
  echo "▶  Stopping myFlow (API + UI). Postgres/pgAdmin Docker containers keep running."
  echo "   Stop DB tools: docker compose stop postgres pgadmin"
  [ -n "${BACKEND_PID:-}" ] && kill "$BACKEND_PID" 2>/dev/null || true
  [ -n "${FRONTEND_PID:-}" ] && kill "$FRONTEND_PID" 2>/dev/null || true
  wait 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "▶  Starting API on http://localhost:${API_PORT}"
(
  cd "$ROOT/backend"
  export MYFLOW_DATABASE_URL="$DB_URL"
  export MYFLOW_SERVER_PORT="$API_PORT"
  exec go run ./cmd/server
) &
BACKEND_PID=$!

for _ in $(seq 1 30); do
  if curl -sf "http://127.0.0.1:${API_PORT}/api/health" >/dev/null 2>&1; then
    break
  fi
  if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
    echo "❌  Backend exited. Check logs above."
    exit 1
  fi
  sleep 0.2
done

echo "▶  Starting UI on http://localhost:${FE_PORT}"
(
  cd "$ROOT/frontend"
  export VITE_PROXY_TARGET="http://localhost:${API_PORT}"
  export VITE_DEV_PORT="$FE_PORT"
  exec npm run dev
) &
FRONTEND_PID=$!

echo ""
echo "✔  myFlow dev stack is running"
echo ""
echo "   App      → http://localhost:${FE_PORT}   (admin@gmail.com / admin@123)"
echo "   API      → http://localhost:${API_PORT}"
echo "   pgAdmin  → http://localhost:${PGADMIN_PORT}   (admin@gmail.com / admin@123)"
echo "   DB       → localhost:5433  user myflow  password myflow  database myflow"
echo ""
echo "   In pgAdmin: Servers → myFlow (pre-configured)"
echo ""
echo "   Press Ctrl+C to stop API + UI"
echo ""

wait "$BACKEND_PID" "$FRONTEND_PID"
