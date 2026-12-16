"use client";

import { logBackgroundError } from "@/lib/log-background-error";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, useEffect } from "react";
import { normalizeMarketingWebsiteUrl } from "@/lib/public-url-validation";
import { gtagEvent } from "@/lib/analytics/gtag";
import { parseScanFindings } from "@/lib/prospect-scan-findings";
import { BUSINESS_TRIAL_DAYS, businessSignupUrl } from "@/lib/business-product";
import { agencySignupUrl } from "@/lib/signup-url";

type ScanStage = "idle" | "seo" | "social" | "score" | "done" | "error";
/** Whose site was scanned decides which product we point to. */
type ScanAudience = "client" | "own";

const SCAN_AUDIENCE_OPTIONS: { id: ScanAudience; label: string }[] = [
  { id: "client", label: "A client's business" },
  { id: "own", label: "My own business" },
];

export default function PulseScanPage() {
  return (
    <Suspense fallback={<div className="min-h-[80vh] flex items-center justify-center"><div className="w-8 h-8 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" /></div>}>
      <PulseScanContent />
    </Suspense>
  );
}

function PulseScanContent() {
  const searchParams = useSearchParams();
  const [url, setUrl] = useState("");
  const [email, setEmail] = useState("");
  const [stage, setStage] = useState<ScanStage>("idle");
  const [error, setError] = useState<string | null>(null);
  const [audience, setAudience] = useState<ScanAudience>("client");
  const [result, setResult] = useState<{
    id: string;
    score: number;
    breakdown?: Record<string, unknown>;
  } | null>(null);

  // Prevent any injected Turnstile scripts from running
  useEffect(() => {
    if (typeof window !== "undefined" && (window as unknown as { turnstile?: unknown }).turnstile) {
      delete (window as unknown as { turnstile?: unknown }).turnstile;
    }
  }, []);

  useEffect(() => {
    const scanId = searchParams.get("scanId")?.trim();
    if (!scanId || !/^[a-zA-Z0-9_-]+$/.test(scanId)) return;
    let cancelled = false;
    void fetch(`/api/public/prospect-scan?id=${encodeURIComponent(scanId)}`)
      .then((r) => r.json().catch(() => ({})))
      .then((data: Record<string, unknown>) => {
        if (cancelled) return;
        if (typeof data.score !== "number" || typeof data.id !== "string") return;
        setResult({
          id: data.id,
          score: Math.round(data.score),
          breakdown:
            typeof data.breakdown === "object" && data.breakdown !== null
              ? (data.breakdown as Record<string, unknown>)
              : undefined,
        });
        if (typeof data.websiteUrl === "string") setUrl(data.websiteUrl);
        setStage("done");
      })
      .catch((e) => logBackgroundError("background", e));
    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  const runScan = async () => {
    setError(null);
    setResult(null);
    const trimmed = url.trim();
    if (!trimmed) {
      setError("Please enter a website URL.");
      return;
    }
    const normalized = normalizeMarketingWebsiteUrl(trimmed);
    if (!normalized.ok) {
      setError(normalized.error);
      return;
    }
    setStage("seo");
    gtagEvent("pulse_check_start", { source: "pulse_scan" });
    const timers = [
      setTimeout(() => setStage("social"), 900),
      setTimeout(() => setStage("score"), 1800),
    ];
    try {
      const res = await fetch("/api/public/prospect-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          websiteUrl: normalized.url,
          email: email.trim() || undefined,
        }),
      });
      timers.forEach(clearTimeout);
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) {
        setError(
          "You've reached the free scan limit (3 per day per IP). Try again tomorrow or sign up for unlimited scans.",
        );
        setStage("error");
        return;
      }
      if (!res.ok) {
        timers.forEach(clearTimeout);
        setError(typeof data.error === "string" ? data.error : "Scan failed. Check the URL and try again.");
        setStage("error");
        return;
      }
      const idOk = typeof data.id === "string" && /^[a-zA-Z0-9_-]+$/.test(data.id) && data.id.length >= 8;
      const scoreVal = data.score;
      const scoreOk = typeof scoreVal === 'number' && Number.isFinite(scoreVal);

      if (!idOk || !scoreOk) {
        timers.forEach(clearTimeout);
        setError("Scan finished but we could not read the result. Please try again.");
        setStage("error");
        return;
      }

      setResult({
        id: data.id as string,
        score: Math.round(scoreVal),
        breakdown: typeof data.breakdown === 'object' && data.breakdown !== null ? (data.breakdown as Record<string, unknown>) : undefined,
      });
      setStage("done");
      gtagEvent("pulse_check_complete", {
        source: "pulse_scan",
        score: Math.round(scoreVal),
        scan_id: data.id as string,
      });
    } catch {
      timers.forEach(clearTimeout);
      setError("Network error. Please try again.");
      setStage("error");
    }
  };

  const b = result?.breakdown ?? {};
  const seo = typeof b.seoScore === "number" ? b.seoScore : 0;
  const social = typeof b.socialCoverage === "number" ? b.socialCoverage : 0;
  const brand = typeof b.brandCompleteness === "number" ? b.brandCompleteness : 0;
  const score = result?.score ?? 0;
  const scoreColor = score >= 70 ? "text-emerald-400" : score >= 40 ? "text-amber-400" : "text-rose-400";

  const signupAfterScanHref = agencySignupUrl({ ref: "pulse-scan", email, scanId: result?.id });

  const { quickWins: suggestions, strengths } = parseScanFindings(result?.breakdown);

  const scanSteps = [
    { key: "seo", label: "Analyzing website", icon: "M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" },
    { key: "social", label: "Detecting social presence", icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" },
    { key: "score", label: "Computing score", icon: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" },
  ];
  const isScanning = stage === "seo" || stage === "social" || stage === "score";

  return (
    <div className="min-h-[80vh] px-4 py-16 sm:py-24">
      <div className="max-w-2xl mx-auto text-center space-y-8">
        <div className="space-y-4">
          <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-400/20 text-xs font-semibold uppercase tracking-[0.15em] text-indigo-400">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
            Free tool
          </span>
          <h1 className="text-4xl sm:text-5xl font-extrabold text-white tracking-tight leading-[1.1]">
            Digital Pulse<br />
            <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-fuchsia-400 bg-clip-text text-transparent">Check</span>
          </h1>
          <p className="text-lg text-slate-400 max-w-md mx-auto leading-relaxed">
            Discover your brand&apos;s online presence score in seconds — no signup required. Free scans are limited to 3 per 24 hours per network.
          </p>
        </div>

        {stage !== "done" && (
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-sm p-6 sm:p-8 text-left space-y-5 shadow-2xl shadow-black/20">
            {/* Form always visible to show user data, but inputs only editable when idle/error */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">Website URL</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" /></svg>
                </span>
                {(stage === "idle" || stage === "error") ? (
                  <input
                    type="url"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://yourbrand.com"
                    className="w-full rounded-xl border border-white/10 bg-white/[0.06] pl-11 pr-4 py-3.5 text-white placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-colors"
                  />
                ) : (
                  <div className="w-full rounded-xl border border-white/10 bg-white/[0.06] pl-11 pr-4 py-3.5 text-slate-300 flex items-center">
                    {url}
                  </div>
                )}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">
                Email <span className="text-slate-500 font-normal">(optional — for detailed report)</span>
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                </span>
                {(stage === "idle" || stage === "error") ? (
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full rounded-xl border border-white/10 bg-white/[0.06] pl-11 pr-4 py-3.5 text-white placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 outline-none transition-colors"
                  />
                ) : (
                  <div className="w-full rounded-xl border border-white/10 bg-white/[0.06] pl-11 pr-4 py-3.5 text-slate-300 flex items-center">
                    {email || "(not provided)"}
                  </div>
                )}
              </div>
            </div>
            {(stage === "idle" || stage === "error") && (
              <button
                type="button"
                onClick={runScan}
                className="w-full rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 bg-[length:200%_auto] py-3.5 text-sm font-semibold text-white hover:bg-right transition-all duration-500 shadow-lg shadow-indigo-500/25 ring-1 ring-white/10"
              >
                Scan now
              </button>
            )}
            {isScanning && (
              <div className="py-8 space-y-6">
                <div className="flex justify-center">
                  <div className="relative w-16 h-16">
                    <div className="absolute inset-0 rounded-full border-2 border-indigo-500/20" />
                    <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-indigo-400 animate-spin" />
                    <div className="absolute inset-2 rounded-full border-2 border-transparent border-t-violet-400 animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }} />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-3 h-3 rounded-full bg-indigo-400 animate-pulse" />
                    </div>
                  </div>
                </div>
                <div className="space-y-3 max-w-xs mx-auto">
                  {scanSteps.map((s) => {
                    const stepIdx = scanSteps.findIndex((x) => x.key === s.key);
                    const activeIdx = scanSteps.findIndex((x) => x.key === stage);
                    const isDone = stepIdx < activeIdx;
                    const isActive = stepIdx === activeIdx;
                    return (
                      <div key={s.key} className={`flex items-center gap-3 transition-all duration-300 ${isActive ? 'opacity-100' : isDone ? 'opacity-60' : 'opacity-30'}`}>
                        <div className={`flex h-7 w-7 items-center justify-center rounded-lg shrink-0 transition-colors ${isDone ? 'bg-emerald-500/20 text-emerald-400' : isActive ? 'bg-indigo-500/20 text-indigo-400' : 'bg-white/5 text-slate-600'}`}>
                          {isDone ? (
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                          ) : (
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d={s.icon} /></svg>
                          )}
                        </div>
                        <span className={`text-sm ${isActive ? 'text-white font-medium' : isDone ? 'text-slate-400' : 'text-slate-600'}`}>
                          {s.label}{isActive ? '...' : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            {error && (stage === "idle" || stage === "error") && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20">
                <svg className="w-4 h-4 text-rose-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
                <p className="text-sm text-rose-400">{error}</p>
              </div>
            )}
          </div>
        )}

        {stage === "done" && result && (
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-sm p-8 sm:p-10 space-y-8 shadow-2xl shadow-black/20">
            <div className="flex flex-col items-center gap-5">
              <div className="relative w-40 h-40">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="7" />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={`${(score / 100) * 264} 264`}
                    stroke={`url(#prospect-grad)`}
                    style={{ transition: 'stroke-dasharray 1s ease' }}
                  />
                  <defs>
                    <linearGradient id="prospect-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor={score >= 70 ? '#10b981' : score >= 40 ? '#f59e0b' : '#f43f5e'} />
                      <stop offset="100%" stopColor={score >= 70 ? '#14b8a6' : score >= 40 ? '#f97316' : '#fb923c'} />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className={`text-5xl font-extrabold tabular-nums ${scoreColor}`}>{score}</span>
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mt-1">/ 100</span>
                </div>
              </div>
              <p className="text-slate-400 text-sm font-medium">Composite presence score</p>
            </div>
            <div className="grid gap-5 text-left">
              {[
                { label: "SEO", val: seo, icon: "M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9", color: "from-blue-400 to-cyan-400" },
                { label: "Social coverage", val: social, icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z", color: "from-violet-400 to-purple-400" },
                { label: "Brand completeness", val: brand, icon: "M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z", color: "from-fuchsia-400 to-pink-400" },
              ].map((row) => (
                <div key={row.label} className="flex items-center gap-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.06] border border-white/10 shrink-0">
                    <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d={row.icon} /></svg>
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-slate-300 font-medium">{row.label}</span>
                      <span className="tabular-nums text-white font-bold">{Math.round(row.val)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/[0.08] overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${row.color}`}
                        style={{ width: `${Math.min(100, Math.max(0, row.val))}%`, transition: 'width 0.8s ease' }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {suggestions.length > 0 && (
              <div className="text-left rounded-xl bg-white/[0.04] border border-white/[0.08] p-5">
                <p className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <svg className="w-3.5 h-3.5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                  Quick wins
                </p>
                <ul className="text-sm text-slate-300 space-y-2.5">
                  {suggestions.map((s) => (
                    <li key={s} className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-indigo-400 shrink-0" />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {strengths.length > 0 && (
              <div className="text-left rounded-xl bg-emerald-500/[0.06] border border-emerald-400/15 p-5">
                <p className="text-xs font-bold text-emerald-300 uppercase tracking-wider mb-3">
                  What&apos;s working
                </p>
                <ul className="text-sm text-slate-300 space-y-2.5">
                  {strengths.map((s) => (
                    <li key={s} className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="pt-6 border-t border-white/[0.08] space-y-4">
              <div role="radiogroup" aria-label="Whose business is this?" className="space-y-2">
                <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Whose business is this?</p>
                <div className="grid grid-cols-2 gap-2">
                  {SCAN_AUDIENCE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={audience === opt.id}
                      onClick={() => {
                        setAudience(opt.id);
                        gtagEvent("pulse_scan_audience", { audience: opt.id });
                      }}
                      className={`rounded-xl border py-2.5 text-sm font-semibold transition-colors ${
                        audience === opt.id
                          ? "border-indigo-400 bg-indigo-500/15 text-white"
                          : "border-white/15 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              {audience === "own" ? (
                <>
                  <p className="text-slate-300 text-sm font-medium">
                    Sabuji Social OS is built for a single business: posts, leads, customer messages and deals in one place. Try the Scale plan free for {BUSINESS_TRIAL_DAYS} days, no card needed.
                  </p>
                  <a
                    href={businessSignupUrl()}
                    className="inline-flex w-full justify-center rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 py-3.5 text-sm font-bold text-white hover:opacity-95 transition-opacity shadow-lg shadow-indigo-500/30 ring-1 ring-white/10"
                  >
                    Start your {BUSINESS_TRIAL_DAYS}-day free trial
                  </a>
                  <Link
                    href="/business"
                    className="inline-flex w-full justify-center rounded-xl bg-white text-slate-900 py-3 text-sm font-semibold hover:bg-slate-100 transition-colors shadow-md shadow-black/10"
                  >
                    See Sabuji Social OS
                  </Link>
                </>
              ) : (
                <>
                  <p className="text-slate-300 text-sm font-medium">
                    This free check reads the homepage only. A free agency account lets you run a SWOT, competitor benchmarks and a strategy brief for your brand, using its monthly AI credits.
                  </p>
                  <Link
                    href={signupAfterScanHref}
                    className="inline-flex w-full justify-center rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 py-3.5 text-sm font-bold text-white hover:opacity-95 transition-opacity shadow-lg shadow-indigo-500/30 ring-1 ring-white/10"
                  >
                    Get your full AI Pulse Report
                  </Link>
                  <Link
                    href={signupAfterScanHref}
                    className="inline-flex w-full justify-center rounded-xl bg-white text-slate-900 py-3 text-sm font-semibold hover:bg-slate-100 transition-colors shadow-md shadow-black/10"
                  >
                    Create free account
                  </Link>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== "undefined") {
                    window.dispatchEvent(new CustomEvent("open-pulse-chatbot"));
                  }
                }}
                className="inline-flex w-full justify-center rounded-xl border border-white/15 bg-white/[0.04] py-3 text-sm font-medium text-slate-200 hover:bg-white/[0.08] transition-colors"
              >
                Or chat with our team
              </button>
              <button
                type="button"
                onClick={() => {
                  setStage("idle");
                  setResult(null);
                  setError(null);
                }}
                className="mt-1 text-sm text-slate-500 hover:text-slate-300 w-full"
              >
                Scan another site
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
