import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { PortalTourTrigger } from "@/components/tours/PortalTourTrigger";

export default async function PortalClientLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ clientId: string }>;
}) {
  const { clientId } = await params;
  const session = await getSession();
  const stakeholderClients = (session as { stakeholderClients?: { clientId: string; role: string }[] })?.stakeholderClients ?? [];
  const membership = stakeholderClients.find((s) => s.clientId === clientId);

  if (!session?.user?.email || !membership) {
    redirect("/portal");
  }

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { businessName: true },
  });
  if (!client) redirect("/portal");

  const isAdmin = membership.role === "CLIENT_ADMIN";

  return (
    <div className="flex flex-col h-full">
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center gap-6">
        <Link href="/portal" className="text-slate-500 hover:text-slate-700 font-medium">
          ← Clients
        </Link>
        <h1 className="text-xl font-semibold text-slate-900">{client.businessName}</h1>
        <span className="text-sm text-slate-500 capitalize">{membership.role.replace("CLIENT_", "").toLowerCase()}</span>
        <div className="ml-auto">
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
          Shared with you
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
  );
}
