# Market intelligence — automatic updates (step-by-step)

This doc matches the three layers of “market intelligence” in Sabuji: **AI trends**, **Pulse / footprint**, and **regional seed data**.

---

## 1. Trend intelligence (AI trend reports) — **implemented**

**What it does:** Enqueues one **Instagram** trend job per brand per day (deduped by BullMQ `jobId` when `REDIS_URL` is set on social-service). Only agencies with **`trend_intelligence`** enabled (plan or agency feature) are included.

**How to run it**

- **HTTP (recommended):**  
  `POST {CLIENTS_SERVICE_URL}/internal/cron/trend-refresh`  
  Header: `x-internal-token: {INTERNAL_SERVICE_TOKEN}` (same token as other internal routes).

- **Helper script:**  
  `./scripts/trigger-trend-refresh-cron.sh`  
  (Set `CLIENTS_SERVICE_URL` and `INTERNAL_SERVICE_TOKEN`.)

**Schedule:** e.g. Railway Cron **once daily** (after business hours is fine; jobs are async).

**Env**

| Variable | Service | Notes |
|----------|---------|--------|
| `TREND_CRON_MAX_CLIENTS` | clients-service | Max brands processed per run (default **50**, cap 500). |
| `SOCIAL_SERVICE_URL` | clients-service | Required for enqueue. |
| `PLATFORM_SERVICE_URL` | clients-service | Required for feature flag check. |
| `INTERNAL_SERVICE_TOKEN` | clients, social, platform | Same value everywhere. |
| `REDIS_URL` | social-service | Strongly recommended in production so jobs are queued and `jobId` dedupes daily runs. |

**Without Redis:** Jobs run **inline** in the social-service process; the daily `jobId` dedupe does not apply, so the cron may trigger duplicate AI work in dev.

---

## 2. Pulse / online footprint — **dashboard + scheduled refresh**

**What it is:** Full Pulse is `POST /clients/:clientId/pulse` in clients-service (crawl, footprint APIs, scoring, narrative). The core engine is **`executePulseScan(clientId, agencyId, mode)`** in `apps/clients-service/src/routes/pulse.ts` (`mode: "user"` enforces manual daily limits; `"cron"` skips limits and does **not** increment `discoveryExtras.pulseDailyLimit`).

**Onboarding hook:** `POST /internal/trigger-pulse` still only sets `onboardingStatus: "scanning"` so the first full scan can follow the dashboard or another process; scheduled refresh uses the cron below.

**How to run scheduled Pulse refresh**

- **HTTP:** `POST {CLIENTS_SERVICE_URL}/internal/cron/pulse-refresh` with header `x-internal-token: {INTERNAL_SERVICE_TOKEN}`.
- **Helper script:** `./scripts/trigger-pulse-refresh-cron.sh` (set `CLIENTS_SERVICE_URL` and `INTERNAL_SERVICE_TOKEN`).

**Schedule:** e.g. Railway Cron **weekly** (default staleness is 7 days; align or set `PULSE_CRON_MIN_HOURS_BETWEEN`).

**Env (clients-service)**

| Variable | Notes |
|----------|--------|
| `PULSE_CRON_MAX_CLIENTS` | Max full scans per run (default **15**, cap 50). |
| `PULSE_CRON_MIN_HOURS_BETWEEN` | Skip brands scanned within this window (default **168** hours). |
| `PULSE_CRON_FETCH_MULTIPLIER` | `take = max × multiplier` when loading candidates (default **6**, cap 20). |

Implementation: `apps/clients-service/src/lib/pulse-refresh-cron.ts`. Eligible rows are non-archived, pass `canRunPulseCheck`, and are stale by the hours above; never-scanned and oldest `pulseGeneratedAt` run first.

Manual runs from the **dashboard** still use daily limits for agencies without their own API keys.

---

## 3. Regional benchmarks / calendars / compliance — **seed data today**

**What it is:** `packages/regional-data` plus `apps/intelligence-service` HTTP APIs (`/intelligence/benchmarks`, `/market/:market`, `/calendar`, etc.). There is **no live scraper** for these numbers.

**Automatic updates today:** Deploy a new app version after editing **`packages/regional-data`** (or intelligence-service if you add dynamic sources).

**Future options (pick one):**

- Store benchmarks/calendar rows in **Postgres** (or a CMS) and teach intelligence-service to read them (optionally invalidate an in-memory cache on a timer).
- Host a **versioned JSON** artifact and add a **scheduled job** that intelligence-service fetches and merges (with TTL cache). This requires defining a merge strategy with existing seeds.

---

## Quick reference — internal cron endpoints (clients-service)

| Endpoint | Purpose |
|----------|---------|
| `POST /internal/cron/scheduled-reports` | Email scheduled HTML reports (Resend). |
| `POST /internal/cron/trend-refresh` | Enqueue AI trend jobs (social-service). |

Both require `x-internal-token: INTERNAL_SERVICE_TOKEN`.
