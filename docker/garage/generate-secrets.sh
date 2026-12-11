#!/usr/bin/env bash
# Generate Garage secrets for .env / Coolify.
# GARAGE_RPC_SECRET must be 32 bytes hex (64 hex chars) — not base64.
set -euo pipefail

RPC_SECRET="$(openssl rand -hex 32)"
ADMIN_TOKEN="$(openssl rand -base64 32)"
METRICS_TOKEN="$(openssl rand -base64 32)"

cat <<EOF
GARAGE_RPC_SECRET=${RPC_SECRET}
GARAGE_ADMIN_TOKEN=${ADMIN_TOKEN}
GARAGE_METRICS_TOKEN=${METRICS_TOKEN}
EOF
