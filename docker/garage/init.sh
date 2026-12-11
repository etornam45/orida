#!/bin/sh
# Optional manual bootstrap (layout, key, bucket).
# Compose normally uses `garage server --single-node --default-bucket` instead.
# Run inside a shell-capable image that can reach the Garage admin/RPC, e.g.:
#   docker compose run --rm --entrypoint /bin/sh <helper> /init.sh
set -eu

BUCKET="${S3_BUCKET:-orida}"
ACCESS_KEY="${S3_ACCESS_KEY:-minioadmin}"
# Garage rejects secrets shorter than 16 characters.
SECRET_KEY="${S3_SECRET_KEY:-minioadminminioadmin}"
KEY_NAME="${GARAGE_KEY_NAME:-orida-dev}"

echo "Waiting for Garage..."
i=0
until /garage status >/dev/null 2>&1; do
  i=$((i + 1))
  if [ "$i" -gt 60 ]; then
    echo "Garage did not become ready in time" >&2
    exit 1
  fi
  sleep 1
done

if /garage status 2>/dev/null | grep -q "NO ROLE ASSIGNED"; then
  # `garage node id` prints `<hex>@<addr>`; layout assign wants the hex id only.
  NODE_ID="$(/garage node id | head -n 1 | tr -d '\r' | cut -d@ -f1)"
  echo "Assigning layout to node ${NODE_ID}..."
  /garage layout assign -z dc1 -c 1G "${NODE_ID}"
  /garage layout apply --version 1
else
  echo "Cluster layout already assigned"
fi

echo "Importing access key ${ACCESS_KEY}..."
/garage key import --yes -n "${KEY_NAME}" "${ACCESS_KEY}" "${SECRET_KEY}" || true

echo "Ensuring bucket ${BUCKET}..."
/garage bucket create "${BUCKET}" || true
/garage bucket allow --read --write --owner "${BUCKET}" --key "${ACCESS_KEY}"

echo "Garage bootstrap complete"
/garage status
/garage bucket info "${BUCKET}"
