import { QueryClient } from '@tanstack/react-query';

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Stay fresh for 2 min so re-mounts (tab switches, navigations) don't
        // refire identical network calls. Heavy AI/pulse responses don't change
        // often and the user can always invalidate explicitly via mutations.
        staleTime: 2 * 60_000,
        gcTime: 10 * 60_000,
        retry: 1,
        // Refetching on every focus thrashes the BFF and visibly stalls
        // navigation. We rely on explicit invalidation after mutations.
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
      },
    },
  });
}

export const queryKeys = {
  client: (id: string) => ['client', id] as const,
  clientsList: (includeArchived: boolean) => ['clients-list', includeArchived] as const,
  authSession: () => ['auth-session'] as const,
  pulseSupplement: (clientId: string) => ['pulse-supplement', clientId] as const,
  notificationUnread: () => ['notifications', 'unread-count'] as const,
  notificationsList: () => ['notifications', 'list'] as const,
  notificationsHistory: (limit: number) => ['notifications', 'history', limit] as const,
  brandAssets: (clientId: string) => ['brand-assets', clientId] as const,
  /** Approved brand assets flagged "default creative" — for content picker hints */
  brandAssetDefaults: (clientId: string) => ['brand-asset-defaults', clientId] as const,
  socialConnections: (clientId: string) => ['social-connections', clientId] as const,
  /** Which OAuth platforms are wired on social-service for this deployment */
  socialPlatformConfig: () => ['social-platform-config'] as const,
  approvals: (clientId: string) => ['approvals', clientId] as const,
  adsCampaigns: (clientId: string) => ['ads-campaigns', clientId] as const,
  brandVoice: (clientId: string) => ['brand-voice', clientId] as const,
  stakeholders: (clientId: string) => ['stakeholders', clientId] as const,
  campaignRequirements: (clientId: string) => ['campaign-requirements', clientId] as const,
  creatives: (clientId: string) => ['creatives', clientId] as const,
  creativeShares: (clientId: string) => ['creative-shares', clientId] as const,
  creativeTemplates: (clientId: string) => ['creative-templates', clientId] as const,
  agencyMe: () => ['agency-me'] as const,
};
