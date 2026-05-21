# Activation Checklist Fix

## Problem

After connecting a Facebook page in the Channels section, the activation checklist at the top of the Brands section still showed "Connect a channel" as not completed.

## Root Cause

The `ActivationChecklist` component was checking `client.connectedPlatforms?.length` to determine if any channels were connected. However, according to [ADR_001_PLATFORM_CONNECTION_OWNERSHIP.md](./docs/ADR_001_PLATFORM_CONNECTION_OWNERSHIP.md):

> **Clients service:** The `clients` schema previously had a `PlatformConnection` model for `Client.connectedPlatforms`. This is **legacy and unused**—connections are never written by the Clients service.

**The Social service owns all platform connections**, not the Clients service. When a user connects a Facebook page, Instagram account, or any other social platform:

1. The connection is stored in the `social` database schema via the Social service
2. The `client.connectedPlatforms` field in the Clients database is **never updated** (it's legacy)
3. The activation checklist was checking the wrong data source

## Solution

Updated `src/components/dashboard/ActivationChecklist.tsx` to:

1. **Added a React Query hook** to fetch actual social connections from the Social service:
   ```typescript
   const { data: socialConnections = [] } = useQuery<Array<{ id: string; platform: string }>>({
     queryKey: queryKeys.socialConnections(clientId),
     queryFn: async () => {
       const r = await apiFetch(`/api/social/connections?clientId=${encodeURIComponent(clientId)}`);
       if (!r.ok) return [];
       const data = await r.json();
       return Array.isArray(data) ? data : [];
     },
     retry: 1,
   });
   ```

2. **Changed the channel check** from:
   ```typescript
   const connected = client.connectedPlatforms?.length ?? 0;
   ```
   
   To:
   ```typescript
   const connected = socialConnections.length;
   ```

3. **Updated the `useMemo` dependency array** to include `socialConnections` so the checklist re-renders when connections change.

## How It Works Now

1. User navigates to the Channels section and connects a Facebook page
2. The connection is saved to the Social service database
3. When the user returns to the Brands section, the `ActivationChecklist` component:
   - Fetches the latest social connections from `/api/social/connections`
   - Counts the number of connections
   - Updates the "Connect a channel" step to show as completed if `socialConnections.length > 0`

## Automatic Updates

The checklist will automatically update because:

- React Query caches the `socialConnections` data with the key `['social-connections', clientId]`
- The `ConnectionsTab` (where users connect channels) invalidates this query after successful connections
- When the user navigates back to the main Brands view, React Query refetches the data and the checklist updates

## Testing

To verify the fix:

1. Open a brand that has no connected channels
2. Verify the activation checklist shows "Connect a channel" as not completed (no green checkmark)
3. Navigate to the Channels section (top of page or via checklist link)
4. Connect a Facebook page (or any other platform)
5. Navigate back to the Overview section
6. The "Connect a channel" step should now show as completed (green checkmark)

## Files Changed

- `src/components/dashboard/ActivationChecklist.tsx` - Updated to fetch and check actual social connections from the Social service instead of legacy `connectedPlatforms` field

## Related Documentation

- [ADR_001_PLATFORM_CONNECTION_OWNERSHIP.md](./docs/ADR_001_PLATFORM_CONNECTION_OWNERSHIP.md) - Architecture decision record explaining that Social service owns all platform connections
- `src/components/dashboard/ConnectionsTab.tsx` - The component where users connect social channels
