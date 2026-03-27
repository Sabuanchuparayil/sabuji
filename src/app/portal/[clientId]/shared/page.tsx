"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

interface SharedItem {
  id: string;
  resourceType: string;
  resourceId: string;
  title: string | null;
  notes: string | null;
  sharedAt: string;
  resource: unknown;
}

export default function PortalSharedPage() {
  const apiFetch = useDashboardFetch();
  const params = useParams();
  const clientId = params.clientId as string;
  const [items, setItems] = useState<SharedItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadShares = useCallback(
    (silent?: boolean) => {
      if (!silent) setLoading(true);
      apiFetch(`/api/clients/${clientId}/shares`)
        .then((r) => (r.ok ? r.json() : []))
        .then((list) => setItems(Array.isArray(list) ? list : []))
        .catch(() => setItems([]))
        .finally(() => {
          if (!silent) setLoading(false);
        });
    },
    [clientId, apiFetch],
  );

  useEffect(() => {
    loadShares();
  }, [loadShares]);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") loadShares(true);
    }, 28_000);
    const onVis = () => {
      if (document.visibilityState === "visible") loadShares(true);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [loadShares]);

  if (loading) return <div className="text-slate-500">Loading…</div>;

  return (
    <div className="max-w-3xl">
      <h2 className="text-lg font-semibold text-slate-900 mb-2">Growth Blueprint</h2>
      <p className="text-slate-600 text-sm mb-6">
        Your growth partner has shared the following strategy, content, or creatives with you. Nothing is visible here until they share it.
      </p>
      {items.length === 0 ? (
        <div className="p-6 bg-white rounded-xl border border-slate-200 text-center text-slate-500">
          <p>No items shared yet.</p>
          <p className="text-sm mt-1">Ask your growth partner to share the strategy or content they want you to see.</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {items.map((item) => (
            <li key={item.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
                <span className="px-2 py-0.5 text-xs font-medium bg-indigo-100 text-indigo-700 rounded capitalize">
                  {item.resourceType}
                </span>
                {item.title && <span className="font-medium text-slate-900">{item.title}</span>}
                <span className="text-xs text-slate-400 ml-auto">
                  Shared {new Date(item.sharedAt).toLocaleDateString()}
                </span>
              </div>
              <div className="p-4">
                {item.resourceType === "strategy" && item.resource && typeof item.resource === "object" ? (
                  <StrategyPreview data={item.resource as Record<string, unknown>} />
                ) : null}
                {item.resourceType === "content" && item.resource && typeof item.resource === "object" ? (
                  <ContentPreview data={item.resource as Record<string, unknown>} />
                ) : null}
                {item.resourceType === "creative" && item.resource && typeof item.resource === "object" ? (
                  <CreativePreview data={item.resource as Record<string, unknown>} />
                ) : null}
                {item.notes && (
                  <p className="mt-3 text-sm text-slate-600 border-t border-slate-100 pt-3">{item.notes}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function StrategyPreview({ data }: { data: Record<string, unknown> }) {
  const title = (data.strategyTitle as string) ?? "Strategy";
  const summary = (data.executiveSummary as string) ?? "";
  return (
    <div>
      <h3 className="font-medium text-slate-900 mb-2">{title}</h3>
      <p className="text-sm text-slate-600 line-clamp-4">{summary}</p>
    </div>
  );
}

function ContentPreview({ data }: { data: Record<string, unknown> }) {
  const title = (data.title as string) ?? "Content";
  const caption = (data.caption as string) ?? "";
  const platform = (data.platform as string) ?? "";
  return (
    <div>
      <h3 className="font-medium text-slate-900 mb-1">{title}</h3>
      {platform && <span className="text-xs text-slate-500 capitalize">{platform}</span>}
      <p className="text-sm text-slate-600 mt-2 line-clamp-3">{caption}</p>
    </div>
  );
}

function CreativePreview({ data }: { data: Record<string, unknown> }) {
  const name = (data.name as string) ?? "Creative";
  const type = (data.type as string) ?? "image";
  const url = data.url as string | undefined;
  return (
    <div className="flex items-center gap-4">
      {type === "image" && url && (
        <img src={url} alt={name} className="w-20 h-20 object-cover rounded-lg border border-slate-200" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
      )}
      <div>
        <h3 className="font-medium text-slate-900">{name}</h3>
        <p className="text-sm text-slate-500 capitalize">{type}</p>
      </div>
    </div>
  );
}
