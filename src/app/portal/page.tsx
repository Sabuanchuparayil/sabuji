import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import Link from "next/link";
import { portalFetchWithStatus } from "@/lib/portal-api";

type ClientItem = { id: string; businessName: string; lifecycleStatus?: string };

export default async function PortalPage() {
  const session = await getSession();
  if (!session?.user?.email) redirect("/portal/login");

  const probe = await portalFetchWithStatus<ClientItem[]>("/clients");
  if (probe.status === 403) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="text-center max-w-md p-8 bg-white rounded-2xl border border-slate-200 shadow-sm">
          <h1 className="text-xl font-semibold text-slate-900 mb-2">Brand portal unavailable</h1>
          <p className="text-slate-600">
            Your partner&apos;s plan does not include the client Brand Portal. Contact your growth partner for access options.
          </p>
        </div>
      </div>
    );
  }
  if (!probe.ok || !probe.data) redirect("/portal/login");
  const clients = probe.data;
  if (clients.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="text-center max-w-md p-8 bg-white rounded-2xl border border-slate-200 shadow-sm">
          <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mb-2">Waiting for access</h1>
          <p className="text-slate-600 text-sm">
            Your growth partner hasn&apos;t added any brands to your portal yet. You&apos;ll receive an email notification when your brand is ready for review.
          </p>
        </div>
      </div>
    );
  }

  if (clients.length === 1) {
    redirect(`/portal/${clients[0].id}`);
  }

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-4">Select a brand</h1>
      <ul className="space-y-2">
        {clients.map((c) => (
          <li key={c.id}>
            <Link
              href={`/portal/${c.id}`}
              className="flex items-center justify-between gap-3 p-4 bg-white rounded-lg border border-gray-200 hover:border-blue-500 hover:bg-blue-50/50"
            >
              <span>{c.businessName}</span>
              {c.lifecycleStatus === "archived" && (
                <span className="text-xs font-medium text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full shrink-0">Archived</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
