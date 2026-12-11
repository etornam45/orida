# syntax=docker/dockerfile:1

FROM oven/bun:1 AS deps
WORKDIR /app
COPY package.json bun.lock bunfig.toml ./
# Workspace manifests the lockfile refers to.
COPY apps/api/package.json apps/api/
COPY apps/admin/package.json apps/admin/
COPY apps/mobile/package.json apps/mobile/
COPY packages/shared/package.json packages/shared/
COPY packages/api-client/package.json packages/api-client/
RUN bun install --frozen-lockfile --production --filter @orida/api --filter @orida/shared

FROM oven/bun:1 AS runtime
WORKDIR /app
ENV NODE_ENV=production
ARG GIT_SHA=dev
ENV GIT_SHA=$GIT_SHA
RUN apt-get update \
  && apt-get install -y --no-install-recommends curl \
  && rm -rf /var/lib/apt/lists/*
COPY --from=deps /app/node_modules ./node_modules
COPY package.json bun.lock ./
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api
COPY seeds ./seeds
USER bun

FROM runtime AS api
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=30s CMD curl -fsS http://localhost:3000/healthz || exit 1
CMD ["bun", "run", "apps/api/src/index.ts"]

FROM runtime AS worker
# The worker has no HTTP port. It touches /tmp/worker-alive every few seconds.
HEALTHCHECK --interval=15s --timeout=3s --start-period=30s CMD test $(( $(date +%s) - $(stat -c %Y /tmp/worker-alive) )) -lt 30 || exit 1
CMD ["bun", "run", "apps/api/src/worker.ts"]
