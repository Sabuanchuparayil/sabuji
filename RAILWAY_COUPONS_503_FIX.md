# Fix: 503 on `/api/coupons` (Discount coupon creation)

## Symptom
Browser console:
```
GET https://www.sabujipro.com/api/coupons 503 (Service Unavailable)
```

Admin → Coupons page fails to load coupon list.

---

## Root cause

`GET /api/coupons` → BFF proxy → `platform-service /coupons`.

**503** means one of:

1. **`PLATFORM_SERVICE_URL` not set** (or set to localhost in production) on the **BFF** service.
2. **`platform-service` is down** or unreachable from the BFF (crash, OOM, DNS, wrong URL).
3. **Circuit breaker** opened after 5 consecutive failures (timeout, connection refused, etc.).

---

## Diagnostic steps (Railway CLI)

### 1. Check BFF environment

```bash
railway variable list -s bff | grep PLATFORM_SERVICE_URL
```

**Expected:** `PLATFORM_SERVICE_URL=https://<your-platform-service>.up.railway.app` (or custom domain).

**If missing or localhost:**
```bash
railway variable set -s bff PLATFORM_SERVICE_URL="https://<platform>.up.railway.app"
```

Then redeploy the BFF.

### 2. Check platform-service health

```bash
curl -sSf https://<your-platform-service>.up.railway.app/health
```

**Expected:** `200 OK` with JSON like `{"status":"ok"}`.

**If fails:**
- Railway dashboard → platform-service → **Deployments** → check latest build/deploy logs for crashes.
- **Metrics** → check memory/CPU (OOM restarts).
- **Settings → Networking** → confirm public domain is generated.

### 3. Check BFF logs

Railway → **bff** → **Deployments** → **View logs** → search for:
```
[proxy-to-platform] PLATFORM_SERVICE_URL missing
[proxy-to-platform] fetch failed
```

If you see `SERVICE_CONFIG_MISSING`, the env var is unset.  
If you see `SERVICE_UNREACHABLE` / `CIRCUIT_OPEN`, the service is timing out or down.

---

## Fix checklist

- [ ] `railway variable list -s bff` confirms `PLATFORM_SERVICE_URL` is set to a valid HTTPS URL (not localhost).
- [ ] `curl https://<that-url>/health` returns 200.
- [ ] BFF redeployed after variable change.
- [ ] `/api/coupons` now returns 200 (or 401 if not signed in as admin).

---

## Related

- BFF proxy: `src/lib/proxy-to-platform.ts`
- Backend route: `apps/platform-service/src/routes/coupons.ts`
- Admin UI: `src/app/admin/coupons/page.tsx`

**Other proxied routes** (plans, agency, onboarding, referrals, support, settings, features) use the same `PLATFORM_SERVICE_URL`, so if coupons 503, those likely fail too.
