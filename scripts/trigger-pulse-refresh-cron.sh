#!/usr/bin/env bash
# Trigger clients-service automated Pulse refresh (weekly by default threshold; see PULSE_CRON_* env on the service).
# Requires: CLIENTS_SERVICE_URL, INTERNAL_SERVICE_TOKEN
set -euo pipefail
: "${CLIENTS_SERVICE_URL:?Set CLIENTS_SERVICE_URL (e.g. https://clients-service…)}"
: "${INTERNAL_SERVICE_TOKEN:?Set INTERNAL_SERVICE_TOKEN (same as other internal calls)}"
BASE="${CLIENTS_SERVICE_URL%/}"
curl -sS -X POST "${BASE}/internal/cron/pulse-refresh" \
  -H "x-internal-token: ${INTERNAL_SERVICE_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{}'
echo
