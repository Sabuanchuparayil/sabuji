"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { messageFromApi } from "@/lib/errors";
import { notify } from "@/lib/notify";

type ThreadTypeFilter = "all" | "comment" | "dm" | "mention";
type StatusFilter = "all" | "open" | "replied" | "archived";

export default function ClientInboxPage() {
  const params = useParams();
  const clientId = String(params?.clientId ?? "");
  const apiFetch = useDashboardFetch();

  const [typeFilter, setTypeFilter] = useState<ThreadTypeFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("open");
  const [threads, setThreads] = useState<
    Array<{
      id: string;
      platform: string;
      threadType: string;
      status: string;
      participantName: string | null;
      lastMessageAt: string;
      unreadCount: number;
      externalThreadId: string;
      messages: Array<{ id: string; text: string | null; direction: string; sentAt: string; senderName: string | null }>;
      connection: { accountName: string; accountHandle: string; platform: string };
    }>
  >([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<
    Array<{ id: string; text: string | null; direction: string; sentAt: string; senderName: string | null }>
  >([]);
  const [reply, setReply] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const loadThreads = useCallback(async () => {
    if (!clientId) return;
    const qs = new URLSearchParams({ clientId, limit: "40" });
    if (typeFilter !== "all") qs.set("type", typeFilter);
    if (statusFilter !== "all") qs.set("status", statusFilter);
    const res = await apiFetch(`/api/social/inbox?${qs.toString()}`);
    if (!res.ok) {
      notify.error(messageFromApi(res.status, await res.json().catch(() => ({}))));
      return;
    }
    const data = (await res.json()) as { threads: typeof threads };
    setThreads(data.threads ?? []);
  }, [apiFetch, clientId, typeFilter, statusFilter]);

  useEffect(() => {
    setLoading(true);
    void loadThreads().finally(() => setLoading(false));
  }, [loadThreads]);

  useEffect(() => {
    const t = setInterval(() => void loadThreads(), 30_000);
    return () => clearInterval(t);
  }, [loadThreads]);

  const openThread = async (threadId: string) => {
    setSelectedId(threadId);
    const res = await apiFetch(`/api/social/inbox/${threadId}/messages`);
    if (!res.ok) {
      notify.error("Could not load messages");
      return;
    }
    const data = (await res.json()) as {
      messages: typeof messages;
    };
    setMessages(data.messages ?? []);
    void loadThreads();
  };

  const sendReply = async () => {
    if (!selectedId || !reply.trim()) return;
    setSending(true);
    try {
      const res = await apiFetch(`/api/social/inbox/${selectedId}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: reply.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify.error(messageFromApi(res.status, json));
        return;
      }
      setReply("");
      await openThread(selectedId);
      notify.success("Sent");
    } finally {
      setSending(false);
    }
  };

  const setStatus = async (threadId: string, status: "open" | "replied" | "archived") => {
    const res = await apiFetch(`/api/social/inbox/${threadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      notify.error("Could not update");
      return;
    }
    void loadThreads();
    if (selectedId === threadId) setStatusFilter("all");
  };

  const selected = threads.find((t) => t.id === selectedId);
  const canReply = selected && (selected.threadType === "comment" || selected.threadType === "dm");

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 flex flex-col min-h-[70vh]">
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-white mb-1">Inbox</h1>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">Facebook / Instagram comments and DMs (Meta-connected accounts)</p>

      <div className="flex flex-col lg:flex-row gap-4 flex-1 min-h-0">
        <div className="w-full lg:w-96 shrink-0 flex flex-col border border-slate-200 dark:border-slate-700 rounded-2xl bg-white dark:bg-slate-900/50 overflow-hidden">
          <div className="p-3 border-b border-slate-200 dark:border-slate-700 flex flex-wrap gap-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as ThreadTypeFilter)}
              className="text-xs rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1.5"
            >
              <option value="all">All types</option>
              <option value="comment">Comments</option>
              <option value="dm">DMs</option>
              <option value="mention">Mentions</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="text-xs rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1.5"
            >
              <option value="all">All status</option>
              <option value="open">Open</option>
              <option value="replied">Replied</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div className="overflow-y-auto flex-1 max-h-[480px] lg:max-h-[calc(100vh-220px)]">
            {loading && threads.length === 0 ? (
              <p className="p-4 text-sm text-slate-400">Loading…</p>
            ) : threads.length === 0 ? (
              <p className="p-4 text-sm text-slate-500">No threads yet. Webhook events will appear here.</p>
            ) : (
              threads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => void openThread(t.id)}
                  className={`w-full text-left px-4 py-3 border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                    selectedId === t.id ? "bg-indigo-50 dark:bg-indigo-950/40" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium uppercase text-slate-500">{t.threadType}</span>
                    {t.unreadCount > 0 ? (
                      <span className="text-[10px] font-bold bg-rose-500 text-white rounded-full px-1.5 py-0.5">{t.unreadCount}</span>
                    ) : null}
                  </div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{t.participantName || t.connection?.accountName || "Conversation"}</p>
                  <p className="text-xs text-slate-500 truncate">{t.messages[0]?.text || "—"}</p>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="flex-1 min-w-0 border border-slate-200 dark:border-slate-700 rounded-2xl bg-white dark:bg-slate-900/50 flex flex-col">
          {!selectedId ? (
            <div className="flex-1 flex items-center justify-center text-slate-500 text-sm p-8">Select a thread</div>
          ) : (
            <>
              <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{selected?.participantName || "Thread"}</p>
                  <p className="text-xs text-slate-500">
                    {selected?.connection?.platform} · {selected?.status}
                  </p>
                </div>
                <div className="flex gap-2">
                  {selected?.status !== "archived" ? (
                    <button
                      type="button"
                      onClick={() => void setStatus(selectedId, "archived")}
                      className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      Archive
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void setStatus(selectedId, "open")}
                      className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      Reopen
                    </button>
                  )}
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[200px] max-h-[50vh]">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${m.direction === "outbound" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                        m.direction === "outbound" ? "bg-indigo-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      }`}
                    >
                      {m.text || <span className="opacity-50">(no text)</span>}
                    </div>
                  </div>
                ))}
              </div>
              {canReply ? (
                <div className="p-4 border-t border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row gap-2">
                  <textarea
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder="Type a reply…"
                    rows={2}
                    className="flex-1 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    disabled={sending || !reply.trim()}
                    onClick={() => void sendReply()}
                    className="shrink-0 rounded-xl bg-indigo-600 text-white text-sm font-medium px-4 py-2 disabled:opacity-50"
                  >
                    {sending ? "…" : "Send"}
                  </button>
                </div>
              ) : selected?.threadType === "mention" ? (
                <p className="p-4 text-xs text-slate-500">Replies to mention threads are not available in this version. Open the post on Instagram/Facebook to respond.</p>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
