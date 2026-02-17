'use client';

import { useState, useMemo, useEffect } from 'react';

function GenerateContentButton({
  clientId,
  onCreated,
}: {
  clientId: string;
  onCreated: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const handleGenerate = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/clients/${clientId}/content`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform: 'instagram', contentType: 'post' }),
      });
      if (res.ok) {
        onCreated();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.status === 402) {
        setError(data.error || 'Insufficient credits. Contact your Sabuji admin or check Usage & billing.');
        return;
      }
      setError(data.error || 'Failed to generate content');
    } finally {
      setLoading(false);
    }
  };
  return (
    <div>
      <button
        onClick={handleGenerate}
        disabled={loading}
        className="text-sm text-blue-600 hover:underline disabled:opacity-50"
      >
        {loading ? 'Generating...' : 'Generate content'}
      </button>
      {error && (
        <p className="mt-2 text-sm text-amber-700">
          {error} <a href="/dashboard/usage" className="text-indigo-600 hover:underline font-medium">Usage & billing</a>
        </p>
      )}
    </div>
  );
}

export interface ContentItem {
  id: string;
  platform: string;
  contentType: string;
  title: string;
  caption: string;
  scheduledFor: string | null;
  posted: boolean;
}

interface ContentCalendarProps {
  clientId: string;
  contentItems: ContentItem[];
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PLATFORM_COLORS: Record<string, string> = {
  instagram: 'bg-pink-100 text-pink-800',
  facebook: 'bg-blue-100 text-blue-800',
  tiktok: 'bg-gray-900 text-white',
  twitter: 'bg-sky-100 text-sky-800',
  linkedin: 'bg-blue-200 text-blue-900',
};

function getWeekDates(from: Date): Date[] {
  const start = new Date(from);
  const day = start.getDay();
  start.setDate(start.getDate() - day);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

function formatDayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

interface SocialConnection {
  id: string;
  platform: string;
  accountName: string;
  tokenStatus: string;
}

export function ContentCalendar({ clientId, contentItems }: ContentCalendarProps) {
  const [weekStart, setWeekStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - d.getDay());
    return d;
  });
  const [previewItem, setPreviewItem] = useState<ContentItem | null>(null);
  const [editCaption, setEditCaption] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editVideoUrl, setEditVideoUrl] = useState('');
  const [scheduleDate, setScheduleDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [connections, setConnections] = useState<SocialConnection[]>([]);
  const [selectedConnectionId, setSelectedConnectionId] = useState('');
  const [schedulePlatformDate, setSchedulePlatformDate] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [publishStatus, setPublishStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!previewItem) return;
    fetch(`/api/social/connections?clientId=${encodeURIComponent(clientId)}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list: SocialConnection[]) => {
        setConnections(list.filter((c) => c.tokenStatus === 'active' || c.tokenStatus === 'expiring_soon'));
        setSelectedConnectionId(list.length > 0 ? list[0].id : '');
      })
      .catch(() => setConnections([]));
  }, [clientId, previewItem]);

  const openPreview = (item: ContentItem) => {
    setPreviewItem(item);
    setEditCaption(item.caption);
    setEditTitle(item.title);
    setEditImageUrl((item as { imageUrl?: string | null }).imageUrl || '');
    setEditVideoUrl((item as { videoUrl?: string | null }).videoUrl || '');
    setScheduleDate(item.scheduledFor ? item.scheduledFor.slice(0, 10) : '');
  };

  const saveEdits = async () => {
    if (!previewItem) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/clients/${clientId}/content/${previewItem.id}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            caption: editCaption,
            title: editTitle,
            imageUrl: editImageUrl.trim() || null,
            videoUrl: editVideoUrl.trim() || null,
            scheduledFor: scheduleDate || null,
          }),
        }
      );
      if (res.ok) {
        setPreviewItem(null);
        window.location.reload();
      }
    } finally {
      setSaving(false);
    }
  };

  const publishItem = async () => {
    if (!previewItem) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/clients/${clientId}/content/${previewItem.id}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ posted: true }),
        }
      );
      if (res.ok) {
        setPreviewItem(null);
        window.location.reload();
      }
    } finally {
      setSaving(false);
    }
  };

  const publishToPlatform = async (scheduledFor?: string) => {
    if (!previewItem || !selectedConnectionId) return;
    setPublishing(true);
    setPublishStatus(null);
    try {
      const body: { contentItemId: string; connectionId: string; scheduledFor?: string } = {
        contentItemId: previewItem.id,
        connectionId: selectedConnectionId,
      };
      if (scheduledFor) body.scheduledFor = scheduledFor;
      const res = await fetch('/api/social/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setPublishStatus(scheduledFor ? 'Scheduled' : 'Queued for publish');
        if (!scheduledFor) setTimeout(() => window.location.reload(), 1500);
      } else {
        const data = await res.json().catch(() => ({}));
        setPublishStatus(data.error || 'Failed');
      }
    } finally {
      setPublishing(false);
    }
  };

  const weekDates = useMemo(() => getWeekDates(weekStart), [weekStart]);
  const itemsByDay = useMemo(() => {
    const map: Record<string, ContentItem[]> = {};
    contentItems.forEach((item) => {
      const key = item.scheduledFor
        ? item.scheduledFor.slice(0, 10)
        : 'unscheduled';
      if (!map[key]) map[key] = [];
      map[key].push(item);
    });
    return map;
  }, [contentItems]);

  const goPrev = () => {
    const next = new Date(weekStart);
    next.setDate(next.getDate() - 7);
    setWeekStart(next);
  };

  const goNext = () => {
    const next = new Date(weekStart);
    next.setDate(next.getDate() + 7);
    setWeekStart(next);
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold text-gray-900">Content calendar</h2>
        <div className="flex gap-2">
          <button
            onClick={goPrev}
            className="px-3 py-1 border border-gray-300 rounded hover:bg-gray-50"
          >
            ← Prev
          </button>
          <button
            onClick={goNext}
            className="px-3 py-1 border border-gray-300 rounded hover:bg-gray-50"
          >
            Next →
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-2">
        {DAYS.map((day) => (
          <div
            key={day}
            className="text-center text-sm font-medium text-gray-500 py-2"
          >
            {day}
          </div>
        ))}
        {weekDates.map((d) => {
          const key = formatDayKey(d);
          const items = itemsByDay[key] || [];
          const isToday = formatDayKey(new Date()) === key;
          return (
            <div
              key={key}
              className={`min-h-[120px] p-2 border rounded-lg ${
                isToday ? 'border-blue-500 bg-blue-50/50' : 'border-gray-200'
              }`}
            >
              <p className="text-xs font-medium text-gray-600 mb-2">
                {d.getMonth() + 1}/{d.getDate()}
              </p>
              <div className="space-y-2">
                {items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openPreview(item)}
                    className={`w-full text-left text-xs p-2 rounded truncate ${
                      PLATFORM_COLORS[item.platform.toLowerCase()] ||
                      'bg-gray-100 text-gray-800'
                    } hover:opacity-90`}
                    title={item.title || item.caption}
                  >
                    {item.platform}: {item.title || item.contentType}
                    {item.posted && ' ✓'}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex items-center gap-4">
        <p className="text-sm text-gray-500">
          {contentItems.length} item(s). Generate content from the strategy to fill the calendar.
        </p>
        <GenerateContentButton clientId={clientId} onCreated={() => window.location.reload()} />
      </div>

      {previewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setPreviewItem(null)}>
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full mx-4 max-h-[90vh] overflow-auto p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Preview &amp; edit</h3>
            <p className="text-xs text-gray-500 mb-2">{previewItem.platform} · {previewItem.contentType}</p>
            <label className="block text-sm font-medium text-gray-700 mt-2">Title</label>
            <input
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded mb-2"
            />
            <label className="block text-sm font-medium text-gray-700 mt-2">Caption</label>
            <textarea
              value={editCaption}
              onChange={(e) => setEditCaption(e.target.value)}
              rows={4}
              className="w-full px-3 py-2 border border-gray-300 rounded mb-2"
            />
            <label className="block text-sm font-medium text-gray-700 mt-2">Image URL (optional)</label>
            <input
              type="url"
              value={editImageUrl}
              onChange={(e) => setEditImageUrl(e.target.value)}
              placeholder="Paste or use a creative from Creatives tab"
              className="w-full px-3 py-2 border border-gray-300 rounded mb-2"
            />
            <label className="block text-sm font-medium text-gray-700 mt-2">Video URL (optional)</label>
            <input
              type="url"
              value={editVideoUrl}
              onChange={(e) => setEditVideoUrl(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded mb-2"
            />
            <label className="block text-sm font-medium text-gray-700 mt-2">Schedule for</label>
            <input
              type="date"
              value={scheduleDate}
              onChange={(e) => setScheduleDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded mb-4"
            />
            {!previewItem.posted && connections.length > 0 && (
              <div className="border-t border-gray-200 pt-4 mt-4">
                <h4 className="text-sm font-medium text-gray-900 mb-2">Publish to platform</h4>
                <p className="text-xs text-gray-500 mb-2">Schedule uses your browser timezone. For agency timezone, set it in Settings.</p>
                <select
                  value={selectedConnectionId}
                  onChange={(e) => setSelectedConnectionId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded mb-2"
                >
                  {connections.map((c) => (
                    <option key={c.id} value={c.id}>{c.platform} · {c.accountName}</option>
                  ))}
                </select>
                <div className="flex flex-wrap gap-2 mb-2">
                  <button
                    type="button"
                    onClick={() => publishToPlatform()}
                    disabled={publishing}
                    className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
                  >
                    {publishing ? 'Queuing...' : 'Publish now'}
                  </button>
                  <input
                    type="datetime-local"
                    value={schedulePlatformDate}
                    onChange={(e) => setSchedulePlatformDate(e.target.value)}
                    className="px-2 py-1.5 border border-gray-300 rounded text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => schedulePlatformDate && publishToPlatform(schedulePlatformDate)}
                    disabled={publishing || !schedulePlatformDate}
                    className="px-3 py-1.5 text-sm border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50"
                  >
                    Schedule
                  </button>
                </div>
                {publishStatus && <p className="text-sm text-gray-600">{publishStatus}</p>}
              </div>
            )}
            <div className="flex gap-2 justify-end mt-4">
              <button type="button" onClick={() => setPreviewItem(null)} className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50">
                Cancel
              </button>
              <button type="button" onClick={saveEdits} disabled={saving} className="px-4 py-2 bg-gray-700 text-white rounded hover:bg-gray-800 disabled:opacity-50">
                {saving ? 'Saving...' : 'Save & schedule'}
              </button>
              {!previewItem.posted && (
                <button type="button" onClick={publishItem} disabled={saving} className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 disabled:opacity-50" title="Mark as posted without sending to a platform">
                  {saving ? '...' : 'Mark as posted'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
