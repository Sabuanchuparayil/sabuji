# Railway Backend Start Command Fix

## Problem

Backend services (auth, platform, clients, social) fail to start with:
```
Container failed to start - The executable `pnpm` could not be found.
```

With `root_dir=""`, all services use the root `railway.json` which has `startCommand: "pnpm exec next start"` (for BFF). That overrides the Dockerfile CMD for backends, which expect `node dist/index.js`.

## Solution

Set the **Custom Start Command** to `node dist/index.js` for each backend service in the Railway dashboard.

## Steps

For each of **auth-service**, **platform-service**, **clients-service**, **social-service**:

1. Open Railway Dashboard → Project → Service (e.g. auth-service)
2. Go to **Settings** → **Deploy**
3. Under **Custom Start Command**, enter: `node dist/index.js`
4. Save

Or use **Variables** and set `RAILWAY_CUSTOM_START_COMMAND=node dist/index.js` (if Railway supports this override).

## Redeploy

After setting the start command, redeploy each backend:

- Dashboard → Service → Deployments → Redeploy (three dots on latest deployment)
- Or push a commit to trigger new deployments
