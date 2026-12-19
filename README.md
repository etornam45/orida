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

#### Domains

Attach Coolify domains to these **container** ports (`ports:` in compose — Coolify needs that, not only `expose:`):

| Public URL | Service | Port |
|------------|---------|------|
| https://orida.tolano.app | `api` | `3000` |
| Admin UI (your admin hostname) | `admin` | `8080` |
| https://s3.orida.tolano.app | `garage` | `3900` |

Do **not** publish `postgres` or `worker`.

After DNS is live:

```bash
curl -fsS https://orida.tolano.app/healthz
```

Swagger UI: https://orida.tolano.app/docs

#### Required env

Generate Garage/S3 secrets with `./docker/garage/generate-secrets.sh`.

- `POSTGRES_PASSWORD`
- `DATABASE_URL` — must use the compose hostname, e.g. `postgres://orida:<password>@postgres:5432/orida` (not `localhost:55432`)
- `JWT_SECRET` (≥32 chars; do not ship the local default)
- `ALLOWED_ORIGINS` — comma-separated browser origins (admin domain, etc.)
- `SMS_PROVIDER` / `PAYMENT_PROVIDER` — not `dev` in production (`hubtel`/`arkesel`/`mnotify` and `paystack`/`hubtel`, plus matching API keys)
- `GARAGE_RPC_SECRET`, `GARAGE_ADMIN_TOKEN`, `GARAGE_METRICS_TOKEN`
- `S3_ACCESS_KEY`, `S3_SECRET_KEY` (≥16 chars — Garage rejects shorter secrets such as `minioadmin`), `S3_BUCKET`
- `VITE_API_URL=https://orida.tolano.app` — baked into the admin image (**enable “Available at Buildtime”**)

In-stack Garage (not MinIO localhost defaults):

```env
S3_ENDPOINT=http://garage:3900
S3_REGION=garage
```

Garage does **not** expand `${ENV}` inside TOML. Env vars `GARAGE_RPC_SECRET` / `GARAGE_ADMIN_TOKEN` override the compose `configs:` defaults.

`GARAGE_RPC_SECRET` must be **64 hex characters** (`openssl rand -hex 32`). `S3_REGION` must match `[s3_api].s3_region` (`garage`).

Postgres only applies `POSTGRES_PASSWORD` on first volume init. If `password authentication failed`, either match `DATABASE_URL` to the original password or wipe `pgdata` and redeploy with matching values.

If an older Coolify deploy left a directory at `/etc/garage.toml`, remove that mount/volume, then redeploy.

## Mobile env

Copy [`apps/mobile/.env.example`](apps/mobile/.env.example) → `apps/mobile/.env`:

```env
EXPO_PUBLIC_API_URL=https://orida.tolano.app
EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN=pk.…
```

- Dev without `.env`: iOS Simulator → `http://localhost:3000`, Android emulator → `http://10.0.2.2:3000`
- Release / EAS: `EXPO_PUBLIC_API_URL` must be `https://` (set in `apps/mobile/eas.json` for `preview` and `production`)
- Mapbox: set `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` locally and in EAS. The map needs a native rebuild (`npx expo run:ios` / `run:android` or EAS). It does not run in Expo Go.
- API geocoding: set `MAPBOX_ACCESS_TOKEN` in the API env (same public token) so address search can call Mapbox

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
