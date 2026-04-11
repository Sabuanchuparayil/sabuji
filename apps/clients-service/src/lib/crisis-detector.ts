import { prisma } from "./db";
import { resolveSetting } from "./platform-settings";
import { internalFetch } from "./internal-fetch";
import { getServiceUrl } from "./env";
import { createNotifications } from "./notify-in-app";
import { dispatchWebhook } from "./webhook-dispatcher";

async function parseThreshold(key: string, defaultVal: string): Promise<number> {
  const raw = (await resolveSetting(key)) ?? defaultVal;
  const n = parseInt(String(raw).trim(), 10);
  return Number.isFinite(n) && n >= 0 ? n : parseInt(defaultVal, 10);
}

async function getAgencyUserIds(agencyId: string): Promise<string[]> {
  const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001").replace(/\/$/, "");
  try {
    const res = await internalFetch(`${authUrl}/internal/agency/${agencyId}/users`);
    if (!res.ok) return [];
    const users = (await res.json()) as Array<{ id: string }>;
    return users.map((u) => u.id).filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * After new negative mentions are ingested, evaluate crisis thresholds and optionally create alerts.
 */
export async function checkForCrisis(clientId: string, agencyId: string): Promise<void> {
  const warnThreshold = await parseThreshold("CRISIS_WARNING_THRESHOLD", "5");
  const critThreshold = await parseThreshold("CRISIS_CRITICAL_THRESHOLD", "15");
  const windowMinutes = await parseThreshold("CRISIS_WINDOW_MINUTES", "60");

  const since = new Date(Date.now() - windowMinutes * 60 * 1000);
  const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);

  const count = await prisma.brandMention.count({
    where: {
      clientId,
      sentiment: "negative",
      createdAt: { gte: since },
    },
  });

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { businessName: true },
  });
  const name = client?.businessName ?? "Brand";

  const unresolvedCritical = await prisma.crisisAlert.findFirst({
    where: { clientId, severity: "critical", resolvedAt: null },
  });

  const notifyAndWebhook = async (severity: "warning" | "critical", title: string, description: string, mentionCount: number) => {
    const userIds = await getAgencyUserIds(agencyId);
    if (userIds.length > 0) {
      await createNotifications({
        userIds,
        type: "crisis_alert",
        title,
        body: description,
        link: `/dashboard/${clientId}/listening`,
        metadata: { clientId, agencyId, severity, mentionCount },
        agencyId,
      }).catch(() => {});
    }
    await dispatchWebhook(clientId, "crisis.detected", {
      clientId,
      agencyId,
      severity,
      mentionCount,
      windowMinutes,
      title,
    }).catch(() => {});
    await dispatchWebhook(clientId, "alert.triggered", {
      clientId,
      agencyId,
      alertType: "crisis",
      severity,
      mentionCount,
      windowMinutes,
      title,
      description,
    }).catch(() => {});
  };

  if (count > critThreshold) {
    const recentCriticalDedup = await prisma.crisisAlert.findFirst({
      where: {
        clientId,
        severity: "critical",
        resolvedAt: null,
        createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) },
      },
    });
    if (!recentCriticalDedup) {
      await prisma.crisisAlert.create({
        data: {
          clientId,
          agencyId,
          severity: "critical",
          title: "Critical: spike in negative mentions",
          description: `${name} has ${count} negative mentions in the last ${windowMinutes} minutes (threshold ${critThreshold}).`,
          mentionCount: count,
          windowMinutes,
          data: { threshold: critThreshold },
        },
      });
      await notifyAndWebhook(
        "critical",
        `Crisis: ${name}`,
        `${count} negative mentions in the last ${windowMinutes} minutes.`,
        count
      );
    }
    return;
  }

  if (count > warnThreshold) {
    if (unresolvedCritical) {
      return;
    }
    const openRecent = await prisma.crisisAlert.findFirst({
      where: {
        clientId,
        resolvedAt: null,
        createdAt: { gte: twoHoursAgo },
      },
    });
    if (openRecent) return;

    await prisma.crisisAlert.create({
      data: {
        clientId,
        agencyId,
        severity: "warning",
        title: "Warning: elevated negative mentions",
        description: `${name} has ${count} negative mentions in the last ${windowMinutes} minutes (threshold ${warnThreshold}).`,
        mentionCount: count,
        windowMinutes,
        data: { threshold: warnThreshold },
      },
    });
    await notifyAndWebhook(
      "warning",
      `Listening alert: ${name}`,
      `${count} negative mentions in the last ${windowMinutes} minutes.`,
      count
    );
  }
}
