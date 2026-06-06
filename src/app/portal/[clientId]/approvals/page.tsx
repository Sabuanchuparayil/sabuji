"use client";

import { logBackgroundError } from "@/lib/log-background-error";
import { Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

interface ApprovalRequest {
  id: string;
  contentId: string | null;
  campaignId: string | null;
  type: string;
  status: string;
  requestedBy: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  comments: string | null;
  createdAt: string;
}

function PortalApprovalsPage() {
  const apiFetch = useDashboardFetch();
  const params = useParams();
  const searchParams = useSearchParams();
  const focusContentId = searchParams.get("item")?.trim() ?? "";
  const clientId = params.clientId as string;
  const [items, setItems] = useState<ApprovalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const pullStartY = useRef(0);
  const swipeRef = useRef({ x0: 0, cardId: null as string | null });
  const [captionsByContentId, setCaptionsByContentId] = useState<Record<string, string>>({});

  const loadApprovals = useCallback(
    (silent?: boolean) => {
      if (!silent) setLoading(true);
      apiFetch(`/api/clients/${clientId}/approvals`)
        .then((r) => (r.ok ? r.json() : []))
        .then((data) => setItems(Array.isArray(data) ? data : []))
        .catch(() => setItems([]))
        .finally(() => {
          if (!silent) setLoading(false);
        });
    },
    [clientId, apiFetch],
  );

  useEffect(() => {
    loadApprovals();
  }, [loadApprovals]);

  useEffect(() => {
    const ids = [...new Set(items.filter((i) => i.contentId && i.status === "pending").map((i) => i.contentId!))];
    if (ids.length === 0) return;
    let cancelled = false;
    void apiFetch(`/api/clients/${clientId}/content?limit=80`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { items?: unknown[] } | unknown[] | null) => {
        const list = Array.isArray(data) ? data : data?.items;
        if (!Array.isArray(list)) return;
        const map: Record<string, string> = {};
        for (const row of list as { id?: string; caption?: string }[]) {
          if (typeof row?.id === "string" && typeof row.caption === "string" && ids.includes(row.id))
            map[row.id] = row.caption;
        }
        if (!cancelled && Object.keys(map).length > 0)
          setCaptionsByContentId((prev) => ({ ...prev, ...map }));
      })
      .catch((e) => logBackgroundError("background", e));
    return () => {
      cancelled = true;
    };
  }, [items, apiFetch, clientId]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onStart = (e: TouchEvent) => {
      pullStartY.current = e.touches[0].clientY;
    };
    const onEnd = (e: TouchEvent) => {
      const dy = e.changedTouches[0].clientY - pullStartY.current;
      if (el.scrollTop === 0 && dy > 72) {
        void loadApprovals(true);
      }
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchend", onEnd);
    };
  }, [loadApprovals]);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") loadApprovals(true);
    }, 30_000);
    const onVis = () => {
      if (document.visibilityState === "visible") loadApprovals(true);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [loadApprovals]);

  const handleReview = async (id: string, status: "approved" | "rejected") => {
    setActionId(id);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/approvals/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setItems((prev) =>
          prev.map((a) =>
            a.id === id ? { ...a, status, reviewedAt: new Date().toISOString() } : a,
          ),
        );
      }
    } finally {
      setActionId(null);
    }
  };

  let pending = items.filter((a) => a.status === "pending");
  const reviewed = items.filter((a) => a.status !== "pending");

  if (focusContentId && pending.some((p) => p.contentId === focusContentId)) {
    pending = [...pending].sort((a, b) => {
      const af = a.contentId === focusContentId ? -1 : 1;
      const bf = b.contentId === focusContentId ? -1 : 1;
      return af - bf;
    });
  }

  if (loading) return <div className="text-[var(--text-secondary)] px-4">Loading…</div>;

  return (
    <div ref={containerRef} className="mx-auto max-w-xl min-h-screen px-4 py-6 pb-10 touch-pan-y overflow-x-hidden">
      <h2 className="text-xl font-bold text-slate-900 mb-2">Review & approve</h2>
      <p className="text-[var(--text-secondary)] text-sm mb-8 leading-relaxed">
        Approve posts your partner queued for publishing. Tap a card below — full caption scrolls vertically with no sideways panes.
      </p>

      {pending.length > 0 && (
        <div className="mb-10 space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-amber-900 mb-3">
            Pending ({pending.length})
          </h3>
          <ul className="space-y-5">
            {pending.map((a) => (
              <li
                key={a.id}
                className="bg-white rounded-2xl border border-amber-100 shadow-md touch-pan-y px-5 py-5"
                onTouchStart={(e) => {
                  swipeRef.current = { x0: e.touches[0].clientX, cardId: a.id };
                }}
                onTouchEnd={(e) => {
                  if (swipeRef.current.cardId !== a.id) return;
                  const dx = e.changedTouches[0].clientX - swipeRef.current.x0;
                  if (Math.abs(dx) < 64) return;
                  if (dx > 0) void handleReview(a.id, "approved");
                  else void handleReview(a.id, "rejected");
                }}
              >
                <div className="flex flex-col gap-5">
                  <header className="flex flex-wrap items-start justify-between gap-3">
                    <span className="inline-flex items-center px-3 py-1 rounded-full bg-amber-50 text-xs font-semibold capitalize text-amber-900 ring-1 ring-inset ring-amber-100">
                      {a.type === "content_publish"
                        ? "Content publish"
                        : a.type === "campaign_launch"
                          ? "Campaign launch"
                          : a.type.replace(/_/g, " ")}
                    </span>
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      {new Date(a.createdAt).toLocaleDateString()}
                    </span>
                  </header>
                  {a.contentId && captionsByContentId[a.contentId] && (
                    <div className="max-h-64 overflow-y-auto rounded-xl bg-slate-50 border border-slate-100 px-4 py-3 text-sm text-slate-800 whitespace-pre-wrap">
                      {captionsByContentId[a.contentId]}
                    </div>
                  )}
                  {a.contentId && !captionsByContentId[a.contentId] && (
                    <p className="text-xs text-[var(--text-secondary)]">Fetching caption… ID {a.contentId.slice(0, 8)}…</p>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => handleReview(a.id, "approved")}
                      disabled={actionId === a.id}
                      className="min-h-[48px] px-4 py-3 bg-emerald-600 text-white rounded-2xl text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 shadow-sm"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReview(a.id, "rejected")}
                      disabled={actionId === a.id}
                      className="min-h-[48px] px-4 py-3 bg-slate-800 text-white rounded-2xl text-sm font-semibold hover:bg-slate-900 disabled:opacity-50 shadow-sm"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {pending.length === 0 && reviewed.length === 0 && (
        <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center text-[var(--text-secondary)]">
          <p className="font-medium text-slate-800">No approval requests yet.</p>
          <p className="text-sm mt-2">Your growth partner will publish items here for formal sign-off.</p>
        </div>
      )}

      {reviewed.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Reviewed ({reviewed.length})</h3>
          <ul className="space-y-2">
            {reviewed.map((a) => (
              <li key={a.id} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
                <div>
                  <span className="font-medium text-slate-900 capitalize">
                    {a.type.replace(/_/g, " ")}
                  </span>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">{new Date(a.createdAt).toLocaleDateString()}</p>
                </div>
                <span
                  className={`px-2 py-0.5 text-xs font-semibold rounded-full ${a.status === "approved" ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"}`}
                >
                  {a.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function PortalApprovalsRoot() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-500">Loading…</div>}>
      <PortalApprovalsPage />
    </Suspense>
  );
}
