# Orida

Monorepo for the Orida API, mobile app, and admin UI.

## Apps

| Path | Role |
|------|------|
| `apps/api` | HTTP API and worker |
| `apps/mobile` | Expo mobile app |
| `apps/admin` | Admin web UI |

## Prerequisites

- [Bun](https://bun.sh)
- Docker / Docker Compose

## Local infrastructure

Postgres (PostGIS), Garage (S3-compatible object storage), and the admin UI run via Compose. This stack is for **local development only**.

```bash
cp .env.example .env
docker compose up -d
```

| Service | Host port | Notes |
|---------|-----------|--------|
| Postgres | `55432` | DB `orida`, user/password `orida` |
| Garage S3 API | `9090` | Bucket `orida`, path-style access |
| Admin UI | `5173` | Static nginx build; API URL via `VITE_API_URL` (default `http://localhost:3000`) |

Garage starts with `--single-node --default-bucket`, which creates the layout, access key, and bucket from `S3_*` env vars. No separate init container.

### Garage config

[`docker/garage/garage.toml`](docker/garage/garage.toml) is committed for local use. You do **not** need to change it for day-to-day development.

- Garage does **not** expand `${ENV}` inside the TOML.
- Secrets can be overridden with `GARAGE_RPC_SECRET`, `GARAGE_ADMIN_TOKEN`, and `GARAGE_METRICS_TOKEN` (or their `*_FILE` variants).
- Do not reuse the committed `rpc_secret` / `admin_token` outside this Compose stack.

API object-storage settings (see `.env.example`):

```env
S3_ENDPOINT=http://localhost:9090
S3_REGION=us-east-1
S3_BUCKET=orida
S3_ACCESS_KEY=minioadmin
S3_SECRET_KEY=minioadminminioadmin
```

Garage requires secret keys to be at least 16 characters; that is why the local secret is longer than the access key.

### Production object storage

Point the API at your real S3-compatible store with env vars (`S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_REGION`, and optionally `S3_PUBLIC_BASE_URL`). Do not deploy this Compose Garage config as-is.

## Run the apps

```bash
bun install
bun run dev:api      # API
bun run dev:worker  # background worker
bun run dev:mobile  # Expo
bun run dev:admin   # admin UI
```

Or start the usual local set together:

```bash
bun run dev
```

## Useful scripts

```bash
bun run db:migrate
bun run typecheck
bun run lint
bun test
```
