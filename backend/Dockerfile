# myFlow API — multi-stage build
FROM golang:1.26-alpine AS builder

WORKDIR /src
RUN apk add --no-cache git

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/myflow ./cmd/server

# Runtime
FROM alpine:3.20

RUN apk add --no-cache ca-certificates postgresql-client tzdata wget

WORKDIR /app

COPY --from=builder /out/myflow /app/myflow
COPY config/config.docker.yaml /app/config/config.docker.yaml
COPY db/migrations /app/db/migrations
COPY scripts/docker-entrypoint.sh /app/docker-entrypoint.sh

RUN chmod +x /app/docker-entrypoint.sh

ENV MYFLOW_CONFIG_PATH=config/config.docker.yaml

EXPOSE 8080

ENTRYPOINT ["/app/docker-entrypoint.sh"]
