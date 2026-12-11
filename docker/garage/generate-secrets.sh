#!/usr/bin/env bash
# Generate Garage secrets for .env / Coolify.
# rpc_secret must be 32 bytes hex; admin/metrics tokens are opaque strings.
set -euo pipefail

RPC_SECRET="$(openssl rand -hex 32)"
ADMIN_TOKEN="$(openssl rand -base64 32)"
METRICS_TOKEN="$(openssl rand -base64 32)"

cat <<EOF
GARAGE_RPC_SECRET=${RPC_SECRET}
GARAGE_ADMIN_TOKEN=${ADMIN_TOKEN}
GARAGE_METRICS_TOKEN=${METRICS_TOKEN}
EOF
