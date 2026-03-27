import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import Link from "next/link";
import { portalFetch } from "@/lib/portal-api";
import { PortalTourTrigger } from "@/components/tours/PortalTourTrigger";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { PortalLiveRefresh } from "@/components/portal/PortalLiveRefresh";
import type { PortalBrandingPayload } from "@/components/portal/PortalShell";

type OverviewRes = {
  client: { id: string; businessName: string; lifecycleStatus?: string };
  requirements: unknown;
  socialHandles: unknown[];
  brandAssets: unknown[];
  role: string;
  portalBranding?: PortalBrandingPayload;
};

export default async function PortalClientLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ clientId: string }>;
}) {
  const { clientId } = await params;
  const session = await getSession();
  // If no session in this request, send to /portal (avoids false sign-out when RSC
  // segment doesn't include cookie).
  if (!session?.user?.email) redirect("/portal");

  let data: OverviewRes;
  try {
    data = await portalFetch<OverviewRes>(`/clients/${clientId}/overview`);
  } catch {
    redirect("/portal");
  }
  const { client, role, portalBranding } = data;
  if (!client) redirect("/portal");
  const isAdmin = role === "CLIENT_ADMIN";

  const isArchived = client.lifecycleStatus === "archived";
  const accent = portalBranding?.primaryColor?.trim();

  return (
    <>
      <PortalLiveRefresh clientId={clientId} />
    <div className="flex flex-col h-full">
      {isArchived && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-950 text-sm px-6 py-2.5">
          This brand is <strong>archived</strong> by your partner (inactive). You can still view shared materials; ask your partner to restore the brand for active work.
        </div>
      )}
      <div
        className="bg-white border-b border-slate-200 px-6 py-4 flex items-center gap-6"
        style={
          accent
            ? { borderBottomWidth: 2, borderBottomColor: accent }
            : undefined
        }
      >
        <Link href="/portal" className="text-slate-500 hover:text-slate-700 font-medium">
          ← Clients
        </Link>
        <h1 className="text-xl font-semibold text-slate-900">{client.businessName}</h1>
        <span className="text-sm text-slate-500 capitalize">{role.replace("CLIENT_", "").toLowerCase()}</span>
        <div className="ml-auto flex items-center gap-2">
          <NotificationBell />
          <PortalTourTrigger />
        </div>
      </div>
      <nav className="bg-white border-b border-slate-200 px-6 flex gap-1">
        <Link href={`/portal/${clientId}`} className="py-3 px-2 text-sm font-medium text-slate-600 hover:text-slate-900 border-b-2 border-transparent hover:border-slate-300 rounded-t-lg" data-tour="portal-dashboard">
          Dashboard
        </Link>
        <Link href={`/portal/${clientId}/requirements`} className="py-3 px-2 text-sm font-medium text-slate-600 hover:text-slate-900 border-b-2 border-transparent hover:border-slate-300 rounded-t-lg" data-tour="portal-requirements">
          Requirements
        </Link>
        <Link href={`/portal/${clientId}/social-handles`} className="py-3 px-2 text-sm font-medium text-slate-600 hover:text-slate-900 border-b-2 border-transparent hover:border-slate-300 rounded-t-lg" data-tour="portal-social">
          Social handles
        </Link>
        <Link href={`/portal/${clientId}/brand-assets`} className="py-3 px-2 text-sm font-medium text-slate-600 hover:text-slate-900 border-b-2 border-transparent hover:border-slate-300 rounded-t-lg" data-tour="portal-brand">
          Brand & assets
        </Link>
        <Link href={`/portal/${clientId}/shared`} className="py-3 px-2 text-sm font-medium text-slate-600 hover:text-slate-900 border-b-2 border-transparent hover:border-slate-300 rounded-t-lg" data-tour="portal-shared">
          Strategy & shared
        </Link>
        {isAdmin && (
          <Link href={`/portal/${clientId}/approvals`} className="py-3 px-2 text-sm font-medium text-slate-600 hover:text-slate-900 border-b-2 border-transparent hover:border-slate-300 rounded-t-lg" data-tour="portal-approvals">
            Approvals
          </Link>
        )}
        {isAdmin && (
          <Link href={`/portal/${clientId}/stakeholders`} className="py-3 px-2 text-sm font-medium text-slate-600 hover:text-slate-900 border-b-2 border-transparent hover:border-slate-300 rounded-t-lg" data-tour="portal-stakeholders">
            Stakeholders
          </Link>
        )}
      </nav>
      <div className="flex-1 p-6 bg-slate-50/50">{children}</div>
    </div>
    </>
  );
}
