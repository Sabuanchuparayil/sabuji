# Railway Root Directory Fix for Backend Builds

## Problem

With `root_dir=apps/platform-service`, the Docker build context only contains that folder. The Dockerfile fails with:

```
"/apps/platform-service": not found
```

because `package.json`, `packages/`, and `apps/platform-service/` are outside the context.

## Solution

**Set Root Directory to empty (repo root)** for all backend services so the Docker build has access to the full monorepo.

## Steps

### Option A: Railway Dashboard (manual)

For each of **auth-service**, **platform-service**, **clients-service**, **social-service**:

1. Open Railway Dashboard → Project → Service
2. Go to **Settings** → **Source**
3. Set **Root Directory** to empty (clear the field, or use `.`)
4. Save

### Option B: Script (requires API token)

```bash
cd /path/to/Sabuji
railway link
export RAILWAY_API_TOKEN="your_token"   # from https://railway.com/account/tokens
./scripts/railway-configure-roots.sh
```

This sets root directory to repo root for all 5 services.

## Variables Already Set

These have been set via CLI for each backend:

- `RAILWAY_DOCKERFILE_PATH=apps/auth-service/Dockerfile` (auth-service)
- `RAILWAY_DOCKERFILE_PATH=apps/platform-service/Dockerfile` (platform-service)
- `RAILWAY_DOCKERFILE_PATH=apps/clients-service/Dockerfile` (clients-service)
- `RAILWAY_DOCKERFILE_PATH=apps/social-service/Dockerfile` (social-service)

## After Fixing

Redeploy each backend (or push a commit to trigger). Builds should succeed with the full monorepo as Docker context.
