"use client";

import { useMemo } from "react";

type Kit = {
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  colorPalette?: { hex: string; name?: string; usage?: string }[];
  typography?: { headingFont?: string; bodyFont?: string; accentFont?: string };
  imageStyle?: {
    lighting?: string;
    composition?: string;
    colorGrading?: string;
    /** API / brand kit may use string[]; forms often use a comma-separated string */
    moodKeywords?: string | string[];
    avoidInImagery?: string | string[];
  };
  voiceDna?: { sampleHeadlines?: string[] };
};

function stringListField(v: string | string[] | undefined, max: number): string[] {
  if (v == null) return [];
  if (Array.isArray(v)) return v.map((s) => String(s).trim()).filter(Boolean).slice(0, max);
  return String(v)
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, max);
}

function avoidFieldDisplay(v: string | string[] | undefined): string {
  if (v == null) return "";
  if (Array.isArray(v)) return v.map((s) => String(s).trim()).filter(Boolean).join(", ");
  return String(v);
}

type Props = {
  brandName: string;
  industry?: string;
  kit: Kit;
};

export function BrandPreviewCard({ brandName, industry, kit }: Props) {
  const swatches = useMemo(() => {
    const fromPalette = (kit.colorPalette ?? []).map((c) => c.hex).filter(Boolean);
    const base = [kit.primaryColor, kit.secondaryColor, kit.accentColor].filter(Boolean) as string[];
    return [...new Set([...fromPalette, ...base])].slice(0, 8);
  }, [kit]);

  const headingFont = kit.typography?.headingFont || "Inter";
  const bodyFont = kit.typography?.bodyFont || "Inter";
  const stylePills = [
    kit.imageStyle?.lighting,
    kit.imageStyle?.composition,
    kit.imageStyle?.colorGrading,
  ].filter(Boolean) as string[];

  const moodTags = stringListField(kit.imageStyle?.moodKeywords, 6);
  const avoidStr = avoidFieldDisplay(kit.imageStyle?.avoidInImagery);

  const headlines = kit.voiceDna?.sampleHeadlines?.filter(Boolean).slice(0, 2) ?? [];

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/50 overflow-hidden">
      <div
        className="px-4 py-3 flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-700"
        style={{
          background: swatches[0] ? `linear-gradient(90deg, ${swatches[0]}22, transparent)` : undefined,
        }}
      >
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-white" style={{ fontFamily: `"${headingFont}", system-ui` }}>
            {brandName}
          </p>
          {industry ? (
            <span className="inline-block mt-1 text-[10px] font-medium uppercase tracking-wide text-slate-500 bg-white/60 dark:bg-slate-800/80 px-2 py-0.5 rounded-full">
              {industry}
            </span>
          ) : null}
        </div>
        <div className="flex gap-1">
          {swatches.slice(0, 5).map((c) => (
            <span key={c} className="w-6 h-6 rounded-md border border-slate-200/80 shadow-sm" style={{ backgroundColor: c }} title={c} />
          ))}
        </div>
      </div>

      <div className="p-4 sm:p-6 max-w-md mx-auto">
        <div
          className="rounded-2xl bg-white dark:bg-slate-950 shadow-lg border border-slate-200/80 dark:border-slate-700 overflow-hidden"
          style={{ borderTop: `3px solid ${swatches[0] || "#6366f1"}` }}
        >
          <div className="p-3 flex items-center gap-2 border-b border-slate-100 dark:border-slate-800">
            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-white" style={{ fontFamily: `"${headingFont}", system-ui` }}>
                {brandName}
              </p>
              <p className="text-[10px] text-slate-500">Sponsored · Preview</p>
            </div>
          </div>
          <div
            className="aspect-[4/3] bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 flex items-end p-3"
            style={{
              backgroundImage: swatches[1] ? `linear-gradient(135deg, ${swatches[0] || "#ccc"}33, ${swatches[1]}55)` : undefined,
            }}
          >
            <p className="text-[10px] text-slate-600 dark:text-slate-300">Mood: {moodTags[0] || "your visual style"}</p>
          </div>
          <div className="p-3 space-y-2">
            <p
              className="text-base font-semibold text-slate-900 dark:text-white leading-snug"
              style={{ fontFamily: `"${headingFont}", system-ui`, color: swatches[0] || undefined }}
            >
              {headlines[0] || "Your next headline in brand voice"}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed" style={{ fontFamily: `"${bodyFont}", system-ui` }}>
              {headlines[1] ||
                "Body copy uses your body font. Keep messaging aligned with lighting, color grading, and movement rules you set above."}
            </p>
            <div className="flex flex-wrap gap-1 pt-1">
              {moodTags.map((t) => (
                <span key={t} className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {(stylePills.length > 0 || avoidStr) && (
        <div className="px-4 pb-4 space-y-2">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Style directives</p>
          <div className="flex flex-wrap gap-1.5">
            {stylePills.map((p) => (
              <span key={p} className="text-xs rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 px-2 py-1 text-slate-700 dark:text-slate-200">
                {p}
              </span>
            ))}
            {avoidStr ? (
              <span className="text-xs rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50/80 dark:bg-rose-950/30 px-2 py-1 text-rose-800 dark:text-rose-200">
                Avoid: {avoidStr}
              </span>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
