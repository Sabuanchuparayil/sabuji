#!/usr/bin/env bash
# Configure Railway service root directories for the monorepo.
# Requires: railway CLI logged in and linked to this project, and RAILWAY_API_TOKEN set
# (create an account token at https://railway.com/account/tokens).
#
# Run from the repo root (Sabuji directory):
#   cd /path/to/Sabuji
#   RAILWAY_API_TOKEN=xxx ./scripts/railway-configure-roots.sh
# Or: export RAILWAY_API_TOKEN=xxx && ./scripts/railway-configure-roots.sh

set -e
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR/.."

if [[ -z "$RAILWAY_API_TOKEN" ]]; then
  echo "Error: RAILWAY_API_TOKEN is not set. Create a token at https://railway.com/account/tokens"
  exit 1
fi

# Get project status (requires railway link to this project)
STATUS_JSON=$(railway status --json 2>/dev/null) || true
if [[ -z "$STATUS_JSON" ]]; then
  echo "Error: Run 'railway link' first to link this directory to your sabuji-platform project."
  exit 1
fi

# Extract environment ID (production)
ENV_ID=$(echo "$STATUS_JSON" | node -e "
const d = JSON.parse(require('fs').readFileSync('/dev/stdin', 'utf8'));
const env = d.environments?.edges?.[0]?.node;
if (!env) process.exit(1);
console.log(env.id);
" 2>/dev/null) || true
if [[ -z "$ENV_ID" ]]; then
  echo "Error: Could not get environment ID from railway status."
  exit 1
fi

# Root directory: empty = repo root (required for Dockerfile to access packages/, etc.)
# Backends need repo root so Dockerfile COPY package.json packages/ apps/X/ works
declare -A ROOTS=(
  ["bff"]=""
  ["auth-service"]=""
  ["platform-service"]=""
  ["clients-service"]=""
  ["social-service"]=""
  ["intelligence-service"]=""
  ["marketplace-service"]=""
)

API="https://backboard.railway.com/graphql/v2"
echo "Configuring root directories (environment: $ENV_ID) ..."

for SVC_NAME in bff auth-service platform-service clients-service social-service intelligence-service marketplace-service; do
  SVC_ID=$(echo "$STATUS_JSON" | node -e "
  const d = JSON.parse(require('fs').readFileSync('/dev/stdin', 'utf8'));
  const edge = d.services?.edges?.find(e => e.node?.name === '$SVC_NAME');
  if (!edge) process.exit(1);
  console.log(edge.node.id);
  " 2>/dev/null) || true
  if [[ -z "$SVC_ID" ]]; then
    echo "  Skip $SVC_NAME (not found)"
    continue
  fi
  ROOT="${ROOTS[$SVC_NAME]}"
  # GraphQL: serviceInstanceUpdate with input.rootDirectory
  BODY=$(node -e "
  const serviceId = process.argv[1];
  const environmentId = process.argv[2];
  const rootDirectory = process.argv[3];
  const input = rootDirectory === '' ? { rootDirectory: null } : { rootDirectory };
  console.log(JSON.stringify({
    query: 'mutation ServiceInstanceUpdate(\$serviceId: String!, \$environmentId: String!, \$input: ServiceInstanceUpdateInput!) { serviceInstanceUpdate(serviceId: \$serviceId, environmentId: \$environmentId, input: \$input) }',
    variables: { serviceId, environmentId, input }
  }));
  " "$SVC_ID" "$ENV_ID" "$ROOT")
  RES=$(curl -s -X POST "$API" \
    -H "Authorization: Bearer $RAILWAY_API_TOKEN" \
    -H "Content-Type: application/json" \
    -d "$BODY")
  if echo "$RES" | grep -q '"data":'; then
    echo "  OK $SVC_NAME -> ${ROOT:-<repo root>}"
  else
    echo "  FAIL $SVC_NAME: $RES"
  fi
done

echo "Done. Connect GitHub in the dashboard (each service: Settings -> Connect Repo -> Sabuanchuparayil/sabuji) if not already done."
echo "Then add env vars and deploy."
