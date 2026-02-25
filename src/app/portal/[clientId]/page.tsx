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

  let data: OverviewRes;
  try {
    data = await portalFetch<OverviewRes>(`/clients/${clientId}/overview`);
  } catch {
    redirect("/portal");
  }
  const { client, requirements, socialHandles, brandAssets } = data;
  if (!client) redirect("/portal");

  const items = [
    { label: "Project Brief", filled: !!requirements?.requirementsText || (!!requirements && (!!requirements.timeline || (requirements.preferredChannels?.length ?? 0) > 0)), href: `/portal/${clientId}/requirements` },
    { label: "Connected Channels", filled: socialHandles.length > 0, href: `/portal/${clientId}/social-handles` },
    { label: "Brand Vault", filled: brandAssets.length > 0, href: `/portal/${clientId}/brand-assets` },
  ];

  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-slate-900 mb-4">Overview</h2>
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
