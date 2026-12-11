# syntax=docker/dockerfile:1
# Build from the repo root:
#   docker build -f apps/admin/Dockerfile --build-arg VITE_API_URL=https://api.example.com -t orida-admin .

FROM oven/bun:1 AS build
WORKDIR /app
# Vite inlines VITE_* variables at build time, so the API origin is fixed per image.
ARG VITE_API_URL=http://localhost:3000
ENV VITE_API_URL=$VITE_API_URL
# Coolify may inject NODE_ENV=production as a build arg; that would skip vite (a
# devDependency). Force development for install/build of the static site.
ENV NODE_ENV=development
COPY package.json bun.lock bunfig.toml ./
# Workspace manifests the lockfile refers to. Only the admin app is installed.
COPY apps/admin/package.json apps/admin/
COPY apps/api/package.json apps/api/
COPY apps/mobile/package.json apps/mobile/
COPY packages/shared/package.json packages/shared/
COPY packages/api-client/package.json packages/api-client/
RUN bun install --frozen-lockfile --filter @orida/admin
COPY apps/admin apps/admin
RUN bun run --cwd apps/admin build

FROM nginx:1-alpine AS runtime
COPY apps/admin/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/admin/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
