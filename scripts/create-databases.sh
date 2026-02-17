#!/usr/bin/env bash
# Create PostgreSQL databases for Sabuji services if they don't exist.
# Requires: psql, and a user that can create databases (e.g. postgres).
#
# Loads .env from repo root if present. Uses AUTH_DATABASE_URL to get host/user,
# or defaults to postgres@localhost. You may need PGPASSWORD or ~/.pgpass.
#
# Usage: ./scripts/create-databases.sh

set -e
cd "$(dirname "$0")/.."

# Load env from root so we can read AUTH_DATABASE_URL
if [[ -f .env ]]; then
  set -a
  source .env
  set +a
fi

# Parse host and user from AUTH_DATABASE_URL (postgresql://user:pass@host:port/db)
# or use defaults
if [[ -n "$AUTH_DATABASE_URL" ]]; then
  if [[ "$AUTH_DATABASE_URL" =~ postgresql://([^:@]+)(:[^@]*)?@([^:/]+)(:[0-9]+)?/ ]]; then
    PGUSER="${BASH_REMATCH[1]}"
    PGHOST="${BASH_REMATCH[3]}"
  fi
fi
# On macOS/Homebrew the default superuser is usually your system user, not "postgres"
PGUSER="${PGUSER:-$USER}"
[[ "$(uname -s)" == "Darwin" && "$PGUSER" == "postgres" ]] && PGUSER="$USER"
PGHOST="${PGHOST:-localhost}"
PGPORT="${PGPORT:-5432}"

DBS=(sabuji_auth sabuji_platform sabuji_clients sabuji_social)

echo "Creating databases (user=$PGUSER host=$PGHOST port=$PGPORT) if missing..."
for db in "${DBS[@]}"; do
  if psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$db'" | grep -q 1; then
    echo "  $db already exists"
  else
    psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d postgres -c "CREATE DATABASE $db;"
    echo "  created $db"
  fi
done
echo "Done."
