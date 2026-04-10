# Platform connections (two tables)

Sabuji stores **two different** `PlatformConnection` concepts in PostgreSQL. They are **not** merged into one table by design: each service owns its lifecycle and schema.

## 1. `clients` schema — clients-service (`apps/clients-service/prisma`)

**Purpose:** Pulse engine, follower snapshots, metrics tied to the **agency brand hub** client record.

- Read/written by **clients-service** (e.g. Pulse, listening, some dashboard APIs).
- Tied to `Client` with token storage fields such as `expiresAt`, metrics relations, etc.
- This is what the **Next.js BFF** usually exposes under `/api/clients/...` after aggregating clients-service responses.

## 2. `social` schema — social-service (`apps/social-service/prisma`)

**Purpose:** OAuth for **publishing**, ads workers, trend/insights jobs.

- Created/updated on OAuth callback in `apps/social-service/src/routes/connections.ts` (e.g. `prisma.platformConnection.upsert` on `social.PlatformConnection`).
- Includes `agencyId`, `tokenExpiresAt`, `scopes`, `isActive`, `metadata`, relations to `publishJobs` / `adCampaigns`, etc.

## Sync path (current behavior)

- **There is no automatic two-way sync** between `social.PlatformConnection` and `clients.PlatformConnection` in the OAuth success path reviewed here: social-service persists to **its** table only.
- If Pulse or clients-service metrics expect a row in **clients**, that must be populated by a dedicated integration (webhook, internal job, or explicit API) — **do not assume** OAuth in social-service mirrors to clients-service automatically.

## Root Prisma schema

The **root** `prisma/schema.prisma` in this repo is **trimmed** to auth/RBAC models only (`User`, `Agency`, `Client`, `ClientStakeholder`). It does **not** define either `PlatformConnection` variant — use the service schemas above for connection storage.

## Operational checklist

1. **OAuth / publishing issues** → inspect **social-service** DB (`social.platform_connection` or equivalent).
2. **Pulse / follower / dashboard “connected platforms”** → inspect **clients-service** DB and clients APIs.
3. When adding a new platform, decide **which service owns tokens** for that flow and document whether a sync step to the other service is required.
