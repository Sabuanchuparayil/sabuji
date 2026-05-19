import { Suspense } from 'react';
import { LegacyTabRedirect } from '@/components/dashboard/LegacyTabRedirect';

export default async function ClientWorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ clientId: string }>;
}) {
  const { clientId } = await params;
  return (
    <>
      <Suspense fallback={null}>
        <LegacyTabRedirect clientId={clientId} />
      </Suspense>
      {children}
    </>
  );
}
