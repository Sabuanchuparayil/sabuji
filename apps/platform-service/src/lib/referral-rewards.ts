import { prisma } from "./db";
import { svcLog } from "@sabuji/shared";
import { getServiceUrl } from "./env";
import { internalFetch } from "./internal-fetch";
import { syncPlanFeatures } from "./plan-limits";
import { isFreePlanKey, normalizePlanKey } from "./plan-key";

const PLAN_ORDER = ["launch", "starter", "pro", "enterprise"] as const;
const MAX_FREE_MONTHS_PER_YEAR = 6;
const MAX_TIER_UPGRADES_PER_YEAR = 1;

type RewardLedger = {
  freeMonthsGranted: number;
  tierUpgradeGranted: boolean;
  tierBoostUntil: string | null;
  permanentTierBoost: boolean;
  previousPlan: string | null;
};

type FulfilmentResult = {
  freeMonthsGranted: number;
  stripeCreditCents: number;
  tierBoostPlan: string | null;
  tierBoostUntil: string | null;
  permanentTierBoost: boolean;
  convertedCount: number;
};

function ledgerKey(agencyId: string, year: number): string {
  return `referral_rewards:${agencyId}:${year}`;
}

async function loadLedger(agencyId: string, year: number): Promise<RewardLedger> {
  const row = await prisma.platformSetting.findUnique({ where: { key: ledgerKey(agencyId, year) } });
  if (!row?.value) {
    return {
      freeMonthsGranted: 0,
      tierUpgradeGranted: false,
      tierBoostUntil: null,
      permanentTierBoost: false,
      previousPlan: null,
    };
  }
  try {
    return JSON.parse(row.value) as RewardLedger;
  } catch {
    return {
      freeMonthsGranted: 0,
      tierUpgradeGranted: false,
      tierBoostUntil: null,
      permanentTierBoost: false,
      previousPlan: null,
    };
  }
}

async function saveLedger(agencyId: string, year: number, ledger: RewardLedger): Promise<void> {
  await prisma.platformSetting.upsert({
    where: { key: ledgerKey(agencyId, year) },
    create: {
      key: ledgerKey(agencyId, year),
      value: JSON.stringify(ledger),
      label: "Referral reward ledger",
      category: "referrals",
    },
    update: { value: JSON.stringify(ledger) },
  });
}

function nextPlan(current: string): string | null {
  const key = isFreePlanKey(current) ? "launch" : normalizePlanKey(current);
  const idx = PLAN_ORDER.indexOf(key as (typeof PLAN_ORDER)[number]);
  if (idx < 0 || idx >= PLAN_ORDER.length - 1) return null;
  return PLAN_ORDER[idx + 1];
}

async function referrerAdmins(agencyId: string): Promise<Array<{ id: string; email: string; name: string }>> {
  try {
    const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001").replace(/\/$/, "");
    const res = await internalFetch(`${authUrl}/internal/agency/${agencyId}/users`);
    if (!res.ok) return [];
    const users = (await res.json()) as Array<{ id?: string; email?: string; name?: string; agencyRole?: string }>;
    return users
      .filter(
        (u) =>
          u.id &&
          u.email &&
          (u.agencyRole === "AGENCY_SUPER_ADMIN" || u.agencyRole === "AGENCY_ADMIN"),
      )
      .map((u) => ({
        id: String(u.id),
        email: String(u.email).trim().toLowerCase(),
        name: String(u.name ?? "there").trim(),
      }));
  } catch {
    return [];
  }
}

/** Apply tier boost to referrer agency plan (temporary or permanent). */
async function applyTierBoost(
  referrerAgencyId: string,
  ledger: RewardLedger,
  convertedCount: number,
): Promise<{ plan: string | null; until: string | null; permanent: boolean }> {
  if (ledger.tierUpgradeGranted || convertedCount < 3) {
    return { plan: null, until: null, permanent: false };
  }

  const agency = await prisma.agency.findUnique({
    where: { id: referrerAgencyId },
    select: { plan: true },
  });
  if (!agency) return { plan: null, until: null, permanent: false };

  const boosted = nextPlan(agency.plan);
  if (!boosted) return { plan: null, until: null, permanent: false };

  if (convertedCount >= 5) {
    ledger.tierUpgradeGranted = true;
    ledger.permanentTierBoost = true;
    ledger.previousPlan = agency.plan;
    await prisma.agency.update({ where: { id: referrerAgencyId }, data: { plan: boosted } });
    await syncPlanFeaturesSafe(referrerAgencyId, boosted);
    return { plan: boosted, until: null, permanent: true };
  }

  if (convertedCount >= 3) {
    const until = new Date();
    until.setMonth(until.getMonth() + 2);
    ledger.tierUpgradeGranted = true;
    ledger.tierBoostUntil = until.toISOString();
    ledger.previousPlan = agency.plan;
    await prisma.agency.update({ where: { id: referrerAgencyId }, data: { plan: boosted } });
    await syncPlanFeaturesSafe(referrerAgencyId, boosted);
    return { plan: boosted, until: until.toISOString(), permanent: false };
  }

  return { plan: null, until: null, permanent: false };
}

