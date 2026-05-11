"use client";

import { useEffect, useState, useCallback } from "react";
import { notify } from "@/lib/notify";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { EmptyState } from "@/components/ui/EmptyState";

interface TicketMessage {
  id: string;
  userId: string;
  userEmail: string;
  userName: string | null;
  message: string;
  isStaff: boolean;
  createdAt: string;
}

interface Ticket {
  id: string;
  subject: string;
  description: string;
  status: string;
  priority: string;
  category: string | null;
  createdByUserId: string;
  createdByEmail: string;
  createdByName: string | null;
  targetType: string;
  agencyId: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  messages: TicketMessage[];
}

interface TicketStats {
  open: number;
  inProgress: number;
  resolved: number;
  closed: number;
}

const STATUS_COLORS: Record<string, string> = {
  open: "bg-blue-100 text-blue-800",
  in_progress: "bg-amber-100 text-amber-800",
  resolved: "bg-emerald-100 text-emerald-800",
  closed: "bg-slate-100 text-slate-600",
};

const PRIORITY_COLORS: Record<string, string> = {
  low: "bg-slate-100 text-slate-600",
  normal: "bg-blue-50 text-blue-700",
  high: "bg-orange-100 text-orange-800",
  urgent: "bg-red-100 text-red-800",
};

const CATEGORIES = [
  { value: "billing", label: "Billing" },
  { value: "technical", label: "Technical" },
  { value: "account", label: "Account" },
  { value: "feature_request", label: "Feature Request" },
  { value: "other", label: "Other" },
];

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

