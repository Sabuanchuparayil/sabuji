#!/usr/bin/env bash
# Trigger bi-weekly intelligence data refresh (every 15 days).
# Pre-warms trend caches, cultural calendars, benchmark dimension refs,
# and triggers pulse-snapshot benchmark ingest.
#
# Requires: INTELLIGENCE_SERVICE_URL, CLIENTS_SERVICE_URL, INTERNAL_SERVICE_TOKEN
# or: BFF_URL, CRON_SECRET (to use the Next.js proxy route)
#
# Usage:
#   # Direct service calls
#   INTELLIGENCE_SERVICE_URL=https://intel-svc… CLIENTS_SERVICE_URL=https://clients-svc… \
#     INTERNAL_SERVICE_TOKEN=… ./scripts/trigger-intelligence-refresh-cron.sh
#
#   # Via BFF proxy
#   BFF_URL=https://sabujipro.com CRON_SECRET=… ./scripts/trigger-intelligence-refresh-cron.sh --bff
set -euo pipefail

if [[ "${1:-}" == "--bff" ]]; then
  : "${BFF_URL:?Set BFF_URL (e.g. https://sabujipro.com)}"
  : "${CRON_SECRET:?Set CRON_SECRET}"
  BASE="${BFF_URL%/}"
  echo "→ Calling BFF intelligence-refresh cron…"
  curl -sS -X POST "${BASE}/api/cron/intelligence-refresh" \
    -H "Authorization: Bearer ${CRON_SECRET}" \
    -H "Content-Type: application/json" \
    -d '{}'
  echo
  exit 0
fi

: "${INTERNAL_SERVICE_TOKEN:?Set INTERNAL_SERVICE_TOKEN}"
HEADERS=(-H "x-internal-token: ${INTERNAL_SERVICE_TOKEN}" -H "Content-Type: application/json")

if [[ -n "${INTELLIGENCE_SERVICE_URL:-}" ]]; then
  echo "→ Refreshing intelligence caches…"
  curl -sS -X POST "${INTELLIGENCE_SERVICE_URL%/}/internal/cron/intelligence-refresh" \
    "${HEADERS[@]}" -d '{}'
  echo
fi

if [[ -n "${CLIENTS_SERVICE_URL:-}" ]]; then
  echo "→ Triggering pulse-snapshot benchmark ingest…"
  curl -sS -X POST "${CLIENTS_SERVICE_URL%/}/internal/cron/pulse-snapshots" \
    "${HEADERS[@]}" -d '{}'
  echo
fi

echo "Done."
