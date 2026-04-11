import { prisma } from "./db";
import { canRunPulseCheck } from "./pulse-prerequisites";
import { executePulseScan, PulseScanHttpError } from "./pulse-engine";

const SCHEDULE_HOURS: Record<string, number> = {
  weekly: 7 * 24,
  biweekly: 14 * 24,
  monthly: 30 * 24,
};

function pulseSortKey(pulseGeneratedAt: Date | null): number {
  return pulseGeneratedAt ? pulseGeneratedAt.getTime() : Number.NEGATIVE_INFINITY;
}

/**
 * Runs full Pulse scans for eligible brands (not archived, prerequisites met, stale by hours).
 * Does not enforce manual daily limits or increment `discoveryExtras.pulseDailyLimit` (cron mode).
 *
 * Trigger via POST /internal/cron/pulse-refresh. Tune with PULSE_CRON_MAX_CLIENTS (default 15),
 * PULSE_CRON_MIN_HOURS_BETWEEN (default 168 = 7 days), PULSE_CRON_FETCH_MULTIPLIER (default 6).
 */
export async function runPulseRefreshCron(now = new Date()): Promise<{
  fetched: number;
  refreshed: number;
  skippedNoAgency: number;
  skippedPrerequisites: number;
  skippedTooRecent: number;
  errors: string[];
}> {
  const maxRaw = parseInt(process.env.PULSE_CRON_MAX_CLIENTS ?? "15", 10);
  const max = Number.isFinite(maxRaw) ? Math.min(50, Math.max(1, maxRaw)) : 15;
  const minHoursRaw = parseFloat(process.env.PULSE_CRON_MIN_HOURS_BETWEEN ?? "168");
  const minHours = Number.isFinite(minHoursRaw) && minHoursRaw >= 0 ? minHoursRaw : 168;
  const multRaw = parseInt(process.env.PULSE_CRON_FETCH_MULTIPLIER ?? "6", 10);
  const mult = Number.isFinite(multRaw) ? Math.min(20, Math.max(2, multRaw)) : 6;

  const take = Math.min(500, max * mult);

  const rows = await prisma.client.findMany({
    where: {
      lifecycleStatus: { not: "archived" },
      OR: [
        { pulseSchedule: { in: ["weekly", "biweekly", "monthly"] } },
        { pulseSchedule: null },
      ],
    },
    select: {
      id: true,
      agencyId: true,
      websiteUrl: true,
      lifecycleStatus: true,
      pulseGeneratedAt: true,
      pulseSchedule: true,
      socialHandles: { select: { handle: true, profileUrl: true } },
      connectedPlatforms: { select: { accountHandle: true } },
    },
    take,
  });

  const sorted = [...rows].sort(
    (a, b) => pulseSortKey(a.pulseGeneratedAt) - pulseSortKey(b.pulseGeneratedAt)
  );

  let skippedNoAgency = 0;
  let skippedPrerequisites = 0;
  let skippedTooRecent = 0;
  let refreshed = 0;
  const errors: string[] = [];

  for (const c of sorted) {
    if (refreshed >= max) break;
    if (!c.agencyId) {
      skippedNoAgency++;
      continue;
    }
    const gate = canRunPulseCheck(c);
    if (!gate.ok) {
      skippedPrerequisites++;
      continue;
    }
    const scheduleHours = SCHEDULE_HOURS[c.pulseSchedule ?? ""] ?? minHours;
    const clientCutoff = new Date(now.getTime() - scheduleHours * 60 * 60 * 1000);
    if (c.pulseGeneratedAt && c.pulseGeneratedAt > clientCutoff) {
      skippedTooRecent++;
      continue;
    }

    try {
      await executePulseScan(c.id, c.agencyId, "cron");
      refreshed++;
    } catch (e) {
      if (e instanceof PulseScanHttpError) {
        errors.push(`${c.id}: HTTP ${e.statusCode} ${e.message}`);
      } else {
        errors.push(`${c.id}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }

  return {
    fetched: rows.length,
    refreshed,
    skippedNoAgency,
    skippedPrerequisites,
    skippedTooRecent,
    errors,
  };
}
