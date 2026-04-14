"use client";

import Link from "next/link";
import type { StrategyTeaserData } from "../../teaser-types";

const PLATFORM_ICONS: Record<string, string> = {
  instagram: "📸",
  facebook: "📘",
  linkedin: "💼",
  twitter: "𝕏",
  tiktok: "🎵",
  youtube: "▶️",
  pinterest: "📌",
};

function StatCard({
  value,
  label,
  gradient,
}: {
  value: number | string;
  label: string;
  gradient: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-white/10 bg-gradient-to-br ${gradient} p-5 text-center`}
    >
      <p className="text-3xl font-extrabold text-white tabular-nums">{value}</p>
      <p className="text-xs font-medium text-white/70 mt-1">{label}</p>
    </div>
  );
}

export function StrategyTeaserView({ data }: { data: StrategyTeaserData }) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-900 to-slate-800">
      <div className="max-w-2xl mx-auto px-5 py-16 sm:py-24">
        {/* Header */}
        <div className="text-center mb-12">
          <p className="text-xs font-semibold uppercase tracking-wider text-violet-400 mb-3">
            90-Day Marketing Strategy
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white mb-3">
            {data.businessName}
          </h1>
          <p className="text-sm text-slate-400">{data.industry}</p>
        </div>

        {/* Strategy Title */}
        <div className="rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-500/15 to-violet-500/10 p-6 sm:p-8 text-center mb-10">
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            {data.strategyTitle}
          </h2>
        </div>

        {/* Executive Summary */}
        {data.executiveSummary && (
          <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm p-6 mb-8">
            <h3 className="text-sm font-bold text-white mb-3">
              Executive Summary
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              {data.executiveSummary}
              {data.executiveSummary.length >= 495 && "…"}
            </p>
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-10">
          <StatCard
            value={data.platformCount}
            label="Platforms"
            gradient="from-indigo-500/20 to-indigo-500/5"
          />
          <StatCard
            value={data.contentPillarCount}
            label="Content Pillars"
            gradient="from-violet-500/20 to-violet-500/5"
          />
          <StatCard
            value={data.keyMessageCount}
            label="Key Messages"
            gradient="from-fuchsia-500/20 to-fuchsia-500/5"
          />
          <StatCard
            value={data.milestoneCount}
            label="Milestones"
            gradient="from-emerald-500/20 to-emerald-500/5"
          />
        </div>

        {/* Platforms */}
        {data.platforms.length > 0 && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6 mb-8">
            <h3 className="text-sm font-bold text-white mb-4">
              Platform Coverage
            </h3>
            <div className="flex flex-wrap gap-3">
              {data.platforms.map((p) => (
                <span
                  key={p}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 text-sm font-medium text-white capitalize border border-white/5"
                >
                  <span>{PLATFORM_ICONS[p.toLowerCase()] ?? "🌐"}</span>
                  {p}
                </span>
              ))}
            </div>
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
            Generate your own AI strategy
          </Link>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-slate-500 mt-10">
          Powered by{" "}
          <Link
            href="/"
            className="text-indigo-400 hover:text-indigo-300 transition-colors"
          >
            Sabuji
          </Link>{" "}
          — AI-powered growth intelligence
        </p>
      </div>
    </div>
  );
}
