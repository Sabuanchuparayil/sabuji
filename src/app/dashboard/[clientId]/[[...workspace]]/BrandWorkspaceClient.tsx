'use client';

import { ClientWorkspacePage } from '@/components/dashboard/ClientWorkspacePage';

export default function BrandWorkspaceClient({
  workspace,
}: {
  workspace: string[];
}) {
  return <ClientWorkspacePage workspace={workspace} />;
}
