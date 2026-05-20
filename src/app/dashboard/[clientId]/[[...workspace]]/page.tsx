import { redirect } from 'next/navigation';
import { legacyTabToWorkspacePath } from '@/lib/client-workspace-routes';
import BrandWorkspaceClient from './BrandWorkspaceClient';

/**
 * Catch-all route for brand workspace pages.
 *
 * When `workspace` segments are empty (bare `/dashboard/[clientId]`), this
 * server component handles legacy `?tab=` redirects and defaults to `/pulse`.
 * Otherwise it delegates to the client-side workspace component.
 */
export default async function BrandWorkspaceRoutePage({
  params,
  searchParams,
}: {
  params: Promise<{ clientId: string; workspace?: string[] }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { clientId, workspace } = await params;

  if (!workspace || workspace.length === 0) {
    const sp = await searchParams;
    const tab = sp.tab ?? sp.section;
    if (tab) {
      const path = legacyTabToWorkspacePath(clientId, tab);
      if (path) {
        const q = new URLSearchParams();
        if (sp.highlight) q.set('highlight', sp.highlight);
        if (sp.connected) q.set('connected', sp.connected);
        if (sp.error) q.set('error', sp.error);
        if (sp.generate) q.set('generate', sp.generate);
        const qs = q.toString();
        redirect(qs ? `${path}?${qs}` : path);
      }
    }
    redirect(`/dashboard/${encodeURIComponent(clientId)}/pulse`);
  }

  return <BrandWorkspaceClient workspace={workspace} />;
}
