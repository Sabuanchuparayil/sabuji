'use client';

import { use } from 'react';
import { ClientWorkspacePage } from '@/components/dashboard/ClientWorkspacePage';

export default function BrandWorkspaceRoutePage({
  params,
}: {
  params: Promise<{ clientId: string; workspace?: string[] }>;
}) {
  const { workspace } = use(params);
  return <ClientWorkspacePage workspace={workspace} />;
}
