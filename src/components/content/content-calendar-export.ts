import type { ContentItem } from "./ContentCalendar";

function escapeCsvField(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

function formatScheduledDate(iso: string | null): string {
  if (!iso) return "Unscheduled";
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("en-US", { weekday: "short", year: "numeric", month: "short", day: "numeric" });
  } catch {
    return iso;
  }
}

function formatScheduledTime(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportCalendarAsCSV(items: ContentItem[], businessName?: string) {
  const sorted = [...items].sort((a, b) => {
    const da = a.scheduledFor ? new Date(a.scheduledFor).getTime() : Infinity;
    const db = b.scheduledFor ? new Date(b.scheduledFor).getTime() : Infinity;
    return da - db;
  });

  const headers = ["Date", "Time", "Platform", "Type", "Title", "Caption", "Hashtags", "Status", "Image URL", "Video URL"];
  const rows = sorted.map((item) => [
    escapeCsvField(formatScheduledDate(item.scheduledFor)),
    escapeCsvField(formatScheduledTime(item.scheduledFor)),
    escapeCsvField(item.platform),
    escapeCsvField(item.contentType),
    escapeCsvField(item.title),
    escapeCsvField(item.caption),
    escapeCsvField((item.hashtags ?? []).join(" ")),
    item.posted ? "Published" : "Draft",
    escapeCsvField(item.imageUrl ?? ""),
    escapeCsvField(item.videoUrl ?? ""),
  ]);

  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const bom = "\uFEFF";
  const blob = new Blob([bom + csv], { type: "text/csv;charset=utf-8;" });
  const prefix = businessName ? businessName.replace(/[^a-zA-Z0-9]/g, "_").toLowerCase() : "calendar";
  triggerDownload(blob, `${prefix}_content_calendar_${new Date().toISOString().slice(0, 10)}.csv`);
}

export function exportCalendarAsJSON(items: ContentItem[], businessName?: string) {
  const sorted = [...items].sort((a, b) => {
    const da = a.scheduledFor ? new Date(a.scheduledFor).getTime() : Infinity;
    const db = b.scheduledFor ? new Date(b.scheduledFor).getTime() : Infinity;
    return da - db;
  });

  const data = sorted.map((item) => ({
    date: formatScheduledDate(item.scheduledFor),
    time: formatScheduledTime(item.scheduledFor),
    scheduledFor: item.scheduledFor,
    platform: item.platform,
    contentType: item.contentType,
    title: item.title,
    caption: item.caption,
    hashtags: item.hashtags ?? [],
    status: item.posted ? "published" : "draft",
    imageUrl: item.imageUrl ?? null,
    videoUrl: item.videoUrl ?? null,
  }));

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const prefix = businessName ? businessName.replace(/[^a-zA-Z0-9]/g, "_").toLowerCase() : "calendar";
  triggerDownload(blob, `${prefix}_content_calendar_${new Date().toISOString().slice(0, 10)}.json`);
}
