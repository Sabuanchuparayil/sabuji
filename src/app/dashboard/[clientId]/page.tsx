import { redirect } from 'next/navigation';
import { legacyTabToWorkspacePath } from '@/lib/client-workspace-routes';

/** Default brand workspace entry; preserves legacy `?tab=` query redirects. */
export default async function ClientDetailIndexPage({
  params,
  searchParams,
}: {
  params: Promise<{ clientId: string }>;
  searchParams: Promise<{
    tab?: string;
    section?: string;
    highlight?: string;
    connected?: string;
    error?: string;
    generate?: string;
  }>;
}) {
  const { clientId } = await params;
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
