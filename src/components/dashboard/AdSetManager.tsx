"use client";

import { useCallback, useEffect, useState } from "react";
import { notify } from "@/lib/notify";
import { messageFromApi } from "@/lib/errors";
import { AdCreativeEditor } from "./AdCreativeEditor";
import { useConfirm } from "@/hooks/use-confirm";

type ApiFetch = (url: string, init?: RequestInit) => Promise<Response>;

interface AdRow {
  id: string;
  headline: string | null;
  body: string | null;
  cta: string | null;
  destinationUrl: string | null;
  status: string;
}

interface AdSetRow {
  id: string;
  name: string;
  status: string;
  _count?: { ads: number };
  ads?: AdRow[];
}

export function AdSetManager({ campaignId, apiFetch }: { campaignId: string; apiFetch: ApiFetch }) {
  const { requestConfirm, dialog } = useConfirm();
  const [sets, setSets] = useState<AdSetRow[]>([]);
  const [newName, setNewName] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [adsBySet, setAdsBySet] = useState<Record<string, AdRow[]>>({});

  const loadSets = useCallback(async () => {
    const res = await apiFetch(`/api/social/ads/ad-sets?campaignId=${encodeURIComponent(campaignId)}`);
    if (!res.ok) return;
    const data = await res.json();
    setSets(Array.isArray(data.items) ? data.items : []);
  }, [apiFetch, campaignId]);

  const loadAds = useCallback(
    async (adSetId: string) => {
      const res = await apiFetch(`/api/social/ads/creatives?adSetId=${encodeURIComponent(adSetId)}`);
      if (!res.ok) return;
      const data = await res.json();
      setAdsBySet((m) => ({ ...m, [adSetId]: Array.isArray(data.items) ? data.items : [] }));
    },
    [apiFetch]
  );

  useEffect(() => {
    loadSets();
  }, [loadSets]);

  const createSet = async () => {
    if (!newName.trim()) return;
    const res = await apiFetch("/api/social/ads/ad-sets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ campaignId, name: newName.trim() }),
    });
    if (res.ok) {
      notify.success("Ad set created");
      setNewName("");
      loadSets();
    } else {
      const err = await res.json().catch(() => ({}));
      notify.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
    }
  };

  const removeSet = async (id: string) => {
    const ok = await requestConfirm({
      title: "Delete this ad set?",
      description: "This ad set and its ads will be permanently removed.",
      confirmVariant: "destructive",
    });
    if (!ok) return;
    const res = await apiFetch(`/api/social/ads/ad-sets/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      notify.success("Deleted");
      loadSets();
    }
  };

  const removeAd = async (id: string) => {
    const ok = await requestConfirm({
      title: "Delete this ad?",
      description: "This creative will be permanently removed.",
      confirmVariant: "destructive",
    });
    if (!ok) return;
    const res = await apiFetch(`/api/social/ads/creatives/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      notify.success("Deleted");
      for (const sid of Object.keys(adsBySet)) {
        loadAds(sid);
      }
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-end">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New ad set name"
          className="flex-1 min-w-[200px] border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none"
        />
        <button type="button" onClick={createSet} className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg">
          Add ad set
        </button>
      </div>

      {sets.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">No ad sets yet. Create one to add creatives.</p>
      ) : (
        <ul className="space-y-3">
          {sets.map((s) => (
            <li key={s.id} className="border border-slate-200 dark:border-slate-700 rounded-xl p-4 bg-white dark:bg-slate-900">
              <div className="flex flex-wrap justify-between gap-2 items-start">
                <button
                  type="button"
                  className="text-left font-medium text-slate-900 dark:text-slate-100 hover:text-indigo-600"
                  onClick={() => {
                    const open = !expanded[s.id];
                    setExpanded((e) => ({ ...e, [s.id]: open }));
                    if (open) loadAds(s.id);
                  }}
                >
                  {s.name}{" "}
                  <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                    ({adsBySet[s.id]?.length ?? s._count?.ads ?? 0} ads)
                  </span>
                </button>
                <button type="button" onClick={() => removeSet(s.id)} className="text-xs text-red-600 hover:underline">
                  Delete set
                </button>
              </div>
              {expanded[s.id] && (
                <div className="mt-3 space-y-3 border-t border-slate-100 dark:border-slate-800 pt-3">
                  <AdCreativeEditor adSetId={s.id} apiFetch={apiFetch} onSaved={() => loadAds(s.id)} />
                  <ul className="space-y-2">
                    {(adsBySet[s.id] ?? []).map((a) => (
                      <li key={a.id} className="text-sm border border-slate-100 dark:border-slate-800 rounded-lg p-2 flex justify-between gap-2">
                        <div>
                          <p className="font-medium text-slate-800 dark:text-slate-200">{a.headline || "(no headline)"}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{a.body}</p>
                          <p className="text-[10px] text-slate-400 dark:text-slate-500">{a.status}</p>
                        </div>
                        <button type="button" onClick={() => removeAd(a.id)} className="text-xs text-red-500 shrink-0">
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {dialog}
    </div>
  );
}
