import { svcLog } from "@sabuji/shared";
import { prisma } from "../lib/db";
import { connectionForAdapter } from "../lib/adapter-connection";
import { getAdapter } from "../platforms";

const BUDGET_ALERT_THRESHOLD_PERCENT = 80;
const AUTO_PAUSE_THRESHOLD_PERCENT = 100;

interface BudgetStatus {
  dailyBudget?: number;
  lifetimeBudget?: number;
  totalSpend: number;
  spendPercent: number;
  alert: "ok" | "warning" | "critical" | "exhausted";
  autoPaused?: boolean;
}

function calculateBudgetStatus(
  budget: Record<string, unknown> | null,
  totalSpend: number
): BudgetStatus {
  const dailyBudget = budget?.daily ? Number(budget.daily) : undefined;
  const lifetimeBudget = budget?.lifetime ? Number(budget.lifetime) : undefined;
  const effectiveBudget = lifetimeBudget ?? (dailyBudget ? dailyBudget * 30 : undefined);

  let spendPercent = 0;
  let alert: BudgetStatus["alert"] = "ok";

  if (effectiveBudget && effectiveBudget > 0) {
    spendPercent = (totalSpend / effectiveBudget) * 100;
    if (spendPercent >= AUTO_PAUSE_THRESHOLD_PERCENT) {
      alert = "exhausted";
    } else if (spendPercent >= 95) {
      alert = "critical";
    } else if (spendPercent >= BUDGET_ALERT_THRESHOLD_PERCENT) {
      alert = "warning";
    }
  }

  return { dailyBudget, lifetimeBudget, totalSpend, spendPercent, alert };
}

/**
 * Sync remote ad campaign status/metrics into platformData (Meta when adapter supports it).
 * Includes budget reconciliation and auto-pause on budget exhaustion.
 */
export async function runAdSyncJob(campaignId: string): Promise<void> {
  const campaign = await prisma.adCampaign.findUnique({
    where: { id: campaignId },
    include: { connection: true },
  });
  if (!campaign?.platformCampaignId) return;

  const prev = (campaign.platformData && typeof campaign.platformData === "object"
    ? (campaign.platformData as Record<string, unknown>)
    : {}) ?? {};

  const adapter = getAdapter(campaign.platform);
  let remotePatch: Record<string, unknown> | null = null;
  if (adapter?.syncAdCampaignSnapshot) {
    try {
      const conn = connectionForAdapter(campaign.connection);
      remotePatch = await adapter.syncAdCampaignSnapshot(conn, campaign.platformCampaignId);
    } catch (e) {
      svcLog.warn("[ad-sync] snapshot failed:", campaignId, e instanceof Error ? e.message : e);
    }
  }

  const fallback: Record<string, unknown> = {
    lastSyncedAt: new Date().toISOString(),
    syncNote:
      "No snapshot adapter for this network; connect Meta/Facebook for live campaign metrics, or configure a supported ads platform.",
  };

  const patchData = remotePatch ?? fallback;

  // Budget reconciliation
  const totalSpend = Number(patchData.insightsSpend ?? prev.insightsSpend ?? 0);
  const budgetData = campaign.budget && typeof campaign.budget === "object"
    ? (campaign.budget as Record<string, unknown>)
    : null;
  const budgetStatus = calculateBudgetStatus(budgetData, totalSpend);

  patchData.budgetStatus = budgetStatus;

  // Track spend history for trend analysis
  const spendHistory = (prev.spendHistory as Array<{ date: string; spend: number }>) ?? [];
  const today = new Date().toISOString().split("T")[0];
  const existingToday = spendHistory.find((h) => h.date === today);
  if (existingToday) {
    existingToday.spend = totalSpend;
  } else {
    spendHistory.push({ date: today, spend: totalSpend });
  }
  patchData.spendHistory = spendHistory.slice(-30);

  let shouldAutoPause = false;
  let newStatus = campaign.status;

  // Auto-pause on budget exhaustion
  if (
    budgetStatus.alert === "exhausted" &&
    campaign.status === "active" &&
    adapter?.pauseCampaign
  ) {
    svcLog.warn(`[ad-sync] Campaign ${campaignId} budget exhausted (${budgetStatus.spendPercent.toFixed(1)}%) — auto-pausing`);
    try {
      const conn = connectionForAdapter(campaign.connection);
      await adapter.pauseCampaign(conn, campaign.platformCampaignId);
      shouldAutoPause = true;
      newStatus = "paused";
      patchData.budgetStatus = { ...budgetStatus, autoPaused: true };
      patchData.autoPausedAt = new Date().toISOString();
      patchData.autoPauseReason = "budget_exhausted";
    } catch (e) {
      svcLog.error("[ad-sync] auto-pause failed:", campaignId, e instanceof Error ? e.message : e);
      patchData.autoPauseError = e instanceof Error ? e.message : "Pause failed";
    }
  }

  // Log budget warnings
  if (budgetStatus.alert === "warning" && !prev.budgetWarningLogged) {
    svcLog.info(`[ad-sync] Campaign ${campaignId} reached ${budgetStatus.spendPercent.toFixed(1)}% of budget`);
    patchData.budgetWarningLogged = true;
    patchData.budgetWarningAt = new Date().toISOString();

    // Fire webhook for budget alert
    try {
      const { dispatchWebhook } = await import("../lib/webhooks");
      await dispatchWebhook(campaign.clientId, "campaign.budget_warning", {
        campaignId: campaign.id,
        campaignName: campaign.name,
        spendPercent: budgetStatus.spendPercent,
        totalSpend: budgetStatus.totalSpend,
        effectiveBudget: budgetStatus.lifetimeBudget ?? (budgetStatus.dailyBudget ? budgetStatus.dailyBudget * 30 : null),
      });
    } catch {
      // Webhook dispatch is best-effort
    }
  }

  await prisma.adCampaign.update({
    where: { id: campaignId },
    data: {
      status: newStatus,
      platformData: {
        ...prev,
        ...patchData,
      } as object,
    },
  });

  // Create notification for budget exhaustion
  if (shouldAutoPause) {
    try {
      const { dispatchWebhook } = await import("../lib/webhooks");
      await dispatchWebhook(campaign.clientId, "campaign.auto_paused", {
        campaignId: campaign.id,
        campaignName: campaign.name,
        reason: "budget_exhausted",
        spendPercent: budgetStatus.spendPercent,
        totalSpend: budgetStatus.totalSpend,
      });
    } catch {
      // Webhook dispatch is best-effort
    }
  }
}
