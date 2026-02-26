import { redirect } from 'next/navigation';

/**
 * Redirect legacy /onboarding/new-client to /dashboard/clients/new.
 * Add New Brand now lives under dashboard to avoid session/cookie issues
 * when crossing layout boundaries.
 */
export default async function OnboardingNewClientRedirect({
  searchParams,
}: {
  searchParams: Promise<{ clientId?: string }>;
}) {
  const params = await searchParams;
  const clientId = params.clientId;
  const url = clientId
    ? `/dashboard/clients/new?clientId=${encodeURIComponent(clientId)}`
    : '/dashboard/clients/new';
  redirect(url);
}
