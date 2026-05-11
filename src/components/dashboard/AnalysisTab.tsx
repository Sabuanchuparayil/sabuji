"use client";

import { useEffect, useState } from "react";
import { notify } from "@/lib/notify";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { messageFromApi, toastApiError } from "@/lib/errors";
import { EmptyState } from "@/components/ui/EmptyState";

interface SeoNotes {
  hasTitle?: boolean;
  hasMetaDesc?: boolean;
  titleLength?: number;
  metaLength?: number;
  hasOgImage?: boolean;
  headings?: { h1: string[]; h2: string[]; h3: string[] };
  hasMultipleH1?: boolean;
  images?: { total: number; withAlt: number; withoutAlt: number };
  links?: { internal: number; external: number };
  hasCanonical?: boolean;
  hasViewport?: boolean;
  hasRobotsMeta?: boolean;
  hasSchemaOrg?: boolean;
  wordCount?: number;
  ogTags?: { title: boolean; description: boolean; image: boolean; type: boolean; url: boolean };
  twitterCard?: boolean;
}

interface SiteAnalysis {
  id: string;
  url: string;
  type: string;
  title: string | null;
  metaDescription: string | null;
  ogImage: string | null;
  statusCode: number | null;
  seoScore: number | null;
  seoNotes: SeoNotes | null;
  crawledAt: string;
}

interface SiteCrawlResult {
  pagesAudited: number;
  averageSeoScore: number;
  issues: string[];
  pages: Array<{ url: string; seoScore: number; title: string | null }>;
}

interface AnalysisTabProps {
  clientId: string;
  clientWebsiteUrl?: string | null;
  competitorWebsites?: string[];
  canEdit?: boolean;
}

