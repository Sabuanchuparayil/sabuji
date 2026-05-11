"use client";

import type { Dispatch, SetStateAction } from "react";
import Link from "next/link";
import { AnalysisTab } from "@/components/dashboard/AnalysisTab";
import { CompetitiveLandscapeSection } from "@/components/dashboard/CompetitiveLandscapeSection";
import type { Client } from "@/types/client-detail";
import type { PulseSuggestState } from "@/components/dashboard/PulseReportSection";

type Props = {
  clientId: string;
  client: Client;
  canEdit: boolean;
  competitorCardExpanded: Set<number>;
  toggleCompetitorCard: (idx: number) => void;
  suggestState: PulseSuggestState;
  setSuggestState: Dispatch<SetStateAction<PulseSuggestState>>;
  refetchClient: () => void;
  handleRunPulse: () => void | Promise<void>;
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  subTab: string;
  setSubTab: (t: string) => void;
};

export function CompetitorSectionTab({
  clientId,
  client,
  canEdit,
  competitorCardExpanded,
  toggleCompetitorCard,
  suggestState,
  setSuggestState,
  refetchClient,
  handleRunPulse,
  apiFetch,
  subTab,
  setSubTab,
}: Props) {
  const tab = subTab === "competitor-crawls" ? "crawls" : "landscape";
  const hasPulseCompetitors =
    (client.pulseReport?.competitorAnalysis?.length ?? 0) > 0;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-gradient-to-br from-slate-50 to-indigo-50/40 dark:from-slate-950 dark:to-slate-900/60 p-5 sm:p-6">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Competitor intelligence</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-3xl">
          Compare your brand to competitors using Pulse scan benchmarks (SEO, social signals, tech stack) and run
          on-demand website crawls for deeper SEO analysis. Add competitor URLs in{" "}
          <Link href={`/dashboard/${clientId}/edit`} className="text-indigo-600 font-medium hover:underline">
            Edit profile
          </Link>
          , then run a{" "}
          <button type="button" onClick={() => void handleRunPulse()} className="text-indigo-600 font-medium hover:underline">
            Pulse Check
          </button>{" "}
          to refresh benchmarks.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab("competitor-landscape")}
          className={`px-4 py-2 text-sm font-medium rounded-xl transition-colors ${
            tab === "landscape" ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700"
          }`}
        >
          Pulse benchmarks
        </button>
        <button
          type="button"
          onClick={() => setSubTab("competitor-crawls")}
          className={`px-4 py-2 text-sm font-medium rounded-xl transition-colors ${
            tab === "crawls" ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700"
          }`}
        >
          Website &amp; SEO tools
        </button>
      </div>

      {tab === "landscape" && (
        <div className="space-y-4">
          {!client.pulseReport && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-900">
              Run a Pulse Check to load competitive benchmarks for this brand.
            </div>
          )}
          {client.pulseReport && !hasPulseCompetitors && (
            <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl p-4 text-sm text-slate-700 dark:text-slate-300">
              No competitor sites were analyzed in the last Pulse run. Add competitor URLs in your brand profile and
              re-run Pulse, or use <strong>Website &amp; SEO tools</strong> to crawl competitor pages directly.
            </div>
          )}
          {client.pulseReport && (
            <CompetitiveLandscapeSection
              clientId={clientId}
              competitorAnalysis={Array.isArray(client.pulseReport.competitorAnalysis) ? client.pulseReport.competitorAnalysis : []}
              breakdown={{
                ...(client.pulseReport.breakdown ?? {}),
                ...(client.presenceBreakdown ?? {}),
              } as Record<string, number>}
              totalFollowers={client.pulseReport.totalFollowers}
              siteAnalyses={client.siteAnalyses}
              socialHandles={client.socialHandles}
              marketClient={{
                businessLocation: client.businessLocation,
                targetGeographies: client.targetGeographies ?? undefined,
              }}
              canEdit={canEdit}
              competitorCardExpanded={competitorCardExpanded}
              toggleCompetitorCard={toggleCompetitorCard}
              suggestState={suggestState}
              setSuggestState={setSuggestState}
              onRefresh={refetchClient}
              onRunPulse={handleRunPulse}
              apiFetch={apiFetch}
              savedCompetitorUrls={client.competitorWebsites}
            />
          )}
        </div>
      )}

      {tab === "crawls" && (
        <AnalysisTab
          clientId={clientId}
          clientWebsiteUrl={client.websiteUrl}
          competitorWebsites={client.competitorWebsites}
          canEdit={canEdit}
        />
      )}
    </div>
  );
}
