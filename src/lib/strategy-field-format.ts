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

const BUDGET_CATEGORY_LABELS: Record<string, string> = {
  content: "Content creation",
  ads: "Paid advertising",
  tools: "Tools & software",
  other: "Other / contingency",
  influencer: "Influencer marketing",
  seo: "SEO & organic",
  paid: "Paid media",
  organic: "Organic content",
  creative: "Creative production",
  analytics: "Analytics & reporting",
};

export type BudgetAllocationEntry = {
  key: string;
  label: string;
  percent: number | null;
  monthlyAmount: number | null;
  detail: string | null;
};

function humanizeBudgetKey(key: string): string {
  const normalized = key.toLowerCase().replace(/_/g, " ").trim();
  if (BUDGET_CATEGORY_LABELS[normalized]) return BUDGET_CATEGORY_LABELS[normalized];
  return normalized.replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatBudgetPercent(percent: number): string {
  const rounded = Math.round(percent * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

export function parseBudgetAllocationEntry(key: string, val: unknown): BudgetAllocationEntry {
  let percent: number | null = null;
  let monthlyAmount: number | null = null;
  let detail: string | null = null;

  if (typeof val === "number" && Number.isFinite(val)) {
    percent = val;
  } else if (typeof val === "string") {
    const trimmed = val.trim();
    const pctMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*%?$/);
    if (pctMatch) percent = Number(pctMatch[1]);
    else detail = trimmed;
  } else if (val && typeof val === "object" && !Array.isArray(val)) {
    const obj = val as Record<string, unknown>;
    const pct = obj.percentage ?? obj.percent;
    if (typeof pct === "number" && Number.isFinite(pct)) percent = pct;
    const monthly = obj.monthly_usd ?? obj.monthlyUsd ?? obj.monthly;
    if (typeof monthly === "number" && Number.isFinite(monthly)) monthlyAmount = monthly;
    if (typeof obj.rationale === "string" && obj.rationale.trim()) detail = obj.rationale.trim();
    if (percent == null && typeof obj.amount === "number") percent = obj.amount;
  }

  return {
    key,
    label: humanizeBudgetKey(key),
    percent,
    monthlyAmount,
    detail,
  };
}

/** Parse strategy budgetAllocation object into display-ready entries (sorted by share). */
export function parseBudgetAllocation(raw: Record<string, unknown>): BudgetAllocationEntry[] {
  return Object.entries(raw)
    .map(([key, val]) => parseBudgetAllocationEntry(key, val))
    .sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0));
}

export function formatBudgetAllocationValue(entry: BudgetAllocationEntry): string {
  if (entry.percent != null) {
    const base = formatBudgetPercent(entry.percent);
    if (entry.monthlyAmount != null) {
      return `${base} · $${entry.monthlyAmount.toLocaleString()}/mo`;
    }
    return base;
  }
  if (entry.monthlyAmount != null) return `$${entry.monthlyAmount.toLocaleString()}/mo`;
  if (entry.detail) return entry.detail;
  return "";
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
