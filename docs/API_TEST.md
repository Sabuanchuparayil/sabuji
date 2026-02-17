# API endpoint smoke tests

Before committing, you can run curl-based smoke tests against all API endpoints.

## Prerequisites

1. **Environment**: Copy `.env.example` to `.env` and set at least:
   - `JWT_SECRET` (min 32 chars)
   - `AUTH_SERVICE_URL`, `PLATFORM_SERVICE_URL`, `CLIENTS_SERVICE_URL`, `SOCIAL_SERVICE_URL` (or use defaults when services run on default ports)
   - Database URLs for each service you run

2. **Services running**: Start all backends and the BFF (then run `npm run test:api` in a third terminal).
   - **Terminal 1 – backends:** `npm run dev` (starts auth, platform, clients, social on 4001–4004).
   - **Terminal 2 – BFF:** `npm run dev:bff` (Next.js on port 3000).
   - Alternatively, run each backend in its own terminal: `npm run dev:auth`, `npm run dev:platform`, `npm run dev:clients`, `npm run dev:social`, then `npm run dev:bff`.

## Run tests

```bash
npm run test:api
```

Or with a custom BFF URL:

```bash
./scripts/api-test.sh https://staging.example.com
```

## Optional: authenticated tests

To run tests that require a logged-in user (e.g. `/api/agency/me`, `/api/clients`):

```bash
TEST_USER_EMAIL=your@email.com TEST_USER_PASSWORD=yourpassword npm run test:api
```

The script will log in via the BFF, store the session cookie, and call protected endpoints.

## What is tested

- **Backend health**: `GET /health` on auth, platform, clients, social (expect 200)
- **BFF**: `GET /api/auth/session` without cookie (expect 200)
- **Auth**: `POST /login` with missing/invalid body (expect 400/401)
- **Protected BFF routes**: `GET /api/admin/agencies`, `/api/agency/me`, `/api/clients` without auth (expect 401)
- **With credentials**: session with cookie, agency me, agency features, clients list (expect 200 or 403 depending on role)

Exit code is 0 if all tests pass, 1 otherwise.
