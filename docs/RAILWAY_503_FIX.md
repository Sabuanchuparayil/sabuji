# Fixing 503 "Platform service unavailable" and Health Check Failures

## Cause
The BFF cannot reach the platform service. This usually happens when:
- `PLATFORM_SERVICE_URL` uses Railway's internal hostname (`*.railway.internal`) which may not resolve in all environments
- The platform service is not deployed or unhealthy

## Solution: Use public URLs
Set service URLs to **public** URLs (e.g. `https://<your-platform-service>.up.railway.app`):

```bash
railway link   # ensure linked to your Railway project
railway variable set -s bff -e production PLATFORM_SERVICE_URL="https://<your-platform-service>.up.railway.app"
# Similarly for AUTH_SERVICE_URL, CLIENTS_SERVICE_URL, SOCIAL_SERVICE_URL
```

Get your service public URLs from the Railway dashboard (Service → Settings → Domains).

## Health checks failing
If Railway health checks fail after switching to private URLs:
1. **Revert to public URLs** (see above) — private `*.railway.internal` URLs may not resolve reliably.
2. **IPv6 binding** — Legacy Railway environments (pre-Oct 2025) use IPv6-only. Services must listen on `::` (not `0.0.0.0`) to receive health checks. All backend services have been updated to use `app.listen(port, "::")`.

## Verify
```bash
railway variable list -s bff -e production --json | grep SERVICE_URL
railway service status --all
```

## Redeploy
After changing variables, Railway auto-redeploys. For code changes (e.g. listen binding), push a commit to trigger a new deploy.
