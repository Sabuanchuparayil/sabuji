"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { messageFromApi, toastApiError } from "@/lib/errors";

interface SiteAnalysis {
  id: string;
  url: string;
  type: string;
  title: string | null;
  metaDescription: string | null;
  ogImage: string | null;
  statusCode: number | null;
  seoScore: number | null;
  seoNotes: Record<string, unknown> | null;
  crawledAt: string;
}

interface AnalysisTabProps {
  clientId: string;
  clientWebsiteUrl?: string | null;
  competitorWebsites?: string[];
  canEdit?: boolean;
}

export function AnalysisTab({ clientId, clientWebsiteUrl, competitorWebsites = [], canEdit = true }: AnalysisTabProps) {
  const apiFetch = useDashboardFetch();
  const [list, setList] = useState<SiteAnalysis[]>([]);
  const [loading, setLoading] = useState(true);
  const [crawlUrl, setCrawlUrl] = useState("");
  const [crawlType, setCrawlType] = useState<"client" | "competitor">("competitor");
  const [crawling, setCrawling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchList = () => {
    apiFetch(`/api/clients/${clientId}/analysis`)
      .then(async (r) => {
        if (!r.ok) { toastApiError(r.status, (await r.json().catch(() => ({}))).error); return []; }
        return r.json();
      })
      .then((data) => setList(Array.isArray(data) ? data : []))
      .catch(() => { toast.error('Network error loading analyses'); setList([]); })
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

  const suggestedUrls: { url: string; type: "client" | "competitor" }[] = [];
  if (clientWebsiteUrl?.trim()) suggestedUrls.push({ url: clientWebsiteUrl.trim(), type: "client" });
  competitorWebsites.forEach((u) => {
    const trimmed = String(u).trim();
    if (trimmed && !suggestedUrls.some((s) => s.url === trimmed)) suggestedUrls.push({ url: trimmed, type: "competitor" });
  });

  if (loading) return <div className="text-gray-500">Loading…</div>;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-2">Website & competitor analysis</h2>
        <p className="text-gray-600 mb-4">
          Crawl client or competitor URLs to capture title, meta description, and Open Graph image. A simple SEO score is computed from these fields.
        </p>
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {error}
          </div>
        )}
        {canEdit && (
        <div className="flex flex-wrap gap-2 items-center">
          <input
            type="url"
            value={crawlUrl}
            onChange={(e) => setCrawlUrl(e.target.value)}
            placeholder="https://example.com"
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 min-w-[280px]"
          />
          <select
            value={crawlType}
            onChange={(e) => setCrawlType(e.target.value as "client" | "competitor")}
            className="px-3 py-2 border border-gray-300 rounded-lg"
          >
            <option value="client">Brand site</option>
            <option value="competitor">Competitor</option>
          </select>
          <button
            type="button"
            onClick={() => crawlUrl.trim() && runCrawl(crawlUrl, crawlType)}
            disabled={!crawlUrl.trim() || crawling}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {crawling ? "Analyzing…" : "Analyze"}
          </button>
        </div>
        )}
        {canEdit && suggestedUrls.length > 0 && (
          <div className="mt-4">
            <p className="text-sm font-medium text-gray-700 mb-2">Quick analyze (from discovery)</p>
            <div className="flex flex-wrap gap-2">
              {suggestedUrls.map(({ url, type }) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => runCrawl(url, type)}
                  disabled={crawling}
                  className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded border border-gray-300 disabled:opacity-50"
                >
                  {type === "client" ? "Brand" : "Competitor"}: {url.slice(0, 40)}{url.length > 40 ? "…" : ""}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="font-semibold text-gray-900 mb-3">Saved analyses</h3>
        <ul className="space-y-4">
          {list.map((a) => (
            <li key={a.id} className="p-4 border border-gray-200 rounded-lg">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-gray-900 truncate">
                    <a href={a.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                      {a.url}
                    </a>
                  </p>
                  <span className="text-xs text-gray-500 capitalize">{a.type}</span>
                  {a.title != null && <p className="mt-1 text-sm text-gray-700">Title: {a.title}</p>}
                  {a.metaDescription != null && (
                    <p className="mt-1 text-sm text-gray-600 line-clamp-2">{a.metaDescription}</p>
                  )}
                  {a.seoScore != null && (
                    <p className="mt-2 text-sm">
                      SEO score: <strong>{a.seoScore}/100</strong>
                      {a.seoNotes && typeof a.seoNotes === "object" && (
                        <span className="text-gray-500 ml-2">
                          (title {String((a.seoNotes as { titleLength?: number }).titleLength ?? "—")} chars, meta {String((a.seoNotes as { metaLength?: number }).metaLength ?? "—")} chars)
                        </span>
                      )}
                    </p>
                  )}
                  <p className="text-xs text-gray-400 mt-1">
                    Crawled {new Date(a.crawledAt).toLocaleString()}
                    {a.statusCode != null && ` · HTTP ${a.statusCode}`}
                  </p>
                </div>
                {a.ogImage && (
                  <img src={a.ogImage} alt="" className="w-24 h-24 object-cover rounded border border-gray-200 flex-shrink-0" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                )}
              </div>
            </li>
          ))}
        </ul>
        {list.length === 0 && (
          <p className="text-gray-500">
            {canEdit
              ? "No analyses yet. Add a URL above and click Analyze."
              : "No saved analyses yet. Editors can run website analysis from this tab."}
          </p>
        )}
      </div>
    </div>
  );
}
