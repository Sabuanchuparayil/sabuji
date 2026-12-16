'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { notify } from '@/lib/notify';
import { EmptyState } from '@/components/ui/EmptyState';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { CreditCostHint } from '@/components/billing/CreditCostHint';
import { requestCreditTopUp } from '@/lib/billing/credit-topup-events';
import { useCreditCost } from '@/hooks/use-credit-cost';

const PLATFORMS = ['instagram', 'facebook', 'linkedin', 'twitter', 'tiktok'] as const;

const GOALS = [
  { value: 'engagement', label: 'Engagement' },
  { value: 'awareness', label: 'Awareness' },
  { value: 'traffic', label: 'Traffic' },
  { value: 'leads', label: 'Leads' },
  { value: 'sales', label: 'Sales' },
] as const;

type SwipeVariation = {
  id: string;
  swipeSessionId: string;
  variantIndex: number;
  caption: string;
  editedCaption?: string | null;
  cta: string | null;
  hashtags: string[];
  platform: string;
  contentTheme: string;
  decision: string;
  contentItemId: string | null;
  language?: string;
  createdAt?: string;
};

type SessionGroup = {
  sessionId: string;
  variations: SwipeVariation[];
  platform: string;
  contentTheme: string;
  createdAt?: string;
};

function groupSwipeSessions(variations: SwipeVariation[]): SessionGroup[] {
  const map = new Map<string, SwipeVariation[]>();
  for (const v of variations) {
    if (!v.swipeSessionId?.startsWith('swipe_')) continue;
    const list = map.get(v.swipeSessionId) ?? [];
    list.push(v);
    map.set(v.swipeSessionId, list);
  }
  const groups: SessionGroup[] = [];
  for (const [sessionId, vars] of map) {
    const sorted = [...vars].sort((a, b) => a.variantIndex - b.variantIndex);
    const v0 = sorted[0];
    if (!v0) continue;
    groups.push({
      sessionId,
      variations: sorted,
      platform: v0.platform,
      contentTheme: v0.contentTheme,
      createdAt: v0.createdAt,
    });
  }
  groups.sort((a, b) => {
    const ta = a.createdAt ? +new Date(a.createdAt) : 0;
    const tb = b.createdAt ? +new Date(b.createdAt) : 0;
    return tb - ta;
  });
  return groups;
}