export default function SupportPage() {
  const apiFetch = useDashboardFetch();

  const fetchWithRetry = useCallback(async (url: string, opts?: RequestInit) => {
    const res = await apiFetch(url, opts);
    if (res.status === 502 || res.status === 503) {
      await new Promise((r) => setTimeout(r, 1500));
      return apiFetch(url, opts);
    }
    return res;
  }, [apiFetch]);

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [stats, setStats] = useState<TicketStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<string>("all");

  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [ticketLoading, setTicketLoading] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);

  const [replyText, setReplyText] = useState("");
  const [replying, setReplying] = useState(false);

  const [form, setForm] = useState({
    subject: "",
    description: "",
    priority: "normal",
    category: "other",
  });

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    try {
      const url = activeFilter === "all" ? "/api/support" : `/api/support?status=${activeFilter}`;
      const [ticketRes, statsRes] = await Promise.all([
        fetchWithRetry(url),
        fetchWithRetry("/api/support/stats"),
      ]);
      if (ticketRes.ok) {
        const data = await ticketRes.json();
        setTickets(data.tickets ?? []);
      }
      if (statsRes.ok) {
        setStats(await statsRes.json());
      }
    } catch { /* network error */ }
    setLoading(false);
  }, [fetchWithRetry, activeFilter]);

  useEffect(() => { fetchTickets(); }, [fetchTickets]);

  const openTicket = async (ticketId: string) => {
    setTicketLoading(true);
    try {
      const res = await fetchWithRetry(`/api/support/${ticketId}`);
      if (res.ok) setSelectedTicket(await res.json());
    } catch { /* network error */ }
    setTicketLoading(false);
  };

  const createTicket = async () => {
    if (!form.subject.trim() || !form.description.trim()) return;
    setCreating(true);
    try {
      const res = await apiFetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setShowCreate(false);
        setForm({ subject: "", description: "", priority: "normal", category: "other" });
        fetchTickets();
        notify.success("Ticket created");
      } else {
        const data = await res.json().catch(() => ({}));
        notify.error(typeof data?.error === "string" ? data.error : "Failed to create ticket");
      }
    } catch {
      notify.error("Network error creating ticket. Please try again.");
    }
    setCreating(false);
  };

  const sendReply = async () => {
    if (!selectedTicket || !replyText.trim()) return;
    setReplying(true);
    try {
      const res = await apiFetch(`/api/support/${selectedTicket.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: replyText.trim() }),
      });
      if (res.ok) {
        setReplyText("");
        openTicket(selectedTicket.id);
      } else {
        notify.error("Failed to send reply");
      }
    } catch {
      notify.error("Network error sending reply");
    }
    setReplying(false);
  };

  const updateStatus = async (ticketId: string, status: string) => {
    try {
      await apiFetch(`/api/support/${ticketId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      openTicket(ticketId);
      fetchTickets();
    } catch { /* network error */ }
  };

  if (selectedTicket) {
    return (
      <div className="max-w-4xl mx-auto">
        <button
          onClick={() => setSelectedTicket(null)}
          className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 mb-4 transition"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          Back to tickets
        </button>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-semibold text-slate-900 break-words">{selectedTicket.subject}</h2>
                <p className="text-xs text-slate-500 mt-1">
                  {selectedTicket.createdByName || selectedTicket.createdByEmail} &middot; {timeAgo(selectedTicket.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${STATUS_COLORS[selectedTicket.status] ?? "bg-slate-100 text-slate-600"}`}>
                  {selectedTicket.status.replace(/_/g, " ")}
                </span>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${PRIORITY_COLORS[selectedTicket.priority] ?? ""}`}>
                  {selectedTicket.priority}
                </span>
              </div>
            </div>
            <div className="mt-4 text-sm text-slate-700 whitespace-pre-wrap">{selectedTicket.description}</div>

            <div className="mt-4 flex flex-wrap gap-2">
              {selectedTicket.status !== "in_progress" && selectedTicket.status !== "closed" && (
                <button onClick={() => updateStatus(selectedTicket.id, "in_progress")} className="text-xs px-3 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition">
                  Mark In Progress
                </button>
              )}
              {selectedTicket.status !== "resolved" && (
                <button onClick={() => updateStatus(selectedTicket.id, "resolved")} className="text-xs px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition">
                  Mark Resolved
                </button>
              )}
              {selectedTicket.status !== "closed" && (
                <button onClick={() => updateStatus(selectedTicket.id, "closed")} className="text-xs px-3 py-1 rounded-lg bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200 transition">
                  Close
                </button>
              )}
            </div>
          </div>

          <div className="p-6 space-y-4 max-h-[28rem] overflow-y-auto bg-slate-50/50">
            {ticketLoading ? (
              <p className="text-sm text-slate-400 text-center py-8">Loading messages...</p>
            ) : selectedTicket.messages.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-8">No replies yet</p>
            ) : (
              selectedTicket.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-4 rounded-xl ${
                    msg.isStaff
                      ? "bg-indigo-50 border border-indigo-100 ml-6"
                      : "bg-white border border-slate-200 mr-6"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-semibold text-slate-800">
                      {msg.userName || msg.userEmail}
                    </span>
                    {msg.isStaff && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-indigo-200 text-indigo-800 uppercase">Staff</span>
                    )}
                    <span className="text-[10px] text-slate-400">{timeAgo(msg.createdAt)}</span>
                  </div>
                  <p className="text-sm text-slate-700 whitespace-pre-wrap">{msg.message}</p>
                </div>
              ))
            )}
          </div>

          <div className="p-4 border-t border-slate-100 bg-white">
            <div className="flex gap-2">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write a reply..."
                className="flex-1 px-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendReply(); } }}
              />
              <button
                onClick={sendReply}
                disabled={replying || !replyText.trim()}
                className="px-5 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl disabled:opacity-50 transition"
              >
                {replying ? "Sending..." : "Reply"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <Breadcrumb items={[{ label: "Dashboard", href: "/dashboard" }, { label: "Support" }]} />
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6 mt-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Support</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Submit tickets and communicate with your admin team</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          New Ticket
        </button>
      </div>

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {[
            { label: "Open", count: stats.open, color: "text-blue-700 bg-blue-50 border-blue-200" },
            { label: "In Progress", count: stats.inProgress, color: "text-amber-700 bg-amber-50 border-amber-200" },
            { label: "Resolved", count: stats.resolved, color: "text-emerald-700 bg-emerald-50 border-emerald-200" },
            { label: "Closed", count: stats.closed, color: "text-slate-600 bg-slate-50 border-slate-200" },
          ].map((s) => (
            <div key={s.label} className={`p-3 rounded-xl border text-center ${s.color}`}>
              <p className="text-2xl font-bold">{s.count}</p>
              <p className="text-xs font-medium mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-1 mb-4 bg-slate-100 p-1 rounded-xl">
        {[
          { key: "all", label: "All" },
          { key: "open", label: "Open" },
          { key: "in_progress", label: "In Progress" },
          { key: "resolved", label: "Resolved" },
        ].map((f) => (
          <button
            key={f.key}
            onClick={() => setActiveFilter(f.key)}
            className={`flex-1 text-xs font-medium py-2 rounded-lg transition ${
              activeFilter === f.key
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-12 text-sm text-slate-400 dark:text-slate-500">Loading tickets...</div>
      ) : tickets.length === 0 ? (
        <EmptyState
          icon={
            <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
          title="No tickets yet"
          description="Create your first support ticket to get help."
          action={{ label: "New Ticket", onClick: () => setShowCreate(true) }}
        />
      ) : (
        <div className="space-y-2">
          {tickets.map((t) => (
            <button
              key={t.id}
              onClick={() => openTicket(t.id)}
              className="w-full text-left p-4 bg-white rounded-xl border border-slate-200 hover:border-indigo-200 hover:shadow-sm transition group"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 group-hover:text-indigo-700 transition truncate">{t.subject}</p>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-1">{t.description}</p>
                  <p className="text-[10px] text-slate-400 mt-1.5">
                    {t.createdByName || t.createdByEmail} &middot; {timeAgo(t.createdAt)}
                    {t.messages.length > 0 && ` \u00B7 ${t.messages.length} ${t.messages.length === 1 ? "reply" : "replies"}`}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${STATUS_COLORS[t.status] ?? "bg-slate-100 text-slate-600"}`}>
                    {t.status.replace(/_/g, " ")}
                  </span>
                  {t.priority !== "normal" && (
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${PRIORITY_COLORS[t.priority] ?? ""}`}>
                      {t.priority}
                    </span>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowCreate(false)}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <div className="p-6 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">New Support Ticket</h2>
              <p className="text-xs text-slate-500 mt-1">Describe your issue and we will get back to you</p>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
                <input
                  type="text"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  placeholder="Brief summary of your issue"
                  className="w-full px-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
                  maxLength={200}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Provide details about your issue..."
                  rows={4}
                  className="w-full px-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 resize-none"
                  maxLength={5000}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 bg-white"
                  >
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800 transition"
              >
                Cancel
              </button>
              <button
                onClick={createTicket}
                disabled={creating || !form.subject.trim() || !form.description.trim()}
                className="px-5 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl disabled:opacity-50 transition"
              >
                {creating ? "Submitting..." : "Submit Ticket"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
