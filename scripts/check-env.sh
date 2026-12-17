#!/usr/bin/env bash
# Check required environment variables for Sabuji.
# Run: railway run ./scripts/check-env.sh [scope]   (to validate production; default scope: bff)
# Or: source .env && ./scripts/check-env.sh all
#
# Delegates to scripts/validate-env.mjs so the deploy preflight, this script and
# service boot (assertProductionConfig) all apply the same rules.

set -e
cd "$(dirname "$0")/.."
exec node scripts/validate-env.mjs "${1:-bff}"
