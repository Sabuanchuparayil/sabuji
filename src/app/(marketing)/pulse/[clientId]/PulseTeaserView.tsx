"use client";

import Link from "next/link";
import type { PulseTeaserData } from "../../teaser-types";

const DIMENSION_LABELS: Record<string, string> = {
  contentQuality: "Content Quality",
  postingConsistency: "Posting Consistency",
  engagementRate: "Engagement Rate",
  seoHealth: "SEO Health",
  brandVoiceConsistency: "Brand Voice",
  competitorGap: "Competitor Gap",
};

function scoreColor(score: number) {
  if (score >= 70) return "text-emerald-400";
  if (score >= 50) return "text-amber-400";
  return "text-rose-400";
}

function scoreBgGradient(score: number) {
  if (score >= 70) return "from-emerald-500/20 to-emerald-500/5";
  if (score >= 50) return "from-amber-500/20 to-amber-500/5";
  return "from-rose-500/20 to-rose-500/5";
}

function scoreRingColor(score: number) {
  if (score >= 70) return "#10b981";
  if (score >= 50) return "#f59e0b";
  return "#f43f5e";
}

function scoreAccessibleLabel(score: number): string {
  if (score >= 70) return "Good";
  if (score >= 50) return "Fair";
  return "Needs Improvement";
}

function ScoreRing({ score }: { score: number }) {
  const size = 160;
  const strokeW = 8;
  const r = (size - strokeW * 2) / 2;
  const circ = 2 * Math.PI * r;
  const filled = (score / 100) * circ;
  const color = scoreRingColor(score);

  return (
    <div className="relative" style={{ width: size, height: size }} role="img" aria-label={`Score: ${score} out of 100 — ${scoreAccessibleLabel(score)}`}>
      <svg
        className="-rotate-90"
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={strokeW}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeW}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circ}`}
          className="transition-all duration-1000"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-4xl font-extrabold tabular-nums ${scoreColor(score)}`}>
          {score}
        </span>
        <span className="text-xs text-slate-400 font-medium">/100</span>
      </div>
    </div>
  );
}

function DimensionBar({ label, value }: { label: string; value: number }) {
  const color = scoreRingColor(value);
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-medium text-slate-300">{label}</span>
        <span className="text-xs font-bold tabular-nums" style={{ color }}>
          {value}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${value}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

export function PulseTeaserView({ data }: { data: PulseTeaserData }) {
  const bd = data.breakdown;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-900 to-slate-800">
      <div className="max-w-2xl mx-auto px-5 py-16 sm:py-24">
        {/* Header */}
        <div className="text-center mb-12">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400 mb-3">
            Pulse Report
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white mb-3">
            {data.businessName}
          </h1>
          <p className="text-sm text-slate-400">
            {data.industry}
            {data.generatedAt && (
              <>
                {" · "}
                Generated {new Date(data.generatedAt).toLocaleDateString(undefined, {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </>
            )}
          </p>
        </div>

        {/* Score Ring */}
        <div className="flex justify-center mb-10">
          <div className={`rounded-3xl bg-gradient-to-b ${scoreBgGradient(data.presenceScore)} p-8`}>
            <ScoreRing score={data.presenceScore} />
            {data.scoreLabel && (
              <p className="text-center text-sm font-semibold text-slate-300 mt-3 capitalize">
                {data.scoreLabel}
              </p>
            )}
            {data.percentileVsBenchmark && (
              <p className="text-center text-xs text-slate-400 mt-1 capitalize">
                {data.percentileVsBenchmark} in industry
              </p>
            )}
          </div>
        </div>

        {/* Breakdown bars */}
        {bd && (
          <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm p-6 mb-8">
            <h2 className="text-sm font-bold text-white mb-5">Score Breakdown</h2>
            <div className="space-y-4">
              {Object.entries(bd).map(([key, val]) => {
                if (val == null) return null;
                return (
                  <DimensionBar
                    key={key}
                    label={DIMENSION_LABELS[key] ?? key}
                    value={val}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 mb-10">
          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-5 text-center">
            <p className="text-3xl font-extrabold text-emerald-400 tabular-nums">
              {data.strengthCount}
            </p>
            <p className="text-xs font-medium text-emerald-300 mt-1">Strengths found</p>
          </div>
          <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 p-5 text-center">
            <p className="text-3xl font-extrabold text-amber-400 tabular-nums">
              {data.gapCount}
            </p>
            <p className="text-xs font-medium text-amber-300 mt-1">Gaps identified</p>
          </div>
        </div>

        {/* Trend */}
        {data.trend && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 mb-8 text-center">
            <p className="text-sm text-slate-300">
              Trend:{" "}
              <span className="font-semibold text-white capitalize">{data.trend}</span>
            </p>
          </div>
        )}

        {/* CTA */}
        <div className="rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-500/15 to-violet-500/10 p-6 sm:p-8 text-center">
          <p className="text-sm text-slate-300 mb-5">{data.cta}</p>
          <Link
            href="/pulse-scan"
            className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl text-sm font-bold shadow-lg shadow-indigo-500/30 hover:from-indigo-500 hover:to-violet-500 transition-all"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M13 10V3L4 14h7v7l9-11h-7z"
              />
            </svg>
            Run your own free Pulse Check
          </Link>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-slate-500 mt-10">
          Powered by{" "}
          <Link href="/" className="text-indigo-400 hover:text-indigo-300 transition-colors">
            Sabuji
          </Link>{" "}
          — AI-powered growth intelligence
        </p>
      </div>
    </div>
  );
}
