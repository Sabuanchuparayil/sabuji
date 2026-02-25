# ADR 001: PlatformConnection Ownership

**Status:** Accepted  
**Date:** 2025-02-19  
**Context:** CTO review identified PlatformConnection duplication across Clients and Social schemas.

## Decision

**Social service owns PlatformConnection.** All OAuth connections (Facebook, Instagram, Twitter, etc.) are created, stored, and managed in the `social` schema. The Social service is the source of truth for platform connections.

**Clients service:** The `clients` schema previously had a `PlatformConnection` model for `Client.connectedPlatforms`. This is **legacy and unused**—connections are never written by the Clients service. The usage endpoint (`GET /internal/agency/:agencyId/usage`) previously counted `_count.connectedPlatforms` from Clients; this always returned 0. The Clients service now fetches connection counts from Social via `GET /internal/agency/:agencyId/connection-counts` and merges them into usage.

## Consequences

- Single source of truth for OAuth connections
- No sync required between services
- Usage dashboard shows accurate connection counts
- Clients schema can deprecate `PlatformConnection` in a future migration (breaking change; requires coordination)
