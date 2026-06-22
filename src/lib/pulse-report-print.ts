import type { Client } from "@/types/client-detail";
import {
  buildFeatureMappingLine,
  buildPulseConversionSectionsHtml,
} from "@/lib/pulse-report-conversion";
import { launchOfferSignupUrl } from "@/lib/launch-offer";

export function escapeHtml(str: unknown): string {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ── Build print-ready HTML for Pulse Report ── */
export function buildPulseReportPrintHtml(
  client: Client,
  score: number,
  breakdown: Record<string, unknown>,
  _opts?: { agencyName?: string; qrDataUri?: string; baseUrl?: string },
): string {
  const r = client.pulseReport!;
  const rd = r.rawDimensions ?? (breakdown as Record<string, unknown>).rawDimensions ?? {} as Record<string, unknown>;
  const dims = typeof rd === 'object' && rd ? rd as Record<string, unknown> : {};
  const sb = (b: string) => `<li style="margin:0.25rem 0">${b}</li>`;
  const esc = escapeHtml;

  const mapStrength = (x: unknown) =>
    typeof x === 'string' ? esc(x) : `<strong>${esc(x != null && typeof x === 'object' && 'title' in x ? (x as { title: string }).title : '')}</strong> — ${esc(x != null && typeof x === 'object' && 'description' in x ? ((x as { description?: string }).description || '') : '')}`;
  const strengthsWeb = (r.strengths?.website ?? r.inPlace?.website ?? []).filter(Boolean).map(mapStrength);
  const strengthsSocial = (r.strengths?.social ?? r.inPlace?.social ?? []).filter(Boolean).map(mapStrength);
  const strengthsBrand = (r.strengths?.brand ?? r.inPlace?.brand ?? []).filter(Boolean).map(mapStrength);

  const imp = r.improvements;
  const isNewFormat = imp && typeof (imp as Record<string, unknown[]>)?.website?.[0] === 'object' && (imp as { website?: unknown[] }).website?.[0] != null && 'recommendation' in ((imp as { website?: unknown[] }).website![0] as object);
  const webItems = isNewFormat ? (imp as { website?: Array<{ area: string; detail: string; recommendation: string; priority?: string }> }).website ?? [] : ((r.improvementsLegacy?.website ?? (imp as { website?: string[] })?.website ?? []) as string[]).map((a) => ({ area: a, detail: '', recommendation: '' }));
  const socialItems = isNewFormat ? (imp as { social?: Array<{ area: string; detail: string; recommendation: string; platform?: string; priority?: string }> }).social ?? [] : ((r.improvementsLegacy?.social ?? (imp as { social?: string[] })?.social ?? []) as string[]).map((a) => ({ area: a, detail: '', recommendation: '', platform: '' }));
  const brandItems = isNewFormat ? (imp as { brand?: Array<{ area: string; detail: string; recommendation: string; priority?: string }> }).brand ?? [] : ((r.improvementsLegacy?.brand ?? (imp as { brand?: string[] })?.brand ?? []) as string[]).map((a) => ({ area: a, detail: '', recommendation: '' }));

  const impBlock = (items: Array<{ area: string; detail: string; recommendation: string; platform?: string; priority?: string }>, label: string) => {
    const filtered = items.filter((i): i is NonNullable<typeof i> => i != null);
    if (filtered.length === 0) return '';
    return `
      <h3 style="font-size:0.9rem;color:#475569;margin:1rem 0 0.5rem">${esc(label)}</h3>
      ${filtered.map((i) => `
        <div class="card improvement section-block" style="background:#fef3c7;padding:0.75rem;margin:0.5rem 0;border-radius:0.5rem;border-left:3px solid #f59e0b">
          <p style="margin:0;font-weight:600">${i.platform ? `[${esc(i.platform)}] ` : ''}${esc(i.area)}</p>
          ${i.detail ? `<p style="margin:0.25rem 0 0;font-size:0.85rem;color:#64748b">${esc(i.detail)}</p>` : ''}
          ${i.recommendation ? `<p style="margin:0.5rem 0 0;font-size:0.9rem;border-top:1px solid #fde68a;padding-top:0.5rem"><strong>Recommendation:</strong> ${esc(i.recommendation)}</p>${buildFeatureMappingLine(i.recommendation, esc)}` : ''}
          ${i.priority ? `<span style="display:inline-block;margin-top:0.25rem;font-size:0.75rem;padding:0.125rem 0.5rem;border-radius:0.25rem;background:#fde68a;color:#92400e">${esc(i.priority)} priority</span>` : ''}
        </div>
      `).join('')}
    `;
  };

  const narrativeHtml = r.narrative ? `<div class="section-block" style="background:#eff6ff;padding:1rem;border-radius:0.5rem;margin-bottom:1.5rem;border:1px solid #bfdbfe;border-left:3px solid #3b82f6"><p style="margin:0;font-size:0.9rem;color:#1e40af;font-weight:600">Executive Summary</p><p style="margin:0.5rem 0 0;font-size:0.9rem;color:#1e3a5f;line-height:1.6">${esc(r.narrative)}</p></div>` : '';

  const benchmarkMedian = typeof (r as { benchmarkMedian?: number }).benchmarkMedian === 'number'
    ? (r as { benchmarkMedian: number }).benchmarkMedian
    : 58;
  const baseUrl = (_opts?.baseUrl ?? 'https://www.sabujipro.com').replace(/\/$/, '');
  const signupUrl = `${baseUrl}${launchOfferSignupUrl({ scanId: undefined })}`;
  const { page1Extras, closingSections } = buildPulseConversionSectionsHtml({
    score: r.score ?? score,
    industry: client.industry ?? undefined,
    location: client.businessLocation ?? (r as { market?: string }).market ?? undefined,
    benchmarkMedian,
    rawDims: {
      website: typeof dims.website === 'number' ? dims.website : 0,
      social: typeof dims.social === 'number' ? dims.social : 0,
      brand: typeof dims.brand === 'number' ? dims.brand : 0,
    },
    contentFlaws: r.contentFlaws,
    generatedAt: r.generatedAt,
    signupUrl,
    qrDataUri: _opts?.qrDataUri,
    esc,
  });

  const contentFlawsHtml = (r.contentFlaws && r.contentFlaws.length > 0) ? `
    <h2 style="font-size:1.1rem;color:#be123c;margin:1.5rem 0 0.75rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.25rem">Content Flaws</h2>
    ${r.contentFlaws.map((f: { area: string; issue: string; fix: string; severity: string }) => `
      <div class="card section-block" style="background:#fff1f2;padding:0.75rem;margin:0.5rem 0;border-radius:0.5rem;border-left:3px solid ${f.severity === 'high' ? '#e11d48' : f.severity === 'medium' ? '#f59e0b' : '#6b7280'}">
        <p style="margin:0;font-weight:600">${esc(f.area)} <span style="font-size:0.75rem;padding:0.125rem 0.5rem;border-radius:0.25rem;background:${f.severity === 'high' ? '#fecdd3' : f.severity === 'medium' ? '#fde68a' : '#e5e7eb'};color:${f.severity === 'high' ? '#9f1239' : f.severity === 'medium' ? '#92400e' : '#374151'}">${esc(f.severity)}</span></p>
        <p style="margin:0.25rem 0 0;font-size:0.85rem;color:#64748b">${esc(f.issue)}</p>
        <p style="margin:0.5rem 0 0;font-size:0.9rem"><strong>Fix:</strong> ${esc(f.fix)}</p>
      </div>
    `).join('')}
  ` : '';

  const areasHtml = (r.areasToStrengthen && r.areasToStrengthen.length > 0) ? `
    <h2 style="font-size:1.1rem;color:#7c3aed;margin:1.5rem 0 0.75rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.25rem">Areas to Strengthen</h2>
    ${r.areasToStrengthen.map((a: { area: string; description: string; example: string; before?: string; after?: string; impact: string }) => `
      <div class="card section-block" style="background:#f5f3ff;padding:0.75rem;margin:0.5rem 0;border-radius:0.5rem;border-left:3px solid #7c3aed">
        <p style="margin:0;font-weight:600">${esc(a.area)} <span style="font-size:0.75rem;padding:0.125rem 0.5rem;border-radius:0.25rem;background:${a.impact === 'high' ? '#ddd6fe' : a.impact === 'medium' ? '#e9d5ff' : '#f3e8ff'};color:#5b21b6">${esc(a.impact)} impact</span></p>
        <p style="margin:0.25rem 0 0;font-size:0.85rem;color:#64748b">${esc(a.description)}</p>
        <p style="margin:0.5rem 0 0;font-size:0.9rem"><strong>Example:</strong> ${esc(a.example)}</p>
        ${a.before ? `<p style="margin:0.25rem 0 0;font-size:0.85rem"><span style="color:#dc2626">Before:</span> ${esc(a.before)}</p>` : ''}
        ${a.after ? `<p style="margin:0.25rem 0 0;font-size:0.85rem"><span style="color:#16a34a">After:</span> ${esc(a.after)}</p>` : ''}
      </div>
    `).join('')}
  ` : '';

  const scanCov = (r.scanCoverage && r.scanCoverage.length > 0) ? `
    <div class="section-block">
      <h2 style="font-size:1.1rem;color:#0f172a;margin:1.5rem 0 0.75rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.25rem">Scan coverage</h2>
      <ul style="margin:0;padding-left:1.25rem;font-size:0.9rem;color:#475569">
        ${r.scanCoverage.map((s: { label: string; completed: boolean; detail?: string }) => `<li style="margin:0.35rem 0">${s.completed ? '✓' : '○'} <strong>${esc(s.label)}</strong>${s.detail ? ` — ${esc(s.detail)}` : ''}</li>`).join('')}
      </ul>
    </div>
  ` : '';

  const fpChAll = r.onlineFootprint?.channels ?? [];
  const fpCh = fpChAll.filter(
    (c: { status: string }) => c.status !== 'error' && c.status !== 'not_configured',
  );
  const printFootprintOmitted = fpChAll.some(
    (c: { status: string }) => c.status === 'error' || c.status === 'not_configured',
  );
  const fpRow = (ch: { label: string; status: string; count?: number; note?: string; providerLabel?: string; topLinks?: Array<{ title: string; url: string }> }) => {
    const isErr = ch.status === 'error';
    const borderColor = isErr ? '#f43f5e' : ch.status === 'not_configured' ? '#f59e0b' : '#6366f1';
    const bgColor = isErr ? '#fff1f2' : ch.status === 'not_configured' ? '#fffbeb' : '#f8fafc';
    return `
      <div class="card section-block" style="background:${bgColor};padding:0.75rem;margin:0.5rem 0;border-radius:0.5rem;border-left:3px solid ${borderColor}">
        ${ch.providerLabel ? `<p style="margin:0;font-size:0.65rem;color:#64748b;text-transform:uppercase;letter-spacing:0.04em">${esc(ch.providerLabel)}</p>` : ''}
        <p style="margin:0;font-weight:600">${esc(ch.label)}</p>
        <p style="margin:0.25rem 0 0;font-size:0.85rem;color:${isErr ? '#be123c' : '#64748b'}">${ch.status === 'ok' && ch.count != null ? `~${ch.count.toLocaleString()} results` : esc(ch.note || ch.status.replace(/_/g, ' '))}${ch.status === 'ok' && ch.note ? ` — ${esc(ch.note)}` : ''}</p>
        ${ch.topLinks && ch.topLinks.length > 0 ? `<ul style="margin:0.5rem 0 0;padding-left:1.1rem;font-size:0.8rem">${ch.topLinks.map((l: { title: string; url: string }) => `<li><a href="${esc(l.url)}">${esc((l.title || l.url).slice(0, 80))}</a></li>`).join('')}</ul>` : ''}
      </div>`;
  };
  const byProv = (p: string) => fpCh.filter((c: { provider?: string }) => c.provider === p);
  const googleWebSearchRows = fpCh.filter((c: { provider?: string }) => c.provider === 'serper');
  const footprintHtml = fpCh.length > 0 ? `
    <h2 style="font-size:1.1rem;color:#0f172a;margin:1.5rem 0 0.75rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.25rem">Online footprint & mentions</h2>
    <p style="font-size:0.8rem;color:#64748b;margin:0 0 0.75rem">Multi-source scan across web search, news coverage, Wikipedia, and video platforms.</p>
    ${byProv('free').length ? `<h3 style="font-size:0.95rem;color:#475569;margin:0.75rem 0 0.25rem">Free sources</h3>${byProv('free').map(fpRow).join('')}` : ''}
    ${googleWebSearchRows.length ? `<h3 style="font-size:0.95rem;color:#475569;margin:0.75rem 0 0.25rem">Web search</h3>${googleWebSearchRows.map(fpRow).join('')}` : ''}
    ${byProv('newsapi').length ? `<h3 style="font-size:0.95rem;color:#475569;margin:0.75rem 0 0.25rem">News Coverage</h3>${byProv('newsapi').map(fpRow).join('')}` : ''}
    ${byProv('youtube_data').length ? `<h3 style="font-size:0.95rem;color:#475569;margin:0.75rem 0 0.25rem">YouTube</h3>${byProv('youtube_data').map(fpRow).join('')}` : ''}
    ${fpCh.filter((c: { provider?: string }) => !c.provider).length ? `<h3 style="font-size:0.95rem;color:#475569;margin:0.75rem 0 0.25rem">Other</h3>${fpCh.filter((c: { provider?: string }) => !c.provider).map(fpRow).join('')}` : ''}
  ` : '';

  const compRows = r.competitorAnalysis ?? [];
  const printCompetitorCrawlOmitted = compRows.some((c: { crawlOk: boolean }) => !c.crawlOk);
  const printSourcesNote = printFootprintOmitted || printCompetitorCrawlOmitted;
  const compHtml = compRows.length > 0 ? `
    <h2 style="font-size:1.1rem;color:#0f172a;margin:1.5rem 0 0.75rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.25rem">Competitive landscape</h2>
    ${compRows.map((c: { host: string; url: string; crawlOk: boolean; error?: string; seoScore: number | null; title: string | null; techStack: string[]; vsYourWebsite?: { yourSeoScore: number; competitorSeoScore: number; delta: number }; socialProfiles: Array<{ platform: string; handle: string; followers: number | null }> }) => `
      <div class="card section-block" style="background:#fffbeb;padding:0.75rem;margin:0.5rem 0;border-radius:0.5rem;border:1px solid #fde68a">
        <p style="margin:0;font-weight:600">${esc(c.host)}</p>
        <p style="margin:0.25rem 0 0;font-size:0.8rem;color:#64748b"><a href="${esc(c.url)}">${esc(c.url)}</a></p>
        <p style="margin:0.5rem 0 0;font-size:0.85rem">${c.crawlOk ? `SEO checklist ~${c.seoScore ?? '—'}/100` : 'Data unavailable — competitor page could not be fully analyzed.'}${c.crawlOk && c.title ? ` · ${esc(c.title.slice(0, 100))}` : ''}</p>
        ${c.crawlOk && c.techStack && c.techStack.length > 0 ? `<p style="margin:0.35rem 0 0;font-size:0.8rem">Tech: ${c.techStack.map(esc).join(', ')}</p>` : ''}
        ${c.vsYourWebsite ? `<p style="margin:0.35rem 0 0;font-size:0.8rem">vs your site: you ${c.vsYourWebsite.yourSeoScore}, them ${c.vsYourWebsite.competitorSeoScore} (Δ ${c.vsYourWebsite.delta >= 0 ? '+' : ''}${c.vsYourWebsite.delta})</p>` : ''}
        ${c.socialProfiles && c.socialProfiles.length > 0 ? `<p style="margin:0.35rem 0 0;font-size:0.8rem">Their social (from site): ${c.socialProfiles.map((s: { platform: string; handle: string; followers: number | null }) => `${esc(s.platform)} @${esc(s.handle)}${s.followers != null ? ` (~${s.followers})` : ''}`).join('; ')}</p>` : ''}
      </div>
    `).join('')}
  ` : '';

  const socialReachHtml = (r.socialProfiles && r.socialProfiles.some((p: { followers?: number | null }) => p.followers && p.followers > 0)) ? `
    <div class="section-block">
      <h2 style="font-size:1.1rem;color:#1e293b;margin:1.5rem 0 0.75rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.25rem">Social Reach</h2>
      <table style="border-collapse:collapse;width:auto;margin:0.5rem 0">
        <tr>
          ${r.socialProfiles.filter((p: { followers?: number | null }) => p.followers && p.followers > 0).map((p: { platform: string; handle?: string | null; followers?: number | null }) => `
            <td style="background:#f8fafc;padding:0.5rem 1.25rem;border:1px solid #e2e8f0;text-align:center;vertical-align:top">
              <p style="margin:0;font-size:0.8rem;color:#64748b;text-transform:capitalize">${p.platform}</p>
              <p style="margin:0;font-size:1.1rem;font-weight:700;color:#0f172a">${(p.followers ?? 0).toLocaleString()}</p>
              <p style="margin:0;font-size:0.75rem;color:#94a3b8">@${p.handle ?? ''}</p>
            </td>
          `).join('')}
        </tr>
      </table>
      ${r.totalFollowers ? `<p style="margin:0.5rem 0 0;font-size:0.9rem"><strong>Total reach:</strong> ${r.totalFollowers.toLocaleString()} followers</p>` : ''}
    </div>
  ` : '';

  return `
    <h1 style="font-size:1.5rem;color:#0f172a;margin-bottom:0.25rem">Pulse Report</h1>
    <p class="meta" style="font-size:0.8rem;color:#94a3b8;margin-bottom:1rem">${r.generatedAt ? `Generated ${new Date(r.generatedAt).toLocaleString()}` : ''}</p>

    <div style="background:#f8fafc;padding:1rem;border-radius:0.5rem;margin-bottom:1.5rem;border:1px solid #e2e8f0">
      <p style="margin:0;font-size:0.9rem"><strong>${esc(r.clientName ?? client.businessName)}</strong>${r.websiteUrl ? ` · ${esc(r.websiteUrl)}` : ''}</p>
      <p style="margin:0.5rem 0 0;font-size:0.9rem">Presence score: <strong style="color:#4f46e5">${r.score ?? score}/100</strong>${r.scoreLabel ? ` (${r.scoreLabel})` : ''}</p>
    </div>

    ${narrativeHtml}
    ${page1Extras}
    ${scanCov}
    ${footprintHtml}
    ${compHtml}

    <h2 style="font-size:1.1rem;color:#059669;margin:1.5rem 0 0.75rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.25rem">Strengths</h2>
    ${strengthsWeb.length || strengthsSocial.length || strengthsBrand.length ? `
      ${strengthsWeb.length ? `<div class="section-block"><h3 style="font-size:0.9rem;color:#475569;margin:0.5rem 0 0.25rem">Website</h3><ul style="margin:0.25rem 0;padding-left:1.25rem">${strengthsWeb.map(sb).join('')}</ul></div>` : ''}
      ${strengthsSocial.length ? `<div class="section-block"><h3 style="font-size:0.9rem;color:#475569;margin:0.5rem 0 0.25rem">Social media</h3><ul style="margin:0.25rem 0;padding-left:1.25rem">${strengthsSocial.map(sb).join('')}</ul></div>` : ''}
      ${strengthsBrand.length ? `<div class="section-block"><h3 style="font-size:0.9rem;color:#475569;margin:0.5rem 0 0.25rem">Brand</h3><ul style="margin:0.25rem 0;padding-left:1.25rem">${strengthsBrand.map(sb).join('')}</ul></div>` : ''}
    ` : '<p style="color:#64748b;font-size:0.9rem">No strengths recorded.</p>'}

    <h2 style="font-size:1.1rem;color:#dc2626;margin:1.5rem 0 0.75rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.25rem">Weaknesses</h2>
    ${r.weaknesses?.website?.length || r.weaknesses?.social?.length || r.weaknesses?.brand?.length ? `
      ${r.weaknesses?.website?.length ? `<div class="section-block"><h3 style="font-size:0.9rem;color:#475569;margin:0.5rem 0 0.25rem">Website</h3><ul style="margin:0.25rem 0;padding-left:1.25rem">${(r.weaknesses!.website ?? []).filter((w): w is NonNullable<typeof w> => w != null).map((w) => sb(`<strong>${esc(w?.title ?? '')}</strong> — ${esc(w?.description ?? '')}`)).join('')}</ul></div>` : ''}
      ${r.weaknesses?.social?.length ? `<div class="section-block"><h3 style="font-size:0.9rem;color:#475569;margin:0.5rem 0 0.25rem">Social media</h3><ul style="margin:0.25rem 0;padding-left:1.25rem">${(r.weaknesses!.social ?? []).filter((w): w is NonNullable<typeof w> => w != null).map((w) => sb(`${w?.platform ? `[${esc(w.platform)}] ` : ''}<strong>${esc(w?.title ?? '')}</strong> — ${esc(w?.description ?? '')}`)).join('')}</ul></div>` : ''}
      ${r.weaknesses?.brand?.length ? `<div class="section-block"><h3 style="font-size:0.9rem;color:#475569;margin:0.5rem 0 0.25rem">Brand</h3><ul style="margin:0.25rem 0;padding-left:1.25rem">${(r.weaknesses!.brand ?? []).filter((w): w is NonNullable<typeof w> => w != null).map((w) => sb(`<strong>${esc(w?.title ?? '')}</strong> — ${esc(w?.description ?? '')}`)).join('')}</ul></div>` : ''}
    ` : '<p style="color:#64748b;font-size:0.9rem">No weaknesses identified.</p>'}

    <h2 style="font-size:1.1rem;color:#d97706;margin:1.5rem 0 0.75rem;border-bottom:1px solid #e2e8f0;padding-bottom:0.25rem">Areas of improvement & recommendations</h2>
    ${impBlock(webItems as Array<{ area: string; detail: string; recommendation: string; platform?: string; priority?: string }>, 'Website')}
    ${impBlock(socialItems as Array<{ area: string; detail: string; recommendation: string; platform?: string; priority?: string }>, 'Social media')}
    ${impBlock(brandItems as Array<{ area: string; detail: string; recommendation: string; platform?: string; priority?: string }>, 'Brand')}
    ${webItems.length === 0 && socialItems.length === 0 && brandItems.length === 0 ? '<p style="color:#64748b;font-size:0.9rem">No improvement areas identified.</p>' : ''}

    ${contentFlawsHtml}
    ${areasHtml}
    ${socialReachHtml}

    ${closingSections}

    ${printSourcesNote ? `<p style="margin-top:1.5rem;font-size:0.75rem;color:#94a3b8;border-top:1px solid #e2e8f0;padding-top:0.75rem">Some data sources encountered temporary issues during this scan. Re-run Pulse for updated coverage.</p>` : ''}
  `;
}
