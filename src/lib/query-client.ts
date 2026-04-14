import { QueryClient } from '@tanstack/react-query';

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        retry: 2,
        refetchOnWindowFocus: true,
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
};
