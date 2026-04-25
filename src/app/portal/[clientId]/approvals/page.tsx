"use client";

import { useParams } from "next/navigation";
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

export default function PortalApprovalsPage() {
  const apiFetch = useDashboardFetch();
  const params = useParams();
  const clientId = params.clientId as string;
  const [items, setItems] = useState<ApprovalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const pullStartY = useRef(0);
  const swipeRef = useRef({ x0: 0, cardId: null as string | null });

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
            a.id === id ? { ...a, status, reviewedAt: new Date().toISOString() } : a
          )
        );
      }
    } finally {
      setActionId(null);
    }
  };

  const pending = items.filter((a) => a.status === "pending");
  const reviewed = items.filter((a) => a.status !== "pending");

  if (loading) return <div className="text-slate-500">Loading…</div>;

  return (
    <div ref={containerRef} className="max-w-3xl min-h-screen pb-8 touch-pan-y">
      <h2 className="text-lg font-semibold text-slate-900 mb-2">Review & Approve</h2>
      <p className="text-slate-600 text-sm mb-6">
        Review content and campaigns your growth partner has submitted for approval.{" "}
        <span className="text-slate-500 sm:hidden">Pull down to refresh. Swipe a card right to approve, left to reject.</span>
      </p>

      {pending.length > 0 && (
        <div className="mb-8">
          <h3 className="text-sm font-semibold text-amber-900 mb-3">
            Pending ({pending.length})
          </h3>
          <ul className="space-y-3">
            {pending.map((a) => (
              <li
                key={a.id}
                className="bg-white rounded-xl border border-amber-200 p-4 shadow-sm touch-pan-y"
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
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <span className="font-medium text-slate-900">
                      {a.type === "content_publish"
                        ? "Content publish"
                        : a.type === "campaign_launch"
                          ? "Campaign launch"
                          : a.type.replace(/_/g, " ")}
                    </span>
                    {a.contentId && (
                      <span className="text-xs text-slate-500 ml-2">
                        Content {a.contentId.slice(0, 8)}…
                      </span>
                    )}
                    {a.campaignId && (
                      <span className="text-xs text-slate-500 ml-2">
                        Campaign {a.campaignId.slice(0, 8)}…
                      </span>
                    )}
                    <p className="text-xs text-slate-400 mt-1">
                      Requested {new Date(a.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleReview(a.id, "approved")}
                      disabled={actionId === a.id}
                      className="min-h-[44px] min-w-[100px] px-4 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReview(a.id, "rejected")}
                      disabled={actionId === a.id}
                      className="min-h-[44px] min-w-[100px] px-4 py-2.5 bg-slate-600 text-white rounded-xl text-sm font-medium hover:bg-slate-700 disabled:opacity-50 transition-colors"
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
        <div className="p-6 bg-white rounded-xl border border-slate-200 text-center text-slate-500">
          <p>No approval requests yet.</p>
          <p className="text-sm mt-1">
            Your growth partner will submit content here for your review before publishing.
          </p>
        </div>
      )}

      {reviewed.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-slate-700 mb-3">
            Reviewed ({reviewed.length})
          </h3>
          <ul className="space-y-2">
            {reviewed.map((a) => (
              <li
                key={a.id}
                className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex items-center justify-between"
              >
                <div>
                  <span className="font-medium text-slate-900">
                    {a.type === "content_publish"
                      ? "Content publish"
                      : a.type === "campaign_launch"
                        ? "Campaign launch"
                        : a.type.replace(/_/g, " ")}
                  </span>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {new Date(a.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <span
                  className={`px-2 py-0.5 text-xs font-medium rounded-full ${
                    a.status === "approved"
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-red-100 text-red-700"
                  }`}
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
