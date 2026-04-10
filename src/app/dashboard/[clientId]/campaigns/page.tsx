'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** Canonical URL is `/dashboard/[clientId]?tab=campaigns` (Channels → Campaigns). */
export default function ClientCampaignsRedirectPage() {
  const params = useParams();
  const router = useRouter();
  const clientId = params.clientId as string;

  useEffect(() => {
    router.replace(`/dashboard/${clientId}?tab=campaigns`);
  }, [clientId, router]);

  return (
    <div className="min-h-[40vh] flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
      Opening Campaigns…
    </div>
  );
}