async function syncPlanFeaturesSafe(agencyId: string, plan: string): Promise<void> {
  try {
    await syncPlanFeatures(agencyId, plan);
  } catch (e) {
    svcLog.warn("[referral-rewards] syncPlanFeatures failed:", e);
  }
}

/** Revert temporary tier boosts past their end date (called from lifecycle cron). */
export async function revertExpiredReferralTierBoosts(): Promise<number> {
  const year = new Date().getFullYear();
  const rows = await prisma.platformSetting.findMany({
    where: { key: { startsWith: "referral_rewards:" }, category: "referrals" },
  });
  let reverted = 0;
  const now = Date.now();

  for (const row of rows) {
    if (!row.key.endsWith(`:${year}`)) continue;
    let ledger: RewardLedger;
    try {
      ledger = JSON.parse(row.value) as RewardLedger;
    } catch {
      continue;
    }
    if (ledger.permanentTierBoost || !ledger.tierBoostUntil || !ledger.previousPlan) continue;
    if (new Date(ledger.tierBoostUntil).getTime() > now) continue;

    const agencyId = row.key.split(":")[1];
    if (!agencyId) continue;

    await prisma.agency.update({ where: { id: agencyId }, data: { plan: ledger.previousPlan } });
    await syncPlanFeaturesSafe(agencyId, ledger.previousPlan);
    ledger.tierBoostUntil = null;
    ledger.previousPlan = null;
    await saveLedger(agencyId, year, ledger);
    reverted += 1;
  }
  return reverted;
}

/**
 * REF-002: Grant referrer rewards when a referred agency completes first payment.
 * Caps: 6 free months + 1 tier upgrade per referrer per calendar year.
 */
export async function fulfilReferrerRewards(opts: {
  referrerAgencyId: string;
  referredAgencyId: string;
  plan: string;
  referredAgencyName?: string;
}): Promise<FulfilmentResult> {
  const year = new Date().getFullYear();
  const yearStart = new Date(year, 0, 1);

  const convertedCount = await prisma.referral.count({
    where: {
      referrerAgencyId: opts.referrerAgencyId,
      status: { in: ["converted", "paid"] },
      convertedAt: { gte: yearStart },
    },
  });

  const ledger = await loadLedger(opts.referrerAgencyId, year);
  let freeMonthsGranted = 0;
  let stripeCreditCents = 0;

  if (ledger.freeMonthsGranted < MAX_FREE_MONTHS_PER_YEAR) {
    freeMonthsGranted = 1;
    ledger.freeMonthsGranted += 1;

    const referrer = await prisma.agency.findUnique({
      where: { id: opts.referrerAgencyId },
      select: { plan: true },
    });
    const planLimit = referrer?.plan
      ? await prisma.planLimit.findUnique({ where: { plan: referrer.plan, isActive: true } })
      : null;
    stripeCreditCents = planLimit?.priceMonthlyCents ?? 1900;
  }

  const tierBoost = await applyTierBoost(opts.referrerAgencyId, ledger, convertedCount);
  await saveLedger(opts.referrerAgencyId, year, ledger);

  const referred = await prisma.agency.findUnique({
    where: { id: opts.referredAgencyId },
    select: { name: true, slug: true },
  });

  const referrer = await prisma.agency.findUnique({
    where: { id: opts.referrerAgencyId },
    select: { name: true, slug: true },
  });

  const admins = await referrerAdmins(opts.referrerAgencyId);
  const emails = admins.map((a) => a.email);

  if (emails.length > 0) {
    const { sendActionEmail, appBaseUrl } = await import("./send-action-email");
    const base = appBaseUrl();
    const referralLink = `${base}/ref/${encodeURIComponent(referrer?.slug ?? "")}`;

    void sendActionEmail({
      slug: "referral_converted",
      to: emails,
      variables: {
        referrerName: referrer?.name ?? "Partner",
        referredName: opts.referredAgencyName ?? referred?.name ?? "A new business",
        convertedCount: String(convertedCount),
        freeMonthsGranted: String(freeMonthsGranted),
        referralLink,
        dashboardUrl: `${base}/dashboard/referrals`,
      },
    }).catch((e: unknown) => svcLog.warn("[referral-rewards] email failed:", e));
  }

  if (freeMonthsGranted > 0 || tierBoost.plan) {
    if (admins.length > 0) {
      await prisma.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          agencyId: opts.referrerAgencyId,
          type: "referral_reward",
          title: "Referral reward earned",
          body:
            freeMonthsGranted > 0 && tierBoost.plan
              ? `You earned ${freeMonthsGranted} free month(s) and a plan boost for referring ${referred?.name ?? "a customer"}.`
              : freeMonthsGranted > 0
                ? `You earned ${freeMonthsGranted} free month credit for your latest referral.`
                : `Your plan was boosted to ${tierBoost.plan} for successful referrals.`,
          link: "/dashboard/referrals",
          metadata: { convertedCount, freeMonthsGranted, tierBoost },
        })),
      }).catch(() => {});
    }
  }

  return {
    freeMonthsGranted,
    stripeCreditCents,
    tierBoostPlan: tierBoost.plan,
    tierBoostUntil: tierBoost.until,
    permanentTierBoost: tierBoost.permanent,
    convertedCount,
  };
}
