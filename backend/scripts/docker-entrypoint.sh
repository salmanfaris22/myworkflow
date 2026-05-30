#!/bin/sh
set -e

export MYFLOW_CONFIG_PATH="${MYFLOW_CONFIG_PATH:-config/config.docker.yaml}"

echo "▶  waiting for PostgreSQL…"
until pg_isready -h postgres -U myflow -d myflow >/dev/null 2>&1; do
  sleep 1
done

echo "▶  applying schema (if needed)…"
PGPASSWORD=myflow psql "postgres://myflow:myflow@postgres:5432/myflow?sslmode=disable" \
  -f db/migrations/000001_init.up.sql 2>/dev/null || true

echo "▶  starting myFlow API…"
exec /app/myflow
