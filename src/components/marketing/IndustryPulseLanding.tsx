"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { normalizeMarketingWebsiteUrl } from "@/lib/public-url-validation";
import { gtagEvent } from "@/lib/analytics/gtag";
import { parseScanFindings } from "@/lib/prospect-scan-findings";
import type { IndustryPulseConfig } from "@/lib/industry-pulse-configs";
export type { IndustryPulseConfig } from "@/lib/industry-pulse-configs";
export { INDUSTRY_PULSE_CONFIGS } from "@/lib/industry-pulse-configs";

function IndustryPulseScanInner({ config }: { config: IndustryPulseConfig }) {
  const searchParams = useSearchParams();
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [score, setScore] = useState<number | null>(null);
  const [scanId, setScanId] = useState<string | null>(null);
  const [quickWins, setQuickWins] = useState<string[]>([]);

  const runScan = async () => {
    setError(null);
    setScore(null);
    setQuickWins([]);
    const normalized = normalizeMarketingWebsiteUrl(url.trim());
    if (!normalized.ok) {
      setError(normalized.error);
      return;
    }
    setLoading(true);
    gtagEvent("pulse_check_start", { industry: config.slug, source: "industry_landing" });
    try {
      const res = await fetch("/api/public/prospect-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ websiteUrl: normalized.url }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Scan failed. Try again.");
        return;
      }
      if (typeof data.score !== "number" || typeof data.id !== "string") {
        setError("Could not read scan result.");
        return;
      }
      const rounded = Math.round(data.score);
      setScore(rounded);
      setScanId(data.id);
      setQuickWins(parseScanFindings(data.breakdown).quickWins);
      gtagEvent("pulse_check_complete", {
        industry: config.slug,
        score: rounded,
        scan_id: data.id,
      });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const severity =
    score == null
      ? ""
      : score < 40
        ? "Critical — your online presence needs urgent attention."
        : score < 60
          ? "Needs work — you're missing customers searching for you online."
          : "Strong start — see the full report to find your next wins.";

  const signupParams = new URLSearchParams({ plan: "launch", coupon: "LAUNCH19" });
  if (scanId) signupParams.set("scanId", scanId);
  const refParam = searchParams.get("ref")?.trim();
  if (refParam) signupParams.set("ref", refParam);
  const signupHref = `/auth/signup?${signupParams.toString()}`;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-indigo-950/40 to-slate-950 text-white">
      <div className="max-w-xl mx-auto px-5 py-16 sm:py-24">
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-400 mb-4">Free Pulse Check</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight mb-4">{config.headline}</h1>
        <p className="text-lg text-slate-300 mb-2">{config.subheadline}</p>
        {config.statLine ? (
          <p className="text-sm text-amber-300/90 mb-6 font-medium">{config.statLine}</p>
        ) : null}
        <p className="text-sm text-slate-400 mb-8 leading-relaxed">{config.body}</p>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm">
          <label htmlFor="pulse-url" className="block text-sm font-medium text-slate-200 mb-2">
            Your website URL
          </label>
          <input
            id="pulse-url"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://yourbusiness.com"
            className="w-full rounded-xl border border-white/15 bg-slate-900/80 px-4 py-3 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void runScan()}
            className="mt-4 w-full rounded-xl bg-indigo-600 py-3 font-semibold hover:bg-indigo-500 disabled:opacity-60 transition-colors"
          >
            {loading ? "Scanning…" : "Check Your Score Free"}
          </button>
          {error ? <p className="mt-3 text-sm text-rose-400">{error}</p> : null}
        </div>

        {score != null ? (
          <div className="mt-8 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-6 text-center">
            <p className="text-sm text-indigo-200 mb-2">Your Presence Score</p>
            <p className="text-5xl font-extrabold tabular-nums text-white">{score}<span className="text-2xl text-slate-400">/100</span></p>
            <p className="mt-3 text-sm text-slate-300">{severity}</p>
            {quickWins.length > 0 && (
              <div className="mt-5 text-left rounded-xl bg-white/[0.04] border border-white/10 p-4">
                <p className="text-xs font-bold text-slate-200 uppercase tracking-wider mb-2">Quick wins</p>
                <ul className="text-sm text-slate-300 space-y-2">
                  {quickWins.map((w) => (
                    <li key={w} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-indigo-400 shrink-0" />
                      {w}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <Link
              href={signupHref}
              className="mt-6 inline-flex w-full justify-center rounded-xl bg-white text-indigo-900 py-3 font-semibold hover:bg-indigo-50"
            >
              Get your full report free →
            </Link>
          </div>
        ) : null}

        <p className="mt-10 text-center text-xs text-slate-500">
          No credit card · 30-second scan · Powered by Sabuji Pro
        </p>
      </div>
    </div>
  );
}

export function IndustryPulseLanding({ config }: { config: IndustryPulseConfig }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-400">
          Loading…
        </div>
      }
    >
      <IndustryPulseScanInner config={config} />
    </Suspense>
  );
}