function ScoreBadge({ score }: { score: number }) {
  const color = score >= 70 ? "bg-green-100 text-green-800" : score >= 40 ? "bg-yellow-100 text-yellow-800" : "bg-red-100 text-red-800";
  return <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${color}`}>{score}/100</span>;
}

function CheckItem({ label, passed }: { label: string; passed: boolean }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className={passed ? "text-green-600" : "text-red-500"}>{passed ? "✓" : "✗"}</span>
      <span className={passed ? "text-gray-700 dark:text-slate-300" : "text-red-700"}>{label}</span>
    </div>
  );
}

function DeepAuditDetails({ notes }: { notes: SeoNotes }) {
  const headings = notes.headings;
  if (!headings) return null;

  const h1 = headings.h1 ?? [];
  const h2 = headings.h2 ?? [];
  const h3 = headings.h3 ?? [];
  const images = notes.images;
  const links = notes.links;

  const altPct = images && images.total > 0
    ? Math.round((images.withAlt / images.total) * 100)
    : null;

  return (
    <div className="mt-3 space-y-3 border-t border-gray-100 dark:border-slate-800 pt-3">
      <div>
        <h5 className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wide mb-1">Heading structure</h5>
        <div className="text-sm text-gray-700 dark:text-slate-300 space-y-0.5">
          {h1.length === 0 && <p className="text-red-600 text-xs">⚠ No H1 tag found</p>}
          {notes.hasMultipleH1 && <p className="text-amber-600 text-xs">⚠ Multiple H1 tags ({h1.length})</p>}
          {h1.length === 1 && <p className="text-green-700 text-xs">H1: {h1[0]}</p>}
          <p className="text-xs text-gray-500 dark:text-slate-400">
            H2: {h2.length} · H3: {h3.length}
          </p>
        </div>
      </div>

      {images && (
      <div>
        <h5 className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wide mb-1">Image accessibility</h5>
        <div className="text-sm text-gray-700 dark:text-slate-300">
          {images.total === 0 ? (
            <p className="text-xs text-gray-500 dark:text-slate-400">No images found</p>
          ) : (
            <>
              <p className="text-xs">{images.total} images — {images.withAlt} with alt, {images.withoutAlt} without</p>
              {altPct != null && (
              <>
              <div className="mt-1 w-full bg-gray-200 dark:bg-slate-700 rounded-full h-1.5">
                <div className={`h-1.5 rounded-full ${altPct >= 80 ? "bg-green-500" : altPct >= 50 ? "bg-yellow-500" : "bg-red-500"}`} style={{ width: `${altPct}%` }} />
              </div>
              <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">{altPct}% alt text coverage</p>
              </>
              )}
            </>
          )}
        </div>
      </div>
      )}

      {links && (
      <div>
        <h5 className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wide mb-1">Links</h5>
        <p className="text-xs text-gray-700 dark:text-slate-300">Internal: {links.internal} · External: {links.external}</p>
      </div>
      )}

      <div>
        <h5 className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wide mb-1">Content</h5>
        <p className="text-xs text-gray-700 dark:text-slate-300">
          {(notes.wordCount ?? 0) < 100 ? (
            <span className="text-red-600">⚠ Thin content: {notes.wordCount ?? 0} words</span>
          ) : (
            <span>{notes.wordCount ?? 0} words</span>
          )}
        </p>
      </div>

      <div>
        <h5 className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wide mb-1">Technical SEO</h5>
        <div className="grid grid-cols-2 gap-x-4 gap-y-0.5">
          <CheckItem label="Canonical URL" passed={!!notes.hasCanonical} />
          <CheckItem label="Viewport meta" passed={!!notes.hasViewport} />
          <CheckItem label="Robots meta" passed={!!notes.hasRobotsMeta} />
          <CheckItem label="Schema.org" passed={!!notes.hasSchemaOrg} />
          <CheckItem label="Twitter card" passed={!!notes.twitterCard} />
          <CheckItem label="OG image" passed={!!notes.hasOgImage} />
        </div>
      </div>

      {notes.ogTags && (
        <div>
          <h5 className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wide mb-1">Open Graph tags</h5>
          <div className="grid grid-cols-3 gap-x-4 gap-y-0.5">
            <CheckItem label="og:title" passed={notes.ogTags.title} />
            <CheckItem label="og:description" passed={notes.ogTags.description} />
            <CheckItem label="og:image" passed={notes.ogTags.image} />
            <CheckItem label="og:type" passed={notes.ogTags.type} />
            <CheckItem label="og:url" passed={notes.ogTags.url} />
          </div>
        </div>
      )}
    </div>
  );
}

export function AnalysisTab({ clientId, clientWebsiteUrl, competitorWebsites = [], canEdit = true }: AnalysisTabProps) {
  const apiFetch = useDashboardFetch();
  const [list, setList] = useState<SiteAnalysis[]>([]);
  const [loading, setLoading] = useState(true);
  const [crawlUrl, setCrawlUrl] = useState("");
  const [crawlType, setCrawlType] = useState<"client" | "competitor">("competitor");
  const [crawling, setCrawling] = useState(false);
  const [deepCrawling, setDeepCrawling] = useState(false);
  const [siteCrawling, setSiteCrawling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [siteCrawlResult, setSiteCrawlResult] = useState<SiteCrawlResult | null>(null);
  const [siteCrawlMaxPages, setSiteCrawlMaxPages] = useState(5);

  const fetchList = () => {
    apiFetch(`/api/clients/${clientId}/analysis`)
      .then(async (r) => {
        if (!r.ok) { toastApiError(r.status, (await r.json().catch(() => ({}))).error); return []; }
        return r.json();
      })
      .then((data) => setList(Array.isArray(data) ? data : []))
      .catch(() => { notify.error('Network error loading analyses'); setList([]); })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchList();
  }, [clientId, apiFetch]);

  const runCrawl = async (url: string, type: "client" | "competitor") => {
    setCrawling(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/analysis/crawl`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), type }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(messageFromApi(res.status, data?.error));
        return;
      }
      setCrawlUrl("");
      fetchList();
    } finally {
      setCrawling(false);
    }
  };

  const runDeepCrawl = async (url: string, type: "client" | "competitor") => {
    setDeepCrawling(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/analysis/deep-crawl`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), type }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(messageFromApi(res.status, data?.error));
        return;
      }
      setCrawlUrl("");
      fetchList();
    } finally {
      setDeepCrawling(false);
    }
  };

  const runSiteCrawl = async (url: string) => {
    setSiteCrawling(true);
    setError(null);
    setSiteCrawlResult(null);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/analysis/site-crawl`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), maxPages: siteCrawlMaxPages }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(messageFromApi(res.status, data?.error));
        return;
      }
      const crawlData = data as SiteCrawlResult;
      setSiteCrawlResult({
        ...crawlData,
        pages: Array.isArray(crawlData.pages) ? crawlData.pages : [],
        issues: Array.isArray(crawlData.issues) ? crawlData.issues : [],
        averageSeoScore: crawlData.averageSeoScore ?? 0,
      });
      setCrawlUrl("");
      fetchList();
    } finally {
      setSiteCrawling(false);
    }
  };

  const suggestedUrls: { url: string; type: "client" | "competitor" }[] = [];
  if (clientWebsiteUrl?.trim()) suggestedUrls.push({ url: clientWebsiteUrl.trim(), type: "client" });
  competitorWebsites.forEach((u) => {
    const trimmed = String(u).trim();
    if (trimmed && !suggestedUrls.some((s) => s.url === trimmed)) suggestedUrls.push({ url: trimmed, type: "competitor" });
  });

  const busy = crawling || deepCrawling || siteCrawling;

  if (loading) return <div className="text-gray-500 dark:text-slate-400">Loading…</div>;

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-slate-100 mb-2">Website & competitor analysis</h2>
        <p className="text-gray-600 dark:text-slate-400 mb-4">
          Crawl client or competitor URLs to capture SEO data. Use <strong>Analyze</strong> for a quick check, <strong>Deep Audit</strong> for a comprehensive single-page audit, or <strong>Site Crawl</strong> to discover and audit multiple pages.
        </p>
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {error}
          </div>
        )}
        {canEdit && (
          <>
            <div className="flex flex-wrap gap-2 items-center">
              <input
                type="url"
                value={crawlUrl}
                onChange={(e) => setCrawlUrl(e.target.value)}
                placeholder="https://yourwebsite.com"
                className="px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 min-w-[280px] bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500"
              />
              <select
                value={crawlType}
                onChange={(e) => setCrawlType(e.target.value as "client" | "competitor")}
                className="px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
              >
                <option value="client">Brand site</option>
                <option value="competitor">Competitor</option>
              </select>
              <button
                type="button"
                onClick={() => crawlUrl.trim() && runCrawl(crawlUrl, crawlType)}
                disabled={!crawlUrl.trim() || busy}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {crawling ? "Analyzing…" : "Analyze"}
              </button>
              <button
                type="button"
                onClick={() => crawlUrl.trim() && runDeepCrawl(crawlUrl, crawlType)}
                disabled={!crawlUrl.trim() || busy}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
              >
                {deepCrawling ? "Auditing…" : "Deep Audit"}
              </button>
            </div>
            <div className="flex flex-wrap gap-2 items-center mt-3">
              <label className="text-sm text-gray-600 dark:text-slate-400">Max pages:</label>
              <select
                value={siteCrawlMaxPages}
                onChange={(e) => setSiteCrawlMaxPages(Number(e.target.value))}
                className="px-2 py-1 border border-gray-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100"
              >
                {[1, 2, 3, 5, 8, 10].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => crawlUrl.trim() && runSiteCrawl(crawlUrl)}
                disabled={!crawlUrl.trim() || busy}
                className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50"
              >
                {siteCrawling ? "Crawling site…" : "Site Crawl"}
              </button>
              {siteCrawling && <span className="text-sm text-gray-500 dark:text-slate-400 animate-pulse">Discovering and auditing pages…</span>}
            </div>
          </>
        )}
        {canEdit && suggestedUrls.length > 0 && (
          <div className="mt-4">
            <p className="text-sm font-medium text-gray-700 dark:text-slate-300 mb-2">Quick analyze (from discovery)</p>
            <div className="flex flex-wrap gap-2">
              {suggestedUrls.map(({ url, type }) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => runDeepCrawl(url, type)}
                  disabled={busy}
                  className="px-3 py-1.5 text-sm bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 rounded border border-gray-300 dark:border-slate-600 text-gray-900 dark:text-slate-100 disabled:opacity-50"
                >
                  {type === "client" ? "Brand" : "Competitor"}: {url.slice(0, 40)}{url.length > 40 ? "…" : ""}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {siteCrawlResult && (
        <div className="bg-white dark:bg-slate-900 rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-gray-900 dark:text-slate-100">Site crawl results</h3>
            <button onClick={() => setSiteCrawlResult(null)} className="text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-300 text-sm">Dismiss</button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-4">
            <div className="bg-blue-50 rounded-lg p-3 text-center">
              <p className="text-2xl font-bold text-blue-700">{siteCrawlResult.pagesAudited}</p>
              <p className="text-xs text-blue-600">Pages audited</p>
            </div>
            <div className="bg-indigo-50 rounded-lg p-3 text-center">
              <p className="text-2xl font-bold text-indigo-700">{siteCrawlResult.averageSeoScore}</p>
              <p className="text-xs text-indigo-600">Avg SEO score</p>
            </div>
            <div className="bg-amber-50 rounded-lg p-3 text-center">
              <p className="text-2xl font-bold text-amber-700">{siteCrawlResult.issues.length}</p>
              <p className="text-xs text-amber-600">Issues found</p>
            </div>
          </div>
          {siteCrawlResult.pages.length > 0 && (
            <div className="mb-4">
              <h4 className="text-sm font-medium text-gray-700 dark:text-slate-300 mb-2">Pages</h4>
              <div className="space-y-1">
                {siteCrawlResult.pages.map((p) => (
                  <div key={p.url} className="flex items-center justify-between text-sm p-2 bg-gray-50 dark:bg-slate-950 rounded">
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline truncate max-w-[60%]">{p.url}</a>
                    <div className="flex items-center gap-2">
                      {p.title && <span className="text-gray-500 dark:text-slate-400 text-xs truncate max-w-[150px]">{p.title}</span>}
                      <ScoreBadge score={p.seoScore} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {siteCrawlResult.issues.length > 0 && (
            <div>
              <h4 className="text-sm font-medium text-gray-700 dark:text-slate-300 mb-2">Issues</h4>
              <ul className="space-y-1 max-h-48 overflow-y-auto">
                {siteCrawlResult.issues.map((issue, i) => (
                  <li key={i} className="text-xs text-red-700 bg-red-50 px-2 py-1 rounded">{issue}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-lg shadow p-6">
        <h3 className="font-semibold text-gray-900 dark:text-slate-100 mb-3">Saved analyses</h3>
        <ul className="space-y-4">
          {list.map((a) => {
            const notes = a.seoNotes as SeoNotes | null;
            const isExpanded = expandedId === a.id;
            const hasDeepData = notes?.headings !== undefined;

            return (
              <li key={a.id} className="p-4 border border-gray-200 dark:border-slate-700 rounded-lg">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-gray-900 dark:text-slate-100 truncate">
                      <a href={a.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                        {a.url}
                      </a>
                    </p>
                    <span className="text-xs text-gray-500 dark:text-slate-400 capitalize">{a.type}</span>
                    {a.title != null && <p className="mt-1 text-sm text-gray-700 dark:text-slate-300">Title: {a.title}</p>}
                    {a.metaDescription != null && (
                      <p className="mt-1 text-sm text-gray-600 dark:text-slate-400 line-clamp-2">{a.metaDescription}</p>
                    )}
                    {a.seoScore != null && (
                      <p className="mt-2 text-sm flex items-center gap-2">
                        SEO score: <ScoreBadge score={a.seoScore} />
                        {notes && (
                          <span className="text-gray-500 dark:text-slate-400 text-xs">
                            (title {String(notes.titleLength ?? "—")} chars, meta {String(notes.metaLength ?? "—")} chars
                            {notes.wordCount !== undefined && `, ${notes.wordCount} words`})
                          </span>
                        )}
                      </p>
                    )}
                    <p className="text-xs text-gray-400 dark:text-slate-500 mt-1">
                      Crawled {new Date(a.crawledAt).toLocaleString()}
                      {a.statusCode != null && ` · HTTP ${a.statusCode}`}
                    </p>
                    {hasDeepData && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : a.id)}
                        className="mt-2 text-xs text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium"
                      >
                        {isExpanded ? "Hide audit details ▲" : "Show audit details ▼"}
                      </button>
                    )}
                  </div>
                  {a.ogImage && (
                    <img src={a.ogImage} alt="" className="w-24 h-24 object-cover rounded border border-gray-200 dark:border-slate-700 flex-shrink-0" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                  )}
                </div>
                {isExpanded && notes && <DeepAuditDetails notes={notes} />}
              </li>
            );
          })}
        </ul>
        {list.length === 0 && (
          <EmptyState
            embedded
            title="No analyses yet"
            description={
              canEdit
                ? "Add a URL above and click Analyze."
                : "Editors can run website analysis from this tab."
            }
          />
        )}
      </div>
    </div>
  );
}
