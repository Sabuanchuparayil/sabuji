import type { Metadata } from "next";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";
import { StrategyTeaserView } from "./StrategyTeaserView";
import type { StrategyTeaserData } from "../../teaser-types";

async function fetchTeaser(clientId: string): Promise<StrategyTeaserData | null> {
  const clientsBase =
    process.env.CLIENTS_SERVICE_URL ?? process.env.NEXT_PUBLIC_CLIENTS_SERVICE_URL;
  if (!clientsBase) return null;
  try {
    const res = await fetch(
      `${clientsBase}/public/strategy/${encodeURIComponent(clientId)}/teaser`,
      { next: { revalidate: 300 } },
    );
    if (!res.ok) return null;
    return (await res.json()) as StrategyTeaserData;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ clientId: string }>;
}): Promise<Metadata> {
  const { clientId } = await params;
  const data = await fetchTeaser(clientId);
  if (!data) {
    return { title: "Marketing Strategy" };
  }
  const title = `${data.businessName} — ${data.strategyTitle}`;
  const description = data.executiveSummary
    ? data.executiveSummary.slice(0, 160) + (data.executiveSummary.length > 160 ? "…" : "")
    : `90-Day Marketing Strategy for ${data.businessName} covering ${data.platformCount} platforms with ${data.contentPillarCount} content pillars.`;
  const ogImage = `${CANONICAL_SITE_ORIGIN}/og-strategy.png`;
  return {
    title,
    description,
    alternates: { canonical: `${CANONICAL_SITE_ORIGIN}/strategy/${clientId}` },
    openGraph: {
      title,
      description,
      url: `${CANONICAL_SITE_ORIGIN}/strategy/${clientId}`,
      type: "article",
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function StrategyTeaserPage({
  params,
}: {
  params: Promise<{ clientId: string }>;
}) {
  const { clientId } = await params;
  const data = await fetchTeaser(clientId);

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-slate-900 to-slate-800">
        <div className="text-center max-w-md px-6">
          <div className="w-16 h-16 mx-auto mb-6 rounded-2xl bg-slate-700 flex items-center justify-center">
            <svg className="w-8 h-8 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-white mb-2">Strategy not available</h1>
          <p className="text-sm text-slate-400 mb-6">
            This strategy is no longer available or hasn&apos;t been generated yet.
          </p>
          <a
            href="/pulse-scan"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-500 transition-colors"
          >
            Run your own Pulse Scan
          </a>
        </div>
      </div>
    );
  }

  return <StrategyTeaserView data={data} />;
}
