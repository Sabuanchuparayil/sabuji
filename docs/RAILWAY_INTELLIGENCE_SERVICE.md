# Adding Intelligence Service to Railway

The **intelligence-service** (port 4007) serves regional market data, calendars, benchmarks, and AI industry reports. It has no database; it uses the `@sabuji/regional-data` package and optional Claude for reports.

## 1. Create the service in Railway

1. In your project, click **+ Add** → **GitHub Repo** (or **Empty Service** then connect repo).
2. Select the same repo and branch as your other services.
3. Name the service **intelligence-service**.

## 2. Build settings

- **Root Directory**: Leave **empty** (repo root). The Dockerfile expects monorepo root context.
- **Dockerfile Path**: Set to **`apps/intelligence-service/Dockerfile`** (in Settings → Build, if your Railway plan supports custom Dockerfile path).
  - If your dashboard only shows “Root Directory”, set Root to repo root; Railway may auto-detect the Dockerfile in `apps/intelligence-service` if it’s the only one there, or use the **Nixpacks** builder. If the build fails, use **Dockerfile** as builder and path `apps/intelligence-service/Dockerfile`.
- **Start Command**: `node dist/index.js` (same as other Node backends).

## 3. Variables (required)

Set these in **Variables** for **intelligence-service**:

| Variable | Description |
|----------|-------------|
| `JWT_SECRET` | Same value as your other backend services (for BFF → intelligence auth). |
| `INTERNAL_SERVICE_TOKEN` | Same as other backends (for service-to-service calls). |
| `PORT` | `4007` (optional; default in code is 4007). |

Optional (for AI industry reports):

| Variable | Description |
|----------|-------------|
| `CLAUDE_API_KEY` | Anthropic API key. Without it, industry report endpoint returns 503. |

## 4. Expose and get URL

- In **Settings** → **Networking**, generate a **public URL** for the service (e.g. `https://intelligence-service-xxx.up.railway.app`).

## 5. Wire the BFF

Add the intelligence URL to your **bff** service variables:

- `INTELLIGENCE_SERVICE_URL` = `https://intelligence-service-xxx.up.railway.app` (your generated URL).

Then redeploy the BFF so `/api/intelligence/*` proxies to the new service.

## 6. Optional: use variables script

If you use `scripts/railway-set-variables.sh`, add the intelligence URL when you run it:

```bash
BFF_URL=... AUTH_URL=... PLATFORM_URL=... CLIENTS_URL=... SOCIAL_URL=... \
INTELLIGENCE_URL=https://intelligence-service-xxx.up.railway.app \
./scripts/railway-set-variables.sh
```

(Ensure the script has been updated to include `INTELLIGENCE_SERVICE_URL` on the BFF; it’s already in the repo.)

## Health check

After deploy, open:

`https://<your-intelligence-service-url>/health`

You should get JSON: `{"status":"ok","service":"intelligence","markets":["UAE","KSA",...]}`.
