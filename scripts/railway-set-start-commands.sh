#!/usr/bin/env bash
# Set start command for backend services (node dist/index.js).
# Root railway.json has "pnpm exec next start" for BFF; backends use Dockerfile CMD but config overrides it.
# Run: RAILWAY_API_TOKEN=xxx ./scripts/railway-set-start-commands.sh

set -e
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR/.."

if [[ -z "$RAILWAY_API_TOKEN" ]]; then
  echo "Error: RAILWAY_API_TOKEN is required. Create at https://railway.com/account/tokens"
  exit 1
fi

STATUS_JSON=$(railway status --json 2>/dev/null) || true
if [[ -z "$STATUS_JSON" ]]; then
  echo "Error: Run 'railway link' first."
  exit 1
fi

ENV_ID=$(echo "$STATUS_JSON" | node -e "
const d = JSON.parse(require('fs').readFileSync('/dev/stdin', 'utf8'));
const env = d.environments?.edges?.[0]?.node;
if (!env) process.exit(1);
console.log(env.id);
" 2>/dev/null) || true

if [[ -z "$ENV_ID" ]]; then
  echo "Error: Could not get environment ID."
  exit 1
fi

API="https://backboard.railway.com/graphql/v2"
START_CMD="/app/node_modules/.bin/prisma migrate deploy --schema=prisma/schema.prisma || echo '[migrate] warning'; exec node dist/index.js"

echo "Setting start command to: $START_CMD"

for SVC_NAME in auth-service platform-service clients-service social-service intelligence-service marketplace-service market-place; do
  SVC_ID=$(echo "$STATUS_JSON" | node -e "
  const d = JSON.parse(require('fs').readFileSync('/dev/stdin', 'utf8'));
  const edges = d.services?.edges || d.environments?.edges?.[0]?.node?.serviceInstances?.edges || [];
  const list = edges.map(e => e.node).filter(Boolean);
  const svc = list.find(s => s.name === '$SVC_NAME' || s.serviceName === '$SVC_NAME');
  if (svc) console.log(svc.id || svc.serviceId);
  else process.exit(1);
  " 2>/dev/null) || true

  if [[ -z "$SVC_ID" ]]; then
    echo "  Skip $SVC_NAME (not found)"
    continue
  fi

  BODY=$(node -e "
  const serviceId = process.argv[1];
  const environmentId = process.argv[2];
  const startCommand = process.argv[3];
  console.log(JSON.stringify({
    query: 'mutation ServiceInstanceUpdate(\$serviceId: String!, \$environmentId: String!, \$input: ServiceInstanceUpdateInput!) { serviceInstanceUpdate(serviceId: \$serviceId, environmentId: \$environmentId, input: \$input) }',
    variables: { serviceId, environmentId, input: { customStartCommand: startCommand } }
  }));
  " "$SVC_ID" "$ENV_ID" "$START_CMD")

  RES=$(curl -s -X POST "$API" \
    -H "Authorization: Bearer $RAILWAY_API_TOKEN" \
    -H "Content-Type: application/json" \
    -d "$BODY")

  if echo "$RES" | grep -q '"data":'; then
    echo "  OK $SVC_NAME"
  elif echo "$RES" | grep -q 'customStartCommand'; then
    BODY=$(node -e "
    const serviceId = process.argv[1];
    const environmentId = process.argv[2];
    const startCommand = process.argv[3];
    console.log(JSON.stringify({
      query: 'mutation ServiceInstanceUpdate(\$serviceId: String!, \$environmentId: String!, \$input: ServiceInstanceUpdateInput!) { serviceInstanceUpdate(serviceId: \$serviceId, environmentId: \$environmentId, input: \$input) }',
      variables: { serviceId, environmentId, input: { startCommand: startCommand } }
    }));
    " "$SVC_ID" "$ENV_ID" "$START_CMD")
    RES=$(curl -s -X POST "$API" -H "Authorization: Bearer $RAILWAY_API_TOKEN" -H "Content-Type: application/json" -d "$BODY")
    if echo "$RES" | grep -q '"data":'; then
      echo "  OK $SVC_NAME (startCommand)"
    else
      echo "  FAIL $SVC_NAME: $RES"
    fi
  else
    echo "  FAIL $SVC_NAME: $RES"
  fi
done

echo "Done. Redeploy backend services to apply."
