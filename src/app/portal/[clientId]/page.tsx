import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import Link from "next/link";
import { portalFetch } from "@/lib/portal-api";

type OverviewRes = { client: { id: string; businessName: string }; requirements: { requirementsText?: string | null; timeline?: string | null; preferredChannels?: string[] } | null; socialHandles: unknown[]; brandAssets: unknown[] };

export default async function PortalClientDashboard({
  params,
}: {
  params: Promise<{ clientId: string }>;
}) {
  const { clientId } = await params;
  const session = await getSession();
  if (!session?.user?.email) redirect("/portal");

  let data: OverviewRes | null = null;
  let loadError = false;
  try {
    data = await portalFetch<OverviewRes>(`/clients/${clientId}/overview`);
  } catch {
    loadError = true;
  }

  if (loadError || !data?.client) {
    return (
      <div className="max-w-2xl">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
          <h2 className="text-lg font-semibold text-red-800 mb-2">Unable to load overview</h2>
          <p className="text-sm text-red-600 mb-4">
            We couldn&apos;t fetch your brand data. This may be a temporary issue — please try again.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link
              href={`/portal/${clientId}`}
              className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-colors"
            >
              Retry
            </Link>
            <Link
              href="/portal"
              className="px-4 py-2 bg-white text-slate-700 rounded-lg text-sm font-medium border border-slate-300 hover:bg-slate-50 transition-colors"
            >
              Back to brands
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { client, requirements, socialHandles, brandAssets } = data;

  const items = [
    { label: "Project Brief", filled: !!requirements?.requirementsText || (!!requirements && (!!requirements.timeline || (requirements.preferredChannels?.length ?? 0) > 0)), href: `/portal/${clientId}/requirements` },
    { label: "Connected Channels", filled: socialHandles.length > 0, href: `/portal/${clientId}/social-handles` },
    { label: "Brand Vault", filled: brandAssets.length > 0, href: `/portal/${clientId}/brand-assets` },
  ];

  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-slate-900 mb-1">{client.businessName}</h2>
      <p className="text-slate-600 mb-6">Complete your profile so we can deliver the best strategy and content.</p>
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} className="flex items-center justify-between p-4 bg-white rounded-xl border border-slate-200 hover:border-indigo-300 shadow-sm transition-colors">
              <span className="font-medium text-slate-900">{item.label}</span>
              <span className={item.filled ? "text-emerald-600 text-sm font-medium" : "text-slate-400 text-sm"}>
                {item.filled ? "Done" : "Not started"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