export function ContentSwipeTab({
  clientId,
  canEdit,
  contentItems,
  languages,
  onRefresh,
}: {
  clientId: string;
  canEdit: boolean;
  contentItems: Array<{ id: string; title: string; platform: string; caption: string }>;
  languages?: string[];
  onRefresh: () => void;
}) {
  const apiFetch = useDashboardFetch();
  const [sessions, setSessions] = useState<SessionGroup[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [detail, setDetail] = useState<SwipeVariation[] | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [count, setCount] = useState(8);
  const [platform, setPlatform] = useState<string>('instagram');
  const [contentTheme, setContentTheme] = useState('');
  const [goal, setGoal] = useState<string>('engagement');
  const [seedContentId, setSeedContentId] = useState('');
  const [generating, setGenerating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [actionBusy, setActionBusy] = useState<string | null>(null);

  const defaultLanguage = languages?.[0] ?? 'en';

  const loadList = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/swipe?limit=100`);
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error || res.statusText);
      }
      const data = (await res.json()) as { variations?: SwipeVariation[] };
      const vars = data.variations ?? [];
      setSessions(groupSwipeSessions(vars));
    } catch (e) {
      notify.error(e instanceof Error ? e.message : 'Failed to load swipe sessions');
    } finally {
      setLoadingList(false);
    }
  }, [apiFetch, clientId]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const loadDetail = useCallback(
    async (sessionId: string) => {
      setDetailLoading(true);
      setDetail(null);
      try {
        const res = await apiFetch(
          `/api/clients/${clientId}/swipe?sessionId=${encodeURIComponent(sessionId)}`
        );
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          throw new Error((j as { error?: string }).error || res.statusText);
        }
        const data = (await res.json()) as { variations?: SwipeVariation[] };
        setDetail(data.variations ?? []);
      } catch (e) {
        notify.error(e instanceof Error ? e.message : 'Failed to load session');
      } finally {
        setDetailLoading(false);
      }
    },
    [apiFetch, clientId]
  );

  useEffect(() => {
    if (selectedSessionId) void loadDetail(selectedSessionId);
    else setDetail(null);
  }, [selectedSessionId, loadDetail]);

  const selectedGroup = useMemo(
    () => sessions.find((s) => s.sessionId === selectedSessionId) ?? null,
    [sessions, selectedSessionId]
  );

  const creditHint = useMemo(() => Math.ceil(count / 5), [count]);
  const swipeCredit = useCreditCost("swipe", count);

  const generate = async () => {
    if (!canEdit) return;
    if (swipeCredit.short) {
      requestCreditTopUp();
      return;
    }
    setGenerating(true);
    try {
      const body: Record<string, unknown> = {
        count,
        platform,
        goal,
        language: defaultLanguage,
      };
      if (contentTheme.trim()) body.contentTheme = contentTheme.trim();
      if (seedContentId.trim()) body.contentItemId = seedContentId.trim();

      const res = await apiFetch(`/api/clients/${clientId}/swipe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = (j as { error?: string }).error || res.statusText;
        if (res.status === 402) {
          requestCreditTopUp();
          notify.error(msg || 'Not enough credits');
        } else if (res.status === 403) {
          notify.error(msg || 'Not allowed');
        } else {
          notify.error(msg || 'Generation failed');
        }
        return;
      }
      const sid = (j as { sessionId?: string }).sessionId;
      notify.success(
        `Generated ${(j as { count?: number }).count ?? count} AI variants. Each has a draft in the calendar (~${creditHint} credit(s) used if your plan charges per batch).`
      );
      await loadList();
      onRefresh();
      if (sid) setSelectedSessionId(sid);
    } catch (e) {
      notify.error(e instanceof Error ? e.message : 'Generation failed');
    } finally {
      setGenerating(false);
    }
  };

  const patchVariation = async (
    variationId: string,
    payload: { decision?: string; editedCaption?: string | null }
  ) => {
    setActionBusy(variationId);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/swipe/${encodeURIComponent(variationId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((j as { error?: string }).error || res.statusText);
      if (selectedSessionId) await loadDetail(selectedSessionId);
      await loadList();
      onRefresh();
      notify.success('Updated');
    } catch (e) {
      notify.error(e instanceof Error ? e.message : 'Update failed');
    } finally {
      setActionBusy(null);
    }
  };

  const promoteVariation = async (variationId: string) => {
    setActionBusy(`promote-${variationId}`);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/swipe/${encodeURIComponent(variationId)}/promote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((j as { error?: string }).error || res.statusText);
      notify.success('Calendar item updated — schedule or submit for approval from the calendar.');
      if (selectedSessionId) await loadDetail(selectedSessionId);
      await loadList();
      onRefresh();
    } catch (e) {
      notify.error(e instanceof Error ? e.message : 'Promote failed');
    } finally {
      setActionBusy(null);
    }
  };

  const startEdit = (v: SwipeVariation) => {
    setEditingId(v.id);
    setEditDraft(v.editedCaption || v.caption);
  };

  const saveEdit = async (variationId: string) => {
    await patchVariation(variationId, { editedCaption: editDraft.trim() || null });
    setEditingId(null);
  };

  return (
    <div className="space-y-8">
      <div className="rounded-xl border border-violet-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900 mb-1">AI swipe variations</h2>
        <p className="text-sm text-slate-600 mb-4">
          Generate multiple caption angles with AI. Each variant becomes its own <strong>draft</strong> post (like A/B tests) so you can edit, approve, and publish from the calendar.
          Uses brand strategy, voice DNA, and optional media from a seed post.
        </p>

        {canEdit && (
          <div className="space-y-4 border-t border-slate-100 pt-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="block text-xs text-slate-500">
                Variants (2–20)
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={count}
                  onChange={(e) => setCount(Math.min(20, Math.max(2, Number(e.target.value) || 2)))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
                <CreditCostHint action="swipe" count={count} />
              </label>
              <label className="block text-xs text-slate-500">
                Platform
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs text-slate-500">
                Goal
                <select
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                >
                  {GOALS.map((g) => (
                    <option key={g.value} value={g.value}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block text-xs text-slate-500">
              Content theme (optional — defaults to first strategy theme)
              <input
                type="text"
                value={contentTheme}
                onChange={(e) => setContentTheme(e.target.value)}
                placeholder="e.g. Spring launch, behind the scenes…"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </label>
            <label className="block text-xs text-slate-500">
              Seed calendar post (optional — copy image/video into drafts)
              <select
                value={seedContentId}
                onChange={(e) => setSeedContentId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              >
                <option value="">— None —</option>
                {contentItems.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.title.slice(0, 48)}
                    {it.title.length > 48 ? '…' : ''} · {it.platform}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={generating}
              onClick={() => void generate()}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50"
            >
              {generating ? 'Generating… (can take up to a minute)' : 'Generate variations'}
            </button>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Sessions</h3>
          {loadingList ? (
            <p className="text-sm text-slate-500">Loading…</p>
          ) : sessions.length === 0 ? (
            <EmptyState embedded title="No swipe sessions yet" description="Generate swipe options above to compare captions side by side." />
          ) : (
            <ul className="space-y-2 max-h-[480px] overflow-y-auto">
              {sessions.map((s) => (
                <li key={s.sessionId}>
                  <button
                    type="button"
                    onClick={() => setSelectedSessionId(s.sessionId)}
                    className={`w-full text-left rounded-lg border px-3 py-2 text-sm transition-colors ${
                      selectedSessionId === s.sessionId
                        ? 'border-violet-300 bg-violet-50 text-violet-900'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <span className="font-medium line-clamp-1">{s.contentTheme}</span>
                    <span className="block text-xs text-slate-500">
                      {s.platform} · {s.variations.length} variants
                      {s.createdAt ? ` · ${new Date(s.createdAt).toLocaleString()}` : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm min-h-[200px]">
          {!selectedSessionId ? (
            <p className="text-sm text-slate-500">Select a session to review variants.</p>
          ) : detailLoading ? (
            <p className="text-sm text-slate-500">Loading variants…</p>
          ) : !detail || detail.length === 0 ? (
            <p className="text-sm text-slate-500">No variants in this session.</p>
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{selectedGroup?.contentTheme}</h3>
                <p className="text-xs text-slate-500">{selectedGroup?.platform}</p>
              </div>
              <ul className="space-y-4 max-h-[560px] overflow-y-auto pr-1">
                {detail.map((v) => {
                  const cap = v.editedCaption || v.caption;
                  const busy = actionBusy === v.id || actionBusy === `promote-${v.id}`;
                  return (
                    <li key={v.id} className="rounded-lg border border-slate-100 bg-slate-50/80 p-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <span className="font-medium text-slate-800">Variant {v.variantIndex + 1}</span>
                        <span
                          className={`text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full ${
                            v.decision === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : v.decision === 'rejected'
                                ? 'bg-slate-200 text-slate-600'
                                : v.decision === 'saved'
                                  ? 'bg-sky-100 text-sky-800'
                                  : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {v.decision}
                        </span>
                      </div>
                      {editingId === v.id ? (
                        <div className="space-y-2">
                          <textarea
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            rows={5}
                            className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-900"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void saveEdit(v.id)}
                              className="px-2 py-1 text-xs font-medium rounded bg-violet-600 text-white disabled:opacity-50"
                            >
                              Save caption
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="px-2 py-1 text-xs rounded border border-slate-200"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-slate-600 text-xs whitespace-pre-wrap">{cap}</p>
                      )}
                      {v.cta ? (
                        <p className="text-[11px] text-violet-700 mt-1">
                          <span className="font-medium">CTA:</span> {v.cta}
                        </p>
                      ) : null}
                      {v.hashtags?.length ? (
                        <p className="text-[11px] text-slate-500 mt-1">
                          {v.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')}
                        </p>
                      ) : null}
                      {v.contentItemId ? (
                        <p className="text-[11px] text-slate-400 mt-2">
                          Draft ID: <code className="bg-white px-1 rounded">{v.contentItemId}</code>
                        </p>
                      ) : null}
                      {canEdit && editingId !== v.id && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => startEdit(v)}
                            className="px-2 py-1 text-xs rounded border border-slate-200 hover:bg-white disabled:opacity-50"
                          >
                            Edit caption
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void patchVariation(v.id, { decision: 'approved' })}
                            className="px-2 py-1 text-xs rounded bg-emerald-600 text-white disabled:opacity-50"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void patchVariation(v.id, { decision: 'saved' })}
                            className="px-2 py-1 text-xs rounded bg-sky-600 text-white disabled:opacity-50"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void patchVariation(v.id, { decision: 'rejected' })}
                            className="px-2 py-1 text-xs rounded border border-rose-200 text-rose-700 disabled:opacity-50"
                          >
                            Reject
                          </button>
                          {(v.decision === 'approved' || v.decision === 'saved') && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void promoteVariation(v.id)}
                              className="px-2 py-1 text-xs font-medium rounded bg-violet-700 text-white disabled:opacity-50"
                            >
                              Sync to calendar draft
                            </button>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
