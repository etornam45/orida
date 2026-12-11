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

## Compose files

| File | Use |
|------|-----|
| [`docker-compose.dev.yml`](docker-compose.dev.yml) | Local development (host ports + default secrets) |
| [`docker-compose.yml`](docker-compose.yml) | Production / Coolify (required secrets, config baked into Garage image) |

### Local infrastructure

```bash
cp .env.example .env
docker compose -f docker-compose.dev.yml up -d --build
```

| Service | Host port | Notes |
|---------|-----------|--------|
| Postgres | `55432` | DB `orida`, user/password `orida` |
| Garage S3 API | `9090` | Bucket `orida`, path-style access |
| Admin UI | `5173` | Static nginx build; `VITE_API_URL` default `http://localhost:3000` |

Garage starts with `--single-node --default-bucket` and creates the layout, access key, and bucket from `S3_*` env vars. Config is injected via Compose `configs:` to `/etc/garage.toml` (Coolify-safe; no bind-mount).

### Production / Coolify

Point Coolify at [`docker-compose.yml`](docker-compose.yml). Services: `postgres`, `garage`, `api`, `worker`, `admin`.

Required Coolify env (generate Garage secrets with `./docker/garage/generate-secrets.sh`):

- `POSTGRES_PASSWORD`
- `DATABASE_URL` — e.g. `postgres://orida:<password>@postgres:5432/orida`
- `JWT_SECRET` (≥32 chars)
- `ALLOWED_ORIGINS` — comma-separated browser origins (admin + mobile)
- `SMS_PROVIDER` / `PAYMENT_PROVIDER` — not `dev` in production
- `GARAGE_RPC_SECRET`, `GARAGE_ADMIN_TOKEN`, `GARAGE_METRICS_TOKEN`
- `S3_ACCESS_KEY`, `S3_SECRET_KEY` (≥16 chars — Garage rejects shorter secrets), `S3_BUCKET`
- `VITE_API_URL` — public API URL baked into the admin build (**enable “Available at Buildtime”** for this one)

Set these for the in-stack Garage (not MinIO localhost defaults):

```env
S3_ENDPOINT=http://garage:3900
S3_REGION=garage
```

Garage does **not** expand `${ENV}` inside TOML. Secrets come from env (`GARAGE_RPC_SECRET`, `GARAGE_ADMIN_TOKEN`) and override the defaults in the compose `configs:` block.

`GARAGE_RPC_SECRET` must be **64 hex characters** (`openssl rand -hex 32`). Use `S3_REGION=garage` so SigV4 matches `[s3_api].s3_region`. Do **not** use `minioadmin` as the secret — it is only 10 characters and Garage will crash-loop.

If an older Coolify deploy left a directory at `/etc/garage.toml`, remove that mount/volume, then redeploy.

## Run the apps

```bash
bun install
bun run dev:api      # API
bun run dev:worker  # background worker
bun run dev:mobile  # Expo
bun run dev:admin   # admin UI (or use Compose admin on :5173)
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
./docker/garage/generate-secrets.sh
```
