/** Format nested strategy JSON fields (budget, expected results) for display. */
export function formatStrategyFieldValue(val: unknown, depth = 0): string {
  if (val == null) return "";
  if (typeof val === "string") return val.trim();
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "";
  if (typeof val === "boolean") return val ? "Yes" : "No";

  if (Array.isArray(val)) {
    return val.map((item) => formatStrategyFieldValue(item, depth + 1)).filter(Boolean).join(", ");
  }

  if (typeof val === "object") {
    const obj = val as Record<string, unknown>;
    const pct = obj.percentage ?? obj.percent;
    const monthly = obj.monthly_usd ?? obj.monthlyUsd ?? obj.monthly;
    const parts: string[] = [];
    if (typeof pct === "number") parts.push(`${pct}%`);
    if (typeof monthly === "number") parts.push(`$${monthly.toLocaleString()}/mo`);

    const breakdown = obj.breakdown;
    if (breakdown && typeof breakdown === "object" && !Array.isArray(breakdown)) {
      const lines = Object.entries(breakdown as Record<string, unknown>).map(([k, v]) => {
        const label = k.replace(/_/g, " ");
        if (v && typeof v === "object" && !Array.isArray(v)) {
          const entry = v as Record<string, unknown>;
          const subMonthly = entry.monthly_usd ?? entry.monthlyUsd ?? entry.monthly;
          const rationale = typeof entry.rationale === "string" ? entry.rationale : "";
          const amount =
            typeof subMonthly === "number" ? `$${subMonthly.toLocaleString()}/mo` : formatStrategyFieldValue(v, depth + 1);
          return rationale ? `${label}: ${amount} — ${rationale}` : `${label}: ${amount}`;
        }
        return `${label}: ${formatStrategyFieldValue(v, depth + 1)}`;
      });
      if (lines.length) parts.push(lines.join("; "));
    }

    if (parts.length > 0) return parts.join(" · ");

    if (depth >= 2) return JSON.stringify(obj);

    return Object.entries(obj)
      .filter(([k]) => k !== "breakdown")
      .map(([k, v]) => `${k.replace(/_/g, " ")}: ${formatStrategyFieldValue(v, depth + 1)}`)
      .filter((s) => s.length > 0)
      .join(", ");
  }

  return String(val);
}

/** Normalize implementation timeline from string, object, or array. */
export function formatImplementationTimeline(raw: unknown, milestones: string[] = []): string {
  if (typeof raw === "string" && raw.trim()) return raw.trim();

  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const lines = Object.entries(raw as Record<string, unknown>)
      .map(([phase, content]) => {
        const label = phase.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
        if (typeof content === "string") return `${label}\n${content}`;
        if (content && typeof content === "object") {
          return `${label}\n${formatStrategyFieldValue(content, 0)}`;
        }
        return `${label}: ${String(content ?? "")}`;
      })
      .filter(Boolean);
    if (lines.length > 0) return lines.join("\n\n");
  }

  if (Array.isArray(raw) && raw.length > 0) {
    return raw.map((item) => String(item)).join("\n");
  }

  if (milestones.length > 0) {
    return milestones.map((m, i) => `${i + 1}. ${m}`).join("\n");
  }

  return "";
}

export function isBrandLogoAsset(asset: { type?: string; name?: string | null; isDefaultCreative?: boolean }): boolean {
  const type = String(asset.type ?? "").toLowerCase();
  if (type === "logo") return true;
  if (type === "image" && /logo/i.test(String(asset.name ?? ""))) return true;
  if (asset.isDefaultCreative && (type === "logo" || type === "image")) return true;
  return false;
}
