# myFlow — project planner (Go + Fiber backend, React + Tailwind frontend)
# Usage: `make` or `make run`

BINARY := bin/myflow
PORT   ?= 8080

.DEFAULT_GOAL := run

## run: build and start the server (http://localhost:$(PORT))
.PHONY: run
run: build
	@echo "▶  myFlow on http://localhost:$(PORT)  (login: admin@gmail.com / admin@123)"
	@PORT=$(PORT) ./$(BINARY)

## dev: run directly with `go run` (no binary, fastest iteration)
.PHONY: dev
dev:
	@PORT=$(PORT) go run .

## build: compile the server into bin/myflow
.PHONY: build
build: tidy
	@mkdir -p bin
	@go build -o $(BINARY) .
	@echo "✔  built $(BINARY)"

## tidy: sync go.mod / go.sum (downloads Fiber on first run)
.PHONY: tidy
tidy:
	@go mod tidy

## fmt: format Go source
.PHONY: fmt
fmt:
	@go fmt ./...

## vet: static analysis
.PHONY: vet
vet:
	@go vet ./...

## open: open the app in the default browser (macOS / Linux)
.PHONY: open
open:
	@(command -v open >/dev/null && open http://localhost:$(PORT)) || \
	 (command -v xdg-open >/dev/null && xdg-open http://localhost:$(PORT)) || \
	 echo "open http://localhost:$(PORT)"

## reset-data: wipe stored data + logs (re-seeds demo data on next start)
.PHONY: reset-data
reset-data:
	@rm -f data.gob logs.gob
	@echo "✔  data.gob and logs.gob removed — demo data will be re-seeded"

## clean: remove build artifacts
.PHONY: clean
clean:
	@rm -rf bin
	@echo "✔  cleaned"

## help: list available targets
.PHONY: help
help:
	@grep -E '^## ' $(MAKEFILE_LIST) | sed 's/## //'
