import type { Metadata } from "next";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";
import { PulseTeaserView } from "./PulseTeaserView";
import type { PulseTeaserData } from "../../teaser-types";

async function fetchTeaser(clientId: string): Promise<PulseTeaserData | null> {
  const clientsBase =
    process.env.CLIENTS_SERVICE_URL ?? process.env.NEXT_PUBLIC_CLIENTS_SERVICE_URL;
  if (!clientsBase) return null;
  try {
    const res = await fetch(
      `${clientsBase}/public/pulse/${encodeURIComponent(clientId)}/teaser`,
      { next: { revalidate: 300 } },
    );
    if (!res.ok) return null;
    return (await res.json()) as PulseTeaserData;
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
    return { title: "Pulse Report" };
  }
  const title = `${data.businessName} — Pulse Score ${data.presenceScore}/100`;
  const description = `${data.businessName} scored ${data.presenceScore}/100 on their digital presence Pulse Check. ${data.strengthCount} strengths found, ${data.gapCount} gaps identified.`;
  const ogImage = `${CANONICAL_SITE_ORIGIN}/og-pulse.png`;
  return {
    title,
    description,
    alternates: { canonical: `${CANONICAL_SITE_ORIGIN}/pulse/${clientId}` },
    openGraph: {
      title,
      description,
      url: `${CANONICAL_SITE_ORIGIN}/pulse/${clientId}`,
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

export default async function PulseTeaserPage({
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
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-white mb-2">Report not available</h1>
          <p className="text-sm text-slate-400 mb-6">
            This Pulse Report is no longer available or hasn&apos;t been generated yet.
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

  return <PulseTeaserView data={data} />;
}
