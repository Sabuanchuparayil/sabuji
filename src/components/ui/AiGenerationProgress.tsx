"use client";

import { useEffect, useMemo, useRef, useState } from "react";

const IMAGE_EXPECTED_SEC = 35;
const VIDEO_EXPECTED_SEC = 120;

const IMAGE_STAGE_HINTS = [
  "Preparing prompt…",
  "Generating with AI…",
  "Finalizing output…",
  "Saving to your library…",
] as const;

function imageStageHint(elapsed: number): string {
  const i = Math.min(IMAGE_STAGE_HINTS.length - 1, Math.floor(elapsed / 10));
  return IMAGE_STAGE_HINTS[i];
}

function videoStageHint(jobStatus: "pending" | "processing" | null | undefined, elapsed: number): string {
  if (jobStatus === "pending") return "Queued for processing…";
  if (jobStatus === "processing") return "Generating video with AI (this can take several minutes)…";
  return elapsed < 5 ? "Submitting generation job…" : "Starting video pipeline…";
}

/** Asymptotic fill so the bar moves early but doesn’t falsely hit 100% before completion. */
function asymptoticRatio(elapsed: number, expected: number): number {
  const t = elapsed / Math.max(expected, 1);
  return Math.min(0.93, 1 - Math.exp(-1.35 * t));
}

export interface AiGenerationProgressProps {
  mediaType: "image" | "video";
  /** Async video job status from polling; improves copy vs. blind timer. */
  videoJobStatus?: "pending" | "processing" | null;
  expectedSeconds?: number;
  /** Change when starting a new run to reset the elapsed timer visually. */
  runId?: number | string;
  onCancel?: () => void;
}

/**
 * Inline progress UI for AI image/video generation: elapsed time, stage hints, cancel.
 */
export function AiGenerationProgress({
  mediaType,
  videoJobStatus,
  expectedSeconds,
  runId,
  onCancel,
}: AiGenerationProgressProps) {
  const expectedBase = expectedSeconds ?? (mediaType === "image" ? IMAGE_EXPECTED_SEC : VIDEO_EXPECTED_SEC);

  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    setElapsed(0);
  }, [runId]);

  useEffect(() => {
    const t = window.setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => window.clearInterval(t);
  }, [runId]);

  /** For video, widen the asymptote as elapsed grows so the bar keeps moving during long renders. */
  const expectedForCurve = mediaType === "video" ? expectedBase + Math.min(elapsed * 8, 360) : expectedBase;
  const pct = Math.round(asymptoticRatio(elapsed, expectedForCurve) * 100);

  const stage = useMemo(() => {
    if (mediaType === "video") return videoStageHint(videoJobStatus, elapsed);
    return imageStageHint(elapsed);
  }, [mediaType, videoJobStatus, elapsed]);

  const label = mediaType === "video" ? "Generating video" : "Generating image";

  return (
    <div className="rounded-lg border border-violet-200 dark:border-violet-800 bg-violet-50/90 dark:bg-violet-950/50 p-3 space-y-3" role="status" aria-live="polite">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="text-sm font-medium text-violet-900 dark:text-violet-100">{label}</div>
        {onCancel && (
          <button
            type="button"
            onClick={() => onCancel()}
            className="text-xs font-medium px-2.5 py-1 rounded-md border border-violet-300 dark:border-violet-600 text-violet-800 dark:text-violet-200 hover:bg-violet-100 dark:hover:bg-violet-900/80"
          >
            Cancel
          </button>
        )}
      </div>

      <div className="h-2 rounded-full bg-violet-200/70 dark:bg-violet-900/80 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-500 transition-[width] duration-700 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs text-violet-800/95 dark:text-violet-200/90">
        <span>{stage}</span>
        <span className="text-violet-700/80 dark:text-violet-300/75 tabular-nums">{elapsed}s elapsed</span>
      </div>

      <p className="text-[11px] text-violet-700/85 dark:text-violet-400/85">
        {mediaType === "video"
          ? "Video models often take 1–8+ minutes. You can cancel and try again later if needed."
          : "Typically 15–45 seconds; complex prompts may take longer."}
      </p>
    </div>
  );
}

export interface AiGenerationErrorPanelProps {
  message: string;
  onRetry: () => void;
  onDismiss?: () => void;
  title?: string;
}

/**
 * Error surface with retry + optional auto-dismiss after 30s for transient messages.
 */
export function AiGenerationErrorPanel({ message, onRetry, onDismiss, title = "Generation failed" }: AiGenerationErrorPanelProps) {
  /**
   * Keep a stable ref to onDismiss so the timer effect doesn't re-run when the
   * parent re-renders with a new inline arrow (which would restart the 30s window
   * on every render and effectively prevent auto-dismiss from ever firing).
   */
  const onDismissRef = useRef(onDismiss);
  useEffect(() => {
    onDismissRef.current = onDismiss;
  });

  useEffect(() => {
    if (!onDismissRef.current) return undefined;
    const id = window.setTimeout(() => onDismissRef.current?.(), 30_000);
    return () => window.clearTimeout(id);
    // Intentionally depend only on `message`: a new message is the signal that
    // a fresh error arrived and the 30s window should restart.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message]);

  return (
    <div
      role="alert"
      className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/35 p-3 space-y-2"
    >
      <div className="flex items-start gap-2">
        <span className="mt-0.5 text-red-600 dark:text-red-400 shrink-0" aria-hidden>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-red-800 dark:text-red-200">{title}</p>
          <p className="text-xs text-red-700 dark:text-red-300/95 mt-1 whitespace-pre-wrap break-words">{message}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onRetry}
          className="text-xs font-medium px-3 py-1.5 rounded-md bg-red-600 text-white hover:bg-red-700"
        >
          Retry
        </button>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="text-xs font-medium px-3 py-1.5 rounded-md border border-red-300 dark:border-red-700 text-red-800 dark:text-red-200 hover:bg-red-100 dark:hover:bg-red-900/40"
          >
            Dismiss
          </button>
        )}
      </div>
      {onDismiss && <p className="text-[10px] text-red-600/80 dark:text-red-400/70">Dismisses automatically in 30s.</p>}
    </div>
  );
}
