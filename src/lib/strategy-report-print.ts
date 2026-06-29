import { escapeHtml } from "@/lib/pulse-report-print";
import { formatImplementationTimeline, formatStrategyFieldValue, parseBudgetAllocation, formatBudgetAllocationValue } from "@/lib/strategy-field-format";

type Strategy = {
  strategyTitle: string;
  executiveSummary: string;
  competitorAnalysis?: string;
  targetAudienceProfile?: string;
  contentThemes: string[];
  contentPillars?: Array<{ name: string; allocationPercent: number; description: string }>;
  keyMessages: string[];
  platformStrategies: Record<string, unknown>;
  budgetAllocation: Record<string, unknown>;
  expectedResults: Record<string, unknown>;
  implementationTimeline: string;
  keyMilestones: string[];
  predictions?: Array<{
    predictionType: string;
    timeframe: string;
    predictedValue: number;
    confidence: number;
  }>;
};

export function buildStrategyPrintHtml(
  businessName: string,
  strategy: Strategy,
): string {
  const esc = escapeHtml;
  const ps =
    strategy.platformStrategies && typeof strategy.platformStrategies === "object"
      ? (strategy.platformStrategies as Record<string, { tactics?: string[]; contentTypes?: string[]; frequency?: string; bestTimes?: string; postsPerWeek?: number }>)
      : {};
  const ba =
    strategy.budgetAllocation && typeof strategy.budgetAllocation === "object"
      ? (strategy.budgetAllocation as Record<string, unknown>)
      : {};
  const er =
    strategy.expectedResults && typeof strategy.expectedResults === "object"
      ? (strategy.expectedResults as Record<string, unknown>)
      : {};

  const fmtKey = (k: string) =>
    k.replace(/([A-Z])/g, " $1").replace(/_/g, " ").trim();

  const fmtVal = (v: unknown): string => formatStrategyFieldValue(v);
  const timelineText = formatImplementationTimeline(strategy.implementationTimeline, strategy.keyMilestones ?? []);

  let html = `
    <h1>${esc(strategy.strategyTitle)}</h1>
    <p style="color:#64748b;margin-bottom:1.5rem">90-Day Marketing Strategy for <strong>${esc(businessName)}</strong></p>

    <h2>Executive Summary</h2>
    <p style="white-space:pre-wrap;line-height:1.7">${esc(strategy.executiveSummary)}</p>
  `;

  if (strategy.targetAudienceProfile) {
    html += `
      <h2>Target Audience</h2>
      <p style="white-space:pre-wrap;line-height:1.7">${esc(strategy.targetAudienceProfile)}</p>
    `;
  }

  if (strategy.competitorAnalysis) {
    html += `
      <h2>Competitor Analysis</h2>
      <p style="white-space:pre-wrap;line-height:1.7">${esc(strategy.competitorAnalysis)}</p>
    `;
  }

  const themes = (strategy.contentThemes ?? []).filter(Boolean);
  if (themes.length > 0) {
    html += `
      <h2>Content Themes</h2>
      <ul>${themes.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
    `;
  }

  if (strategy.contentPillars && strategy.contentPillars.length > 0) {
    html += `<h2>Content Pillars</h2>`;
    for (const p of strategy.contentPillars) {
      if (!p) continue;
      html += `
        <div class="card" style="background:#f8fafc;padding:0.75rem 1rem;margin:0.5rem 0;border-radius:0.5rem;border-left:3px solid #6366f1">
          <div style="display:flex;justify-content:space-between;align-items:baseline">
            <strong>${esc(p.name)}</strong>
            <span style="color:#6366f1;font-weight:600">${p.allocationPercent}%</span>
          </div>
          <p style="color:#64748b;margin-top:0.25rem">${esc(p.description)}</p>
        </div>
      `;
    }
  }

  const msgs = (strategy.keyMessages ?? []).filter(Boolean);
  if (msgs.length > 0) {
    html += `
      <h2>Key Messages</h2>
      <ul>${msgs.map((m) => `<li>${esc(m)}</li>`).join("")}</ul>
    `;
  }

  if (Object.keys(ps).length > 0) {
    html += `<h2>Platform Strategies</h2>`;
    for (const [platform, data] of Object.entries(ps)) {
      html += `<div class="card" style="background:#f0f9ff;padding:0.75rem 1rem;margin:0.5rem 0;border-radius:0.5rem;border-left:3px solid #0ea5e9">`;
      html += `<h3 style="text-transform:capitalize;margin:0 0 0.25rem">${esc(platform)}</h3>`;
      if (data?.tactics?.length)
        html += `<p style="margin:0.15rem 0"><strong>Tactics:</strong> ${esc(data.tactics.join(", "))}</p>`;
      if (data?.contentTypes?.length)
        html += `<p style="margin:0.15rem 0"><strong>Content:</strong> ${esc(data.contentTypes.join(", "))}</p>`;
      if (data?.frequency)
        html += `<p style="margin:0.15rem 0"><strong>Frequency:</strong> ${esc(data.frequency)}</p>`;
      if (typeof data?.postsPerWeek === "number" && data.postsPerWeek > 0)
        html += `<p style="margin:0.15rem 0;color:#4f46e5;font-weight:600">${data.postsPerWeek} post${data.postsPerWeek !== 1 ? "s" : ""}/week</p>`;
      if (data?.bestTimes)
        html += `<p style="margin:0.15rem 0"><strong>Best times:</strong> ${esc(data.bestTimes)}</p>`;
      html += `</div>`;
    }
  }

  if (Object.keys(ba).length > 0) {
    const budgetEntries = parseBudgetAllocation(ba);
    html += `<h2>Budget Allocation</h2><p style="color:#64748b;font-size:0.85rem;margin:-0.5rem 0 1rem">Recommended split of your monthly marketing budget</p>`;
    html += `<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:0.5rem">`;
    for (const entry of budgetEntries) {
      const display = formatBudgetAllocationValue(entry) || fmtVal(ba[entry.key]);
      html += `
        <div class="card" style="background:#f8fafc;padding:0.75rem;border-radius:0.5rem;border:1px solid #e2e8f0">
          <p style="font-size:0.8rem;color:#334155;margin:0 0 0.25rem">${esc(entry.label)}</p>
          <p style="font-weight:700;font-size:1.1rem;color:#4f46e5;margin:0">${esc(display)}</p>
        </div>
      `;
    }
    html += `</div>`;
  }

  if (Object.keys(er).length > 0) {
    html += `<h2>Expected Results</h2><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.5rem">`;
    for (const [key, val] of Object.entries(er)) {
      html += `
        <div class="card" style="background:#ecfdf5;padding:0.75rem;border-radius:0.5rem;border:1px solid #a7f3d0">
          <p style="font-size:0.75rem;color:#047857;text-transform:uppercase;letter-spacing:0.05em;margin:0 0 0.25rem">${esc(fmtKey(key))}</p>
          <p style="font-weight:600;margin:0">${esc(fmtVal(val))}</p>
        </div>
      `;
    }
    html += `</div>`;
  }

  if (timelineText) {
    html += `
      <h2>Implementation Timeline</h2>
      <p style="white-space:pre-wrap;line-height:1.7">${esc(timelineText)}</p>
    `;
  }

  const milestones = (strategy.keyMilestones ?? []).filter(Boolean);
  if (milestones.length > 0) {
    html += `
      <h2>Key Milestones</h2>
      <ul>${milestones.map((m) => `<li>${esc(m)}</li>`).join("")}</ul>
    `;
  }

  if (strategy.predictions && strategy.predictions.length > 0) {
    html += `<h2>Predictions</h2><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.5rem">`;
    for (const p of strategy.predictions) {
      if (!p) continue;
      html += `
        <div class="card" style="background:#f8fafc;padding:0.75rem;border-radius:0.5rem;border:1px solid #e2e8f0">
          <p style="font-size:0.8rem;color:#64748b;text-transform:capitalize;margin:0">${esc(p.predictionType)}</p>
          <p style="font-size:1.25rem;font-weight:700;margin:0.25rem 0">${p.predictedValue}</p>
          <p style="font-size:0.75rem;color:#94a3b8;margin:0">${esc(p.timeframe)} · ${p.confidence}% confidence</p>
        </div>
      `;
    }
    html += `</div>`;
  }

  return html;
}
