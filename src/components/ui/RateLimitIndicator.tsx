"use client";

interface Props {
  remaining: number | null;
  limit: number | null;
  resetAt: number | null;
}

function formatReset(resetEpochSeconds: number): string {
  const ms = resetEpochSeconds * 1000 - Date.now();
  if (ms <= 0) return "now";
  const mins = Math.ceil(ms / 60_000);
  return mins <= 1 ? "<1 min" : `${mins} min`;
}

/**
 * Small badge showing AI rate-limit quota.
 * Pass null values to hide when headers are unavailable.
 */
export function RateLimitIndicator({ remaining, limit, resetAt }: Props) {
  if (remaining == null || limit == null) return null;

  const pct = limit > 0 ? remaining / limit : 1;
  const color =
    pct <= 0.2
      ? "text-rose-600 bg-rose-50 dark:bg-rose-900/30"
      : pct <= 0.5
        ? "text-amber-600 bg-amber-50 dark:bg-amber-900/30"
        : "text-slate-500 bg-slate-50 dark:bg-slate-800";

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${color}`}
      title={
        resetAt
          ? `${remaining} of ${limit} remaining today. Resets in ${formatReset(resetAt)}.`
          : `${remaining} of ${limit} remaining`
      }
    >
      {remaining}/{limit}
      {pct <= 0.2 && resetAt && (
        <span className="text-[10px] opacity-75">
          · resets {formatReset(resetAt)}
        </span>
      )}
    </span>
  );
}
