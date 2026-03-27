import { prisma } from "./db";
import { internalFetch } from "./internal-fetch";
import { getServiceUrl } from "./env";

async function isTrendIntelligenceEnabled(agencyId: string): Promise<boolean> {
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002").replace(/\/$/, "");
  try {
    const res = await internalFetch(
      `${platformUrl}/internal/agency/${encodeURIComponent(agencyId)}/feature/trend_intelligence`,
      { signal: AbortSignal.timeout(10_000) }
    );
    if (!res.ok) return false;
    const data = (await res.json()) as { enabled?: boolean };
    return !!data.enabled;
  } catch {
    return false;
  }
}

/**
 * Enqueues AI trend refresh jobs (social-service) for brands with Trend Intelligence enabled.
 * Run daily via POST /internal/cron/trend-refresh. Requires SOCIAL_SERVICE_URL + same INTERNAL_SERVICE_TOKEN on both services.
 */
export async function runTrendRefreshCron(now = new Date()): Promise<{
  scanned: number;
  enqueued: number;
  skippedNoFeature: number;
  errors: string[];
}> {
  const socialUrl = getServiceUrl("SOCIAL_SERVICE_URL", "http://localhost:4004").replace(/\/$/, "");
  const maxRaw = parseInt(process.env.TREND_CRON_MAX_CLIENTS ?? "50", 10);
  const max = Number.isFinite(maxRaw) ? Math.min(500, Math.max(1, maxRaw)) : 50;
  const dayKey = now.toISOString().slice(0, 10);
  const errors: string[] = [];

  const clients = await prisma.client.findMany({
    where: { lifecycleStatus: { not: "archived" } },
    select: { id: true, agencyId: true },
    orderBy: { updatedAt: "desc" },
    take: max * 2,
  }).then((rows) => rows.filter((r): r is { id: string; agencyId: string } => r.agencyId != null).slice(0, max));

  let enqueued = 0;
  let skippedNoFeature = 0;

  for (const c of clients) {
    const agencyId = c.agencyId as string;
    const featureOn = await isTrendIntelligenceEnabled(agencyId);
    if (!featureOn) {
      skippedNoFeature++;
      continue;
    }
    try {
      const r = await internalFetch(`${socialUrl}/internal/cron/enqueue-client-trends`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: c.id,
          agencyId,
          platforms: ["instagram"],
          jobIdSuffix: dayKey,
        }),
        signal: AbortSignal.timeout(30_000),
      });
      if (!r.ok) {
        const t = await r.text().catch(() => "");
        errors.push(`${c.id}: social HTTP ${r.status} ${t.slice(0, 120)}`);
        continue;
      }
      enqueued++;
    } catch (e) {
      errors.push(`${c.id}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return { scanned: clients.length, enqueued, skippedNoFeature, errors };
}
