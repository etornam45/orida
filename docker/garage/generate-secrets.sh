#!/usr/bin/env bash
# Generate Garage + S3 secrets for .env / Coolify.
# GARAGE_RPC_SECRET must be 32 bytes hex (64 hex chars) — not base64.
# Garage requires S3 secret keys to be at least 16 characters.
set -euo pipefail

RPC_SECRET="$(openssl rand -hex 32)"
ADMIN_TOKEN="$(openssl rand -base64 32)"
METRICS_TOKEN="$(openssl rand -base64 32)"
S3_ACCESS_KEY="orida$(openssl rand -hex 8)"
S3_SECRET_KEY="$(openssl rand -base64 24)"

cat <<EOF
GARAGE_RPC_SECRET=${RPC_SECRET}
GARAGE_ADMIN_TOKEN=${ADMIN_TOKEN}
GARAGE_METRICS_TOKEN=${METRICS_TOKEN}
S3_ACCESS_KEY=${S3_ACCESS_KEY}
S3_SECRET_KEY=${S3_SECRET_KEY}
S3_BUCKET=orida
S3_REGION=garage
S3_ENDPOINT=http://garage:3900
EOF
