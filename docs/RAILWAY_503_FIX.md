# Fixing 503 "Platform service unavailable"

## Cause
The BFF cannot reach the platform service. This usually happens when:
- `PLATFORM_SERVICE_URL` uses Railway's internal hostname (`*.railway.internal`) which may not resolve
- The platform service is not deployed or unhealthy

## Solution: Use public URLs
Set service URLs to **public** URLs (e.g. `https://sabujiplatform.up.railway.app`):

```bash
railway link   # ensure linked to sabuji-platform, bff service
railway variable set PLATFORM_SERVICE_URL="https://sabujiplatform.up.railway.app"
```

Get your platform service's public URL from the Railway dashboard (Platform service → Settings → Domains).

## Verify
```bash
railway variables | grep PLATFORM_SERVICE_URL
# Should show: https://sabujiplatform.up.railway.app (or your domain)

railway run ./scripts/check-env.sh
```

## Redeploy
After changing variables, trigger a redeploy: Railway dashboard → BFF service → Deployments → Redeploy (or push a commit).
