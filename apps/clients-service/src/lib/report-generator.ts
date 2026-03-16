export interface ReportData {
  clientName: string;
  agencyName?: string;
  agencyLogo?: string;
  period: { start: string; end: string };
  metrics: {
    impressions: number;
    clicks: number;
    engagements: number;
    conversions: number;
    spend: number;
    revenue: number | null;
    ctr: number;
    cpc: number;
    roi: number | null;
  };
  platformBreakdown: Array<{
    platform: string;
    impressions: number;
    engagements: number;
    spend: number;
  }>;
  contentStats: {
    total: number;
    published: number;
    scheduled: number;
    topPerforming: Array<{ title: string; platform: string; engagements: number }>;
  };
  milestoneProgress: Array<{
    title: string;
    status: string;
    targetDate: string;
    kpiTarget?: string;
    kpiActual?: string;
  }>;
  competitorAlerts: number;
  aiNarrative?: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatNumber(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toLocaleString("en-US");
}

function formatCurrency(n: number): string {
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatPercent(n: number): string {
  return n.toFixed(2) + "%";
}

function statusBadgeColor(status: string): { bg: string; text: string } {
  switch (status.toLowerCase()) {
    case "completed": return { bg: "#dcfce7", text: "#166534" };
    case "in_progress": return { bg: "#dbeafe", text: "#1e40af" };
    case "missed": return { bg: "#fee2e2", text: "#991b1b" };
    default: return { bg: "#f3f4f6", text: "#374151" };
  }
}

function statusLabel(status: string): string {
  switch (status.toLowerCase()) {
    case "completed": return "Completed";
    case "in_progress": return "In Progress";
    case "missed": return "Missed";
    case "pending": return "Pending";
    default: return status;
  }
}

export function generateReportHtml(data: ReportData): string {
  const generatedAt = new Date().toLocaleString("en-US", {
    dateStyle: "long",
    timeStyle: "short",
  });

  const periodStart = new Date(data.period.start).toLocaleDateString("en-US", { dateStyle: "medium" });
  const periodEnd = new Date(data.period.end).toLocaleDateString("en-US", { dateStyle: "medium" });

  const logoHtml = data.agencyLogo
    ? `<img src="${escapeHtml(data.agencyLogo)}" alt="${escapeHtml(data.agencyName || "")}" style="height:40px;max-width:180px;object-fit:contain;" />`
    : "";

  const agencyDisplay = data.agencyName ? escapeHtml(data.agencyName) : "";

  const metricCards = [
    { label: "Impressions", value: formatNumber(data.metrics.impressions) },
    { label: "Clicks", value: formatNumber(data.metrics.clicks) },
    { label: "Engagements", value: formatNumber(data.metrics.engagements) },
    { label: "Conversions", value: formatNumber(data.metrics.conversions) },
    { label: "Spend", value: formatCurrency(data.metrics.spend) },
    {
      label: "ROI",
      value: data.metrics.roi !== null ? formatPercent(data.metrics.roi) : "N/A",
    },
  ];

  const metricGridHtml = metricCards
    .map(
      (m) => `
      <div class="metric-card">
        <div class="metric-label">${m.label}</div>
        <div class="metric-value">${m.value}</div>
      </div>`
    )
    .join("");

  const platformRowsHtml = data.platformBreakdown
    .map(
      (p) => `
      <tr>
        <td>${escapeHtml(p.platform)}</td>
        <td class="num">${formatNumber(p.impressions)}</td>
        <td class="num">${formatNumber(p.engagements)}</td>
        <td class="num">${formatCurrency(p.spend)}</td>
      </tr>`
    )
    .join("");

  const topContentHtml = data.contentStats.topPerforming
    .map(
      (c) => `
      <tr>
        <td>${escapeHtml(c.title)}</td>
        <td>${escapeHtml(c.platform)}</td>
        <td class="num">${formatNumber(c.engagements)}</td>
      </tr>`
    )
    .join("");

  const milestoneRowsHtml = data.milestoneProgress
    .map((m) => {
      const badge = statusBadgeColor(m.status);
      const targetDate = new Date(m.targetDate).toLocaleDateString("en-US", { dateStyle: "medium" });
      return `
      <tr>
        <td>${escapeHtml(m.title)}</td>
        <td><span class="badge" style="background:${badge.bg};color:${badge.text};">${statusLabel(m.status)}</span></td>
        <td>${targetDate}</td>
        <td>${m.kpiTarget ? escapeHtml(m.kpiTarget) : "—"}</td>
        <td>${m.kpiActual ? escapeHtml(m.kpiActual) : "—"}</td>
      </tr>`;
    })
    .join("");

  const narrativeSection = data.aiNarrative
    ? `
    <section class="section">
      <h2>Executive Narrative</h2>
      <div class="narrative">${escapeHtml(data.aiNarrative).replace(/\n/g, "<br />")}</div>
    </section>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(data.clientName)} Performance Report</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      color: #1e293b;
      background: #f8fafc;
      line-height: 1.6;
      font-size: 14px;
    }

    .page {
      max-width: 900px;
      margin: 0 auto;
      padding: 40px 48px;
      background: #fff;
    }

    /* Header */
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 3px solid #4f46e5;
      padding-bottom: 20px;
      margin-bottom: 32px;
    }
    .header-left { display: flex; align-items: center; gap: 12px; }
    .agency-name { font-size: 18px; font-weight: 700; color: #4f46e5; }
    .report-title { font-size: 22px; font-weight: 700; color: #1e293b; margin-bottom: 4px; }
    .report-period { font-size: 13px; color: #64748b; }

    /* Section */
    .section { margin-bottom: 32px; }
    .section h2 {
      font-size: 16px;
      font-weight: 700;
      color: #4f46e5;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 8px;
      margin-bottom: 16px;
    }

    /* Metric grid */
    .metric-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;
    }
    .metric-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 16px;
      text-align: center;
    }
    .metric-label { font-size: 12px; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; }
    .metric-value { font-size: 24px; font-weight: 700; color: #1e293b; }

    /* Secondary metrics */
    .secondary-metrics {
      display: flex;
      gap: 24px;
      margin-top: 12px;
      padding: 12px 0;
    }
    .secondary-metric { font-size: 13px; color: #64748b; }
    .secondary-metric strong { color: #1e293b; }

    /* Tables */
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th {
      text-align: left;
      font-weight: 600;
      color: #4f46e5;
      border-bottom: 2px solid #e2e8f0;
      padding: 8px 12px;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    td { padding: 8px 12px; border-bottom: 1px solid #f1f5f9; }
    tr:last-child td { border-bottom: none; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }

    /* Content stats summary */
    .content-summary {
      display: flex;
      gap: 24px;
      margin-bottom: 16px;
    }
    .content-stat {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 12px 20px;
      text-align: center;
    }
    .content-stat .stat-value { font-size: 20px; font-weight: 700; color: #1e293b; }
    .content-stat .stat-label { font-size: 11px; color: #64748b; text-transform: uppercase; }

    /* Badges */
    .badge {
      display: inline-block;
      padding: 2px 10px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
    }

    /* Competitor alerts */
    .alert-count {
      font-size: 14px;
      color: #64748b;
    }
    .alert-count strong { color: #ef4444; }

    /* Narrative */
    .narrative {
      background: #f8fafc;
      border-left: 4px solid #4f46e5;
      padding: 16px 20px;
      border-radius: 0 8px 8px 0;
      font-size: 14px;
      line-height: 1.7;
      color: #334155;
    }

    /* Footer */
    .footer {
      margin-top: 40px;
      padding-top: 16px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: #94a3b8;
    }

    /* Print styles */
    @media print {
      body { background: #fff; }
      .page { padding: 0; max-width: none; }
      .metric-card { break-inside: avoid; }
      .section { break-inside: avoid; }
      table { break-inside: auto; }
      tr { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="header">
      <div>
        <div class="report-title">${escapeHtml(data.clientName)} Performance Report</div>
        <div class="report-period">${periodStart} — ${periodEnd}</div>
      </div>
      <div class="header-left">
        ${logoHtml}
        ${agencyDisplay ? `<div class="agency-name">${agencyDisplay}</div>` : ""}
      </div>
    </div>

    <section class="section">
      <h2>Executive Summary</h2>
      <div class="metric-grid">${metricGridHtml}</div>
      <div class="secondary-metrics">
        <div class="secondary-metric">CTR: <strong>${formatPercent(data.metrics.ctr)}</strong></div>
        <div class="secondary-metric">CPC: <strong>${formatCurrency(data.metrics.cpc)}</strong></div>
        <div class="secondary-metric">Revenue: <strong>${data.metrics.revenue !== null ? formatCurrency(data.metrics.revenue) : "N/A"}</strong></div>
      </div>
    </section>

    ${
      data.platformBreakdown.length > 0
        ? `<section class="section">
      <h2>Platform Breakdown</h2>
      <table>
        <thead><tr><th>Platform</th><th class="num">Impressions</th><th class="num">Engagements</th><th class="num">Spend</th></tr></thead>
        <tbody>${platformRowsHtml}</tbody>
      </table>
    </section>`
        : ""
    }

    <section class="section">
      <h2>Content Performance</h2>
      <div class="content-summary">
        <div class="content-stat"><div class="stat-value">${data.contentStats.total}</div><div class="stat-label">Total</div></div>
        <div class="content-stat"><div class="stat-value">${data.contentStats.published}</div><div class="stat-label">Published</div></div>
        <div class="content-stat"><div class="stat-value">${data.contentStats.scheduled}</div><div class="stat-label">Scheduled</div></div>
      </div>
      ${
        data.contentStats.topPerforming.length > 0
          ? `<table>
        <thead><tr><th>Title</th><th>Platform</th><th class="num">Engagements</th></tr></thead>
        <tbody>${topContentHtml}</tbody>
      </table>`
          : `<p style="color:#64748b;font-size:13px;">No top-performing content data for this period.</p>`
      }
    </section>

    ${
      data.milestoneProgress.length > 0
        ? `<section class="section">
      <h2>Milestone Progress</h2>
      <table>
        <thead><tr><th>Milestone</th><th>Status</th><th>Target Date</th><th class="num">KPI Target</th><th class="num">KPI Actual</th></tr></thead>
        <tbody>${milestoneRowsHtml}</tbody>
      </table>
    </section>`
        : ""
    }

    ${
      data.competitorAlerts > 0
        ? `<section class="section">
      <h2>Competitor Intelligence</h2>
      <p class="alert-count"><strong>${data.competitorAlerts}</strong> competitor alert${data.competitorAlerts > 1 ? "s" : ""} detected during this period.</p>
    </section>`
        : ""
    }

    ${narrativeSection}

    <div class="footer">
      <div>Generated by Sabuji</div>
      <div>${generatedAt}</div>
    </div>
  </div>
</body>
</html>`;
}
