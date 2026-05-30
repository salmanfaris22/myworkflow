# myFlow — React (Vite) + Go API (PostgreSQL / pgx / sqlc / chi)

BINARY   := bin/myflow
BACKEND  := backend
FRONTEND := frontend
DB_URL    ?= postgres://myflow:myflow@localhost:5433/myflow?sslmode=disable
API_PORT  ?= 8080

.DEFAULT_GOAL := run

## docker-up: build and run postgres + backend + frontend
.PHONY: docker-up
docker-up:
	docker compose up -d --build
	@echo "▶  UI http://localhost:3000  API http://localhost:8080  (login: admin@gmail.com / admin@123)"

## docker-down: stop all containers
.PHONY: docker-down
docker-down:
	docker compose down

## docker-logs: tail compose logs
.PHONY: docker-logs
docker-logs:
	docker compose logs -f

## docker-build: rebuild images without starting
.PHONY: docker-build
docker-build:
	docker compose build

## pgadmin: start pgAdmin only (http://localhost:5050)
.PHONY: pgadmin
pgadmin: db-up
	@echo ""
	@echo "✔  pgAdmin → http://localhost:5050"
	@echo "   Login: admin@gmail.com / admin@123"
	@echo "   Server “myFlow” is pre-configured (expand Servers in the sidebar)"
	@echo ""

## db-up: start PostgreSQL + pgAdmin (Docker)
.PHONY: db-up
db-up:
	docker compose up -d postgres pgadmin
	@echo "▶  waiting for postgres…"
	@until docker compose exec -T postgres pg_isready -U myflow -d myflow >/dev/null 2>&1; do sleep 1; done
	@echo "✔  postgres ready"
	@echo "✔  pgAdmin  → http://localhost:5050"

## db-check: verify Docker Postgres is reachable (dev uses port 5433)
.PHONY: db-check
db-check:
	@if ! PGPASSWORD=myflow psql "$(DB_URL)" -c "SELECT 1" >/dev/null 2>&1; then \
		echo "❌  Cannot connect to $(DB_URL)"; \
		echo "    Run: make db-migrate   (Docker Postgres on localhost:5433)"; \
		echo "    If you use local Postgres instead, create role/db and set MYFLOW_DATABASE_URL."; \
		exit 1; \
	fi

## db-migrate: apply SQL schema via golang-migrate (safe to re-run)
.PHONY: db-migrate
db-migrate: db-up
	@cd $(BACKEND) && go run -tags 'postgres' github.com/golang-migrate/migrate/v4/cmd/migrate@v4.18.2 \
	  -path db/migrations -database "$(DB_URL)" up
	@echo "✔  schema up to date ($(DB_URL))"

## migrate-down: roll back one migration
.PHONY: migrate-down
migrate-down: db-up
	@cd $(BACKEND) && go run -tags 'postgres' github.com/golang-migrate/migrate/v4/cmd/migrate@v4.18.2 \
	  -path db/migrations -database "$(DB_URL)" down 1
	@echo "✔  rolled back one migration"

## migrate-force: set migration version (e.g. VERSION=3)
.PHONY: migrate-force
migrate-force: db-up
	@test -n "$(VERSION)" || (echo "VERSION required, e.g. make migrate-force VERSION=3"; exit 1)
	@cd $(BACKEND) && go run -tags 'postgres' github.com/golang-migrate/migrate/v4/cmd/migrate@v4.18.2 \
	  -path db/migrations -database "$(DB_URL)" force $(VERSION)

## sqlc: regenerate type-safe queries
.PHONY: sqlc
sqlc:
	cd $(BACKEND) && go run github.com/sqlc-dev/sqlc/cmd/sqlc@latest generate

## run: Postgres + pgAdmin + migrate + API + UI (local dev, one command)
.PHONY: run
run:
	@chmod +x scripts/dev.sh
	@./scripts/dev.sh

## dev-backend: run API only
.PHONY: dev-backend
dev-backend: db-up db-check
	@port=$(API_PORT); \
	for p in $$(seq $(API_PORT) 8099); do \
	  if ! lsof -nP -iTCP:$$p -sTCP:LISTEN >/dev/null 2>&1; then port=$$p; break; fi; \
	done; \
	if lsof -nP -iTCP:$$port -sTCP:LISTEN >/dev/null 2>&1; then \
	  echo "❌  no free API port $(API_PORT)–8099"; exit 1; \
	fi; \
	[ "$$port" != "$(API_PORT)" ] && echo "⚠  port $(API_PORT) in use — using $$port"; \
	echo "▶  API http://localhost:$$port  →  $(DB_URL)"; \
	cd $(BACKEND) && MYFLOW_DATABASE_URL="$(DB_URL)" MYFLOW_SERVER_PORT="$$port" go run ./cmd/server

## dev-frontend: Vite dev server
.PHONY: dev-frontend
dev-frontend:
	@cd $(FRONTEND) && npm run dev

## build-backend
.PHONY: build-backend
build-backend: sqlc
	@mkdir -p bin
	@cd $(BACKEND) && go build -o ../$(BINARY) ./cmd/server
	@echo "✔  built $(BINARY)"

## build-frontend
.PHONY: build-frontend
build-frontend:
	@cd $(FRONTEND) && npm ci && npm run build

## build
.PHONY: build
build: build-backend build-frontend

## run-prod: build and run production binary + static frontend
.PHONY: run-prod
run-prod: build-backend build-frontend
	@$(MAKE) -s db-migrate
	@MYFLOW_DATABASE_URL="$(DB_URL)" MYFLOW_STATIC_DIR=$(CURDIR)/$(FRONTEND)/dist ./$(BINARY)

## tidy / fmt / vet
.PHONY: tidy fmt vet
tidy:
	@cd $(BACKEND) && go mod tidy
fmt:
	@cd $(BACKEND) && go fmt ./...
vet:
	@cd $(BACKEND) && go vet ./...

## db-clear: remove all projects/tasks (keeps admin login)
.PHONY: db-clear
db-clear: db-up
	@PGOPTIONS='-c client_min_messages=error' PGPASSWORD=myflow psql "$(DB_URL)" -v ON_ERROR_STOP=1 -q \
		-f $(BACKEND)/db/scripts/clear_data.sql
	@echo "✔  workspace cleared — empty projects/tasks (admin kept)"

## db-reset: drop volume and re-migrate (destructive)
.PHONY: db-reset
db-reset:
	docker compose down -v
	$(MAKE) db-migrate

## clean
.PHONY: clean
clean:
	@rm -rf bin $(FRONTEND)/dist
	@echo "✔  cleaned"

.PHONY: help
help:
	@grep -E '^## ' $(MAKEFILE_LIST) | sed 's/## //'
