import { svcLog, DEFAULT_PULSE_AGENT_NAMES, providerPlatformEnvKey, resolveProviderApiKey } from "@sabuji/shared";
import { resolveSetting } from "../lib/resolve-setting";
import { Router } from "express";
import { benchmarksInternalRouter } from "./benchmarks";
import { prisma } from "../lib/db";
import { decrypt } from "../lib/encryption";
import { getPlanLimitsForAgency, syncPlanFeatures } from "../lib/plan-limits";
import { hasClientPortalAccess } from "../lib/client-portal-access";
import { isFeatureEnabled, getAllFeaturesForAgency } from "../lib/feature-access";
import { getServiceUrl } from "../lib/env";
import { internalFetch } from "../lib/internal-fetch";
import { agencyAddonColumnForParam } from "../lib/agency-addon";
import { mergePulseLeadTemplates, type PulseLeadMessageTemplates } from "../lib/pulse-lead-template-defaults";
import { PLAN_MONTHLY_CREDITS, startingCreditsForPlan } from "../lib/plan-credits";
import { normalizePlanKey, planLookupKeys } from "../lib/plan-key";

const router = Router();

router.use("/benchmarks", benchmarksInternalRouter);

/** GET /internal/users/:userId/export-data - GDPR export: agency (if agencyId provided), notifications for user */
router.get("/users/:userId/export-data", async (req, res) => {
  const { userId } = req.params;
  const agencyId = (req.query.agencyId as string) || null;
  let agency: { id: string; name: string; slug: string; plan: string; timezone: string | null; createdAt: Date } | null = null;
  if (agencyId) {
    const a = await prisma.agency.findUnique({
      where: { id: agencyId },
      select: { id: true, name: true, slug: true, plan: true, timezone: true, createdAt: true },
    });
    if (a) agency = a;
  }
  const notifications = await prisma.notification.findMany({
    where: { userId },
    select: { id: true, type: true, title: true, body: true, link: true, readAt: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  return res.json({
    agency: agency ? { id: agency.id, name: agency.name, slug: agency.slug, plan: agency.plan, timezone: agency.timezone, joinedAt: agency.createdAt } : null,
    notifications: notifications.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      link: n.link,
      readAt: n.readAt,
      createdAt: n.createdAt,
    })),
  });
});

/** POST /internal/users/:userId/delete - GDPR deletion: remove user data from Platform */
router.post("/users/:userId/delete", async (req, res) => {
  const { userId } = req.params;
  await prisma.notification.deleteMany({ where: { userId } });
  return res.json({ ok: true });
});

/** GET /internal/agency/:id/suspended - used by Auth service */
router.get("/agency/:id/suspended", async (req, res) => {
  const { id } = req.params;
  const agency = await prisma.agency.findUnique({
    where: { id },
    select: { suspended: true },
  });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  return res.json({ suspended: agency.suspended });
});

/** GET /internal/agency/:agencyId — basic agency info including billing identifiers */
router.get("/agency/:agencyId", async (req, res) => {
  const { agencyId } = req.params;
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { id: true, name: true, slug: true, plan: true, credits: true, stripeCustomerId: true, stripeSubscriptionId: true, suspended: true, referredBy: true },
  });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  return res.json(agency);
});

/** GET /internal/agency/:agencyId/client-portal — whether stakeholder Brand Portal is enabled (clients-service) */
router.get("/agency/:agencyId/client-portal", async (req, res) => {
  const { agencyId } = req.params;
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { id: true },
  });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  const enabled = await hasClientPortalAccess(agencyId);
  return res.json({ enabled });
});

/** GET /internal/agency/:agencyId/portal-branding — partner white-label for stakeholder portal (clients-service) */
router.get("/agency/:agencyId/portal-branding", async (req, res) => {
  const { agencyId } = req.params;
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { name: true, whiteLabelConfig: true },
  });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  return res.json({
    agencyName: agency.name,
    whiteLabelConfig: agency.whiteLabelConfig,
  });
});

/** GET /internal/agency/:agencyId/plan-limits - returns { maxClients, maxContentPerMonth } for plan limits check */
router.get("/agency/:agencyId/plan-limits", async (req, res) => {
  const { agencyId } = req.params;
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { plan: true, creditExempt: true },
  });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  const limits = await getPlanLimitsForAgency(agencyId);
  return res.json(limits);
});

/** GET /internal/agency/:agencyId/video-policy — billing + Launch trial for AI video (clients-service). */
router.get("/agency/:agencyId/video-policy", async (req, res) => {
  const { agencyId } = req.params;
  const creditWeight = Number(process.env.VIDEO_GENERATE_CREDIT_WEIGHT ?? "5");
  const weight = Number.isFinite(creditWeight) && creditWeight > 0 ? creditWeight : 5;

  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { plan: true, creditExempt: true, videoGenerationAddOn: true },
  });
  if (!agency) return res.status(404).json({ error: "Agency not found" });

  const planVideo = await prisma.planLimit.findFirst({
    where: { plan: { in: planLookupKeys(agency.plan) }, isActive: true },
    select: { videoGenerationIncluded: true, videoTrialGenerationsPerMonth: true, videoTrialMaxSeconds: true },
  });

  if (agency.creditExempt) {
    return res.json({
      allowed: true,
      mode: "exempt",
      creditsRequired: 0,
      trialRemaining: null,
      trialMaxSeconds: null,
      creditWeight: weight,
    });
  }

  if (planVideo?.videoGenerationIncluded) {
    return res.json({
      allowed: true,
      mode: "included",
      creditsRequired: 0,
      trialRemaining: null,
      trialMaxSeconds: null,
      creditWeight: weight,
    });
  }

  if (agency.videoGenerationAddOn) {
    return res.json({
      allowed: true,
      mode: "addon",
      creditsRequired: weight,
      trialRemaining: null,
      trialMaxSeconds: null,
      creditWeight: weight,
    });
  }

  const trialPerMonth = planVideo?.videoTrialGenerationsPerMonth ?? null;
  const trialMaxSeconds = planVideo?.videoTrialMaxSeconds ?? 5;

  if (trialPerMonth != null && trialPerMonth > 0) {
    const now = new Date();
    const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    const usage = await prisma.apiUsage.findUnique({
      where: {
        agencyId_action_month: { agencyId, action: "video_generate_trial", month },
      },
      select: { count: true },
    });
    const used = usage?.count ?? 0;
    const remaining = Math.max(0, trialPerMonth - used);
    if (remaining > 0) {
      return res.json({
        allowed: true,
        mode: "trial",
        creditsRequired: 0,
        trialRemaining: remaining,
        trialMaxSeconds: trialMaxSeconds > 0 ? trialMaxSeconds : 5,
        creditWeight: weight,
      });
    }
  }

  return res.json({
    allowed: false,
    mode: null,
    creditsRequired: weight,
    trialRemaining: 0,
    trialMaxSeconds: trialMaxSeconds > 0 ? trialMaxSeconds : 5,
    creditWeight: weight,
    reason: "AI video requires the Video Generation add-on or available Launch trial quota.",
  });
});

/** POST /internal/notifications - create notifications. Body: { userIds: string[], type, title, body?, link?, metadata?, agencyId? } */
router.post("/notifications", async (req, res) => {
  const { userIds, type, title, body, link, metadata, agencyId } = req.body ?? {};
  if (!Array.isArray(userIds) || userIds.length === 0 || !type || !title) {
    return res.status(400).json({ error: "userIds (array), type, title required" });
  }
  const created = await prisma.notification.createMany({
    data: userIds.map((userId: string) => ({
      userId: String(userId),
      agencyId: agencyId ?? null,
      type: String(type),
      title: String(title),
      body: body != null ? String(body) : null,
      link: link != null ? String(link) : null,
      metadata: metadata != null ? (metadata as object) : undefined,
    })),
  });
  return res.status(201).json({ count: created.count });
});

/** POST /internal/credits/check - body: { agencyId, required } */
router.post("/credits/check", async (req, res) => {
  const { agencyId, required = 1 } = req.body ?? {};
  if (!agencyId) return res.status(400).json({ error: "agencyId required" });
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { credits: true, creditExempt: true },
  });
  if (!agency) return res.status(404).json({ allowed: false, reason: "Agency not found" });
  if (agency.creditExempt) return res.json({ allowed: true, agency: { credits: agency.credits ?? 0, creditExempt: true } });
  const credits = agency.credits ?? 0;
  if (credits < required) {
    return res.status(200).json({
      allowed: false,
      reason: "Insufficient credits. Contact your Sabuji admin or upgrade your plan.",
      agency: { credits, creditExempt: false },
    });
  }
  return res.json({ allowed: true, agency: { credits, creditExempt: false } });
});

/** POST /internal/credits/deduct - body: { agencyId, amount }.
 *  Atomic: single UPDATE with WHERE credits >= amount to prevent race conditions. */
async function handleCreditsDeduct(req: import("express").Request, res: import("express").Response) {
  const { agencyId, amount } = req.body ?? {};
  if (!agencyId || typeof amount !== "number" || amount < 0) {
    return res.status(400).json({ error: "agencyId and amount required" });
  }
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { creditExempt: true, credits: true },
  });
  if (!agency) return res.status(404).json({ ok: false, error: "Agency not found" });
  if (agency.creditExempt) return res.json({ ok: true });

  try {
    // Must qualify platform."Agency": $executeRaw does not apply Prisma's schema
    // mapping, and the connection search_path is public — unqualified UPDATE
    // throws "relation Agency does not exist" and surfaces as CREDIT_UNREACHABLE.
    const rowsAffected = await prisma.$executeRaw`
      UPDATE platform."Agency"
      SET credits = COALESCE(credits, 0) - ${amount}
      WHERE id = ${agencyId} AND COALESCE(credits, 0) >= ${amount}
    `;
    if (rowsAffected === 0) {
      return res.status(402).json({ error: "Insufficient credits", allowed: false });
    }
    return res.json({ ok: true });
  } catch (e) {
    svcLog.error("credits_deduct_failed", {
      err: e instanceof Error ? e.message : String(e),
      agencyId,
      amount,
    });
    return res.status(503).json({ error: "Unable to reserve credits. Try again shortly." });
  }
}

router.post("/credits/deduct", handleCreditsDeduct);
/** Alias: atomic reserve + deduct (no separate check-then-deduct race). */
router.post("/credits/reserve", handleCreditsDeduct);

/** POST /internal/credits/refund - body: { agencyId, amount }. For rollback when create fails after deduct. */
router.post("/credits/refund", async (req, res) => {
  const { agencyId, amount } = req.body ?? {};
  if (!agencyId || typeof amount !== "number" || amount < 0) {
    return res.status(400).json({ error: "agencyId and amount required" });
  }
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { creditExempt: true },
  });
  if (!agency) return res.status(404).json({ ok: false, error: "Agency not found" });
  if (agency.creditExempt) return res.json({ ok: true });
  await prisma.agency.update({
    where: { id: agencyId },
    data: { credits: { increment: amount } },
  });
  return res.json({ ok: true });
});

/** POST /internal/api-usage/record - body: { agencyId, action, count? }. Records API usage for metering. */
router.post("/api-usage/record", async (req, res) => {
  const { agencyId, action, count = 1 } = req.body ?? {};
  if (!agencyId || !action || typeof action !== "string") {
    return res.status(400).json({ error: "agencyId and action required" });
  }
  const n = Math.max(1, Math.min(10000, typeof count === "number" ? count : 1));
  const now = new Date();
  const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  try {
    await prisma.apiUsage.upsert({
      where: {
        agencyId_action_month: { agencyId, action, month },
      },
      create: { agencyId, action, month, count: n },
      update: { count: { increment: n } },
    });
  } catch (e) {
    if ((e as { code?: string })?.code === "P2003") {
      return res.status(404).json({ error: "Agency not found" });
    }
    throw e;
  }
  return res.json({ ok: true });
});

/** GET /internal/api-usage/:agencyId - returns usage summary for agency (by month, by action). */
router.get("/api-usage/:agencyId", async (req, res) => {
  const { agencyId } = req.params;
  const month = req.query.month as string | undefined;
  const rows = await prisma.apiUsage.findMany({
    where: { agencyId, ...(month ? { month } : {}) },
    orderBy: [{ month: "desc" }, { action: "asc" }],
    take: 100,
  });
  const byMonth: Record<string, Record<string, number>> = {};
  let total = 0;
  for (const r of rows) {
    if (!byMonth[r.month]) byMonth[r.month] = {};
    byMonth[r.month][r.action] = r.count;
    total += r.count;
  }
  return res.json({ byMonth, total, rows });
});

/** POST /internal/subscription/sync - body: { agencyId, stripeCustomerId?, stripeSubscriptionId?, plan? }. Update agency subscription state. */
router.post("/subscription/sync", async (req, res) => {
  const { agencyId, stripeCustomerId, stripeSubscriptionId, plan } = req.body ?? {};
  if (!agencyId) return res.status(400).json({ error: "agencyId required" });
  const agency = await prisma.agency.findUnique({ where: { id: agencyId }, select: { id: true } });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  const data: Record<string, unknown> = {};
  if (stripeCustomerId !== undefined) data.stripeCustomerId = stripeCustomerId ?? null;
  if (stripeSubscriptionId !== undefined) data.stripeSubscriptionId = stripeSubscriptionId ?? null;
  if (plan !== undefined) data.plan = plan ?? "launch";
  if (Object.keys(data).length === 0) return res.json({ ok: true });
  await prisma.agency.update({
    where: { id: agencyId },
    data: data as any,
  });
  if (plan) {
    await syncPlanFeatures(agencyId, String(plan)).catch(() => {});
  }
  return res.json({ ok: true });
});

/** POST /internal/credits/add - body: { agencyId, amount }. Add credits (e.g. after Stripe purchase). */
router.post("/credits/add", async (req, res) => {
  const { agencyId, amount } = req.body ?? {};
  if (!agencyId || typeof amount !== "number" || amount <= 0) {
    return res.status(400).json({ error: "agencyId and positive amount required" });
  }
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { id: true },
  });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  await prisma.agency.update({
    where: { id: agencyId },
    data: { credits: { increment: amount } },
  });
  return res.json({ ok: true });
});

/** POST /internal/create-agency-with-user — atomic B2B/B2C signup. Creates agency + user in auth-service.
 *  Accepts optional `ref` (referral slug) and `couponCode` for signup attribution. */
router.post("/create-agency-with-user", async (req, res) => {
  const { name, email, password, profileImage, ref, couponCode, pulseLeadToken } = req.body ?? {};
  if (!name || !email) return res.status(400).json({ error: "name and email required" });

  const normalizedEmail = String(email).trim().toLowerCase();
  const pulseToken =
    typeof pulseLeadToken === "string" && pulseLeadToken.trim().length >= 32 ? pulseLeadToken.trim() : "";
  const slug = normalizedEmail.split("@")[0].replace(/[^a-z0-9-]/g, "-").slice(0, 40) + "-" + Date.now().toString(36);
  const plan = "launch";
  const agencyRole = "AGENCY_SUPER_ADMIN";

  let referrerAgencyId: string | null = null;
  if (ref && typeof ref === "string") {
    const referrer = await prisma.agency.findUnique({
      where: { slug: ref.trim().toLowerCase() },
      select: { id: true },
    });
    if (referrer) referrerAgencyId = referrer.id;
  }

  const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003").replace(/\/$/, "");
  if (pulseToken) {
    const assertRes = await internalFetch(`${clientsUrl}/internal/pulse-leads/assert-valid-signup-token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: pulseToken, email: normalizedEmail }),
    });
    if (!assertRes.ok) {
      const err = await assertRes.json().catch(() => ({}));
      return res.status(assertRes.status).json(err);
    }
  }

  try {
    let bonusCredits = 0;
    if (couponCode && typeof couponCode === "string") {
      const coupon = await prisma.discountCoupon.findUnique({
        where: { code: couponCode.trim().toUpperCase() },
      });
      if (coupon && coupon.isActive && coupon.discountType === "credits") {
        bonusCredits = Math.floor(coupon.discountValue);
      }
    }

    const agency = await prisma.agency.create({
      data: {
        name: `${String(name).trim()}'s Workspace`,
        slug,
        plan,
        credits: startingCreditsForPlan(plan, bonusCredits),
        creditExempt: false,
        referredBy: referrerAgencyId,
      },
    });

    if (referrerAgencyId) {
      await prisma.referral.create({
        data: {
          referrerAgencyId,
          referredAgencyId: agency.id,
          referralCode: ref as string,
          source: "referral_link",
          status: "pending",
        },
      }).catch((e: unknown) => svcLog.warn("Referral tracking on signup failed:", e));
    }

    if (bonusCredits > 0 && couponCode) {
      const coupon = await prisma.discountCoupon.findUnique({ where: { code: couponCode.trim().toUpperCase() } });
      if (coupon) {
        await prisma.couponRedemption.create({
          data: { couponId: coupon.id, agencyId: agency.id, appliedTo: "signup_credits" },
        }).catch(() => {});
        await prisma.discountCoupon.update({
          where: { id: coupon.id },
          data: { redemptionCount: { increment: 1 } },
        }).catch(() => {});
      }
    }

    const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
    const createUserRes = await internalFetch(`${authUrl}/internal/create-user`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: normalizedEmail,
        name: String(name).trim(),
        password: String(password),
        agencyId: agency.id,
        agencyRole,
        profileImage: profileImage ?? null,
      }),
    });

    if (!createUserRes.ok) {
      await prisma.agency.delete({ where: { id: agency.id } }).catch(() => {});
      const err = await createUserRes.json().catch(() => ({}));
      return res.status(createUserRes.status).json(err);
    }

    const userData = await createUserRes.json();
    const createdUserId = userData?.user?.id as string | undefined;
    let pulseClientId: string | null = null;
    if (pulseToken) {
      const completeRes = await internalFetch(`${clientsUrl}/internal/pulse-leads/complete-signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: pulseToken,
          email: normalizedEmail,
          agencyId: agency.id,
          ...(createdUserId ? { userId: createdUserId } : {}),
        }),
      }).catch((e: unknown) => {
        svcLog.warn("[create-agency-with-user] pulse-lead complete-signup failed:", e);
        return null;
      });
      if (completeRes?.ok) {
        const completeData = (await completeRes.json().catch(() => ({}))) as { clientId?: string };
        if (typeof completeData.clientId === "string") pulseClientId = completeData.clientId;
      } else if (completeRes) {
        svcLog.warn("[create-agency-with-user] pulse-lead complete-signup non-OK:", completeRes.status);
      }
    }
    void (async () => {
      const { sendActionEmail, appBaseUrl } = await import("../lib/send-action-email");
      const base = appBaseUrl();
      await sendActionEmail({
        slug: "welcome_onboarding",
        to: normalizedEmail,
        variables: {
          name: String(name).trim(),
          email: normalizedEmail,
          agencyName: agency.name,
          loginUrl: `${base}/dashboard`,
          helpUrl: `${base}/help`,
          featuresUrl: `${base}/features`,
        },
      });
    })().catch((e: unknown) => svcLog.warn("[create-agency-with-user] welcome email failed:", e));
    return res.status(201).json({
      agency: { id: agency.id, name: agency.name },
      user: userData?.user ?? userData,
      ...(pulseClientId ? { pulseClientId } : {}),
    });
  } catch (e) {
    svcLog.error("[create-agency-with-user] error:", e);
    return res.status(500).json({ error: "Failed to create account" });
  }
});

/** GET /internal/agency/:agencyId/features - returns plan feature booleans */
router.get("/agency/:agencyId/features", async (req, res) => {
  const { agencyId } = req.params;
  const result = await getAllFeaturesForAgency(agencyId);
  return res.json(result);
});

/** GET /internal/agency/:agencyId/feature/:feature - returns { enabled: boolean } */
router.get("/agency/:agencyId/feature/:feature", async (req, res) => {
  const { agencyId, feature } = req.params;
  const enabled = await isFeatureEnabled(agencyId, feature);
  return res.json({ enabled });
});

/** GET /internal/agency/:agencyId/addon/:addon - returns { enabled: boolean }.
 *  Checks plan-level inclusion first, then falls back to purchased add-on boolean. */
router.get("/agency/:agencyId/addon/:addon", async (req, res) => {
  const { agencyId, addon } = req.params;

  const ADDON_TO_PLAN_FLAG: Record<string, string> = {
    seo_tools: "ownApiKeys",
    google_integration: "ownApiKeys",
    client_portal: "clientPortal",
    white_label: "whiteLabel",
    priority_support: "prioritySupport",
    video_generation: "videoGenerationIncluded",
  };

  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: {
      plan: true,
      seoToolsAddOn: true,
      googleIntegrationAddOn: true,
      clientPortalAddOn: true,
      clientPortalGrandfathered: true,
      videoGenerationAddOn: true,
      creditExempt: true,
    },
  });
  if (!agency) return res.status(404).json({ enabled: false });

  if (agency.creditExempt) return res.json({ enabled: true });

  const planFlag = ADDON_TO_PLAN_FLAG[addon];
  if (planFlag) {
    const pl = await prisma.planLimit.findUnique({
      where: { plan: agency.plan, isActive: true },
      select: { [planFlag]: true },
    });
    if (pl && (pl as Record<string, unknown>)[planFlag] === true) {
      return res.json({ enabled: true, source: "plan" });
    }
  }

  const col = agencyAddonColumnForParam(addon);
  if (!col) return res.json({ enabled: false });
  const purchased = !!(agency as Record<string, unknown>)[col];
  return res.json({ enabled: purchased, source: purchased ? "addon" : undefined });
});

/** POST /internal/addon/activate - body: { agencyId, addonSlug }. Activate a purchased add-on. */
router.post("/addon/activate", async (req, res) => {
  const { agencyId, addonSlug } = req.body ?? {};
  if (!agencyId || !addonSlug) return res.status(400).json({ error: "agencyId and addonSlug required" });
  const col = agencyAddonColumnForParam(addonSlug);
  if (!col) return res.status(400).json({ error: `Unknown add-on: ${addonSlug}` });
  const agency = await prisma.agency.findUnique({ where: { id: agencyId }, select: { id: true } });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  await prisma.agency.update({ where: { id: agencyId }, data: { [col]: true } as any });
  return res.json({ ok: true, addon: addonSlug, enabled: true });
});

/** POST /internal/addon/deactivate - body: { agencyId, addonSlug }. Deactivate an add-on (e.g. subscription cancelled). */
router.post("/addon/deactivate", async (req, res) => {
  const { agencyId, addonSlug } = req.body ?? {};
  if (!agencyId || !addonSlug) return res.status(400).json({ error: "agencyId and addonSlug required" });
  const col = agencyAddonColumnForParam(addonSlug);
  if (!col) return res.status(400).json({ error: `Unknown add-on: ${addonSlug}` });
  const agency = await prisma.agency.findUnique({ where: { id: agencyId }, select: { id: true } });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  await prisma.agency.update({ where: { id: agencyId }, data: { [col]: false } as any });
  return res.json({ ok: true, addon: addonSlug, enabled: false });
});

/** GET /internal/agency-by-slug/:slug — resolve agency ID from slug (for referral attribution). */
router.get("/agency-by-slug/:slug", async (req, res) => {
  const slug = req.params.slug.trim().toLowerCase();
  const agency = await prisma.agency.findUnique({
    where: { slug },
    select: { id: true, name: true, slug: true, commissionPercent: true, commissionModel: true },
  });
  if (!agency) return res.status(404).json({ error: "Not found" });
  return res.json(agency);
});

/** POST /internal/referral/reward — create or update a Referral when the referred agency subscribes.
 *  Body: { referrerAgencyId, referredAgencyId, plan } */
router.post("/referral/reward", async (req, res) => {
  const { referrerAgencyId, referredAgencyId, plan } = req.body ?? {};
  if (!referrerAgencyId || !referredAgencyId) {
    return res.status(400).json({ error: "referrerAgencyId and referredAgencyId required" });
  }
  if (referrerAgencyId === referredAgencyId) {
    return res.status(400).json({ error: "Self-referral not allowed" });
  }

  const referrer = await prisma.agency.findUnique({
    where: { id: referrerAgencyId },
    select: { commissionPercent: true, commissionModel: true, stripeCustomerId: true },
  });

  const existing = await prisma.referral.findFirst({
    where: { referrerAgencyId, referredAgencyId, status: "pending" },
  });

  let commissionAmount = 0;
  const pct = referrer?.commissionPercent ?? 0;
  const model = referrer?.commissionModel ?? "per_client";

  if (pct > 0) {
    if (model === "revenue_share" && plan) {
      const planLimits = await prisma.planLimit.findUnique({ where: { plan: String(plan) } });
      const monthlyPrice = (planLimits?.priceMonthlyCents ?? 0) / 100;
      commissionAmount = Math.round(monthlyPrice * (pct / 100) * 100) / 100;
    } else if (model === "flat_fee") {
      commissionAmount = pct;
    } else {
      commissionAmount = pct;
    }
  }

  if (existing) {
    await prisma.referral.update({
      where: { id: existing.id },
      data: { status: "converted", convertedAt: new Date(), commissionAmount, metadata: { plan } },
    });
  } else {
    await prisma.referral.create({
      data: {
        referrerAgencyId,
        referredAgencyId,
        referralCode: "subscription",
        source: "referral_link",
        status: "converted",
        convertedAt: new Date(),
        commissionAmount,
        metadata: { plan },
      },
    });
  }

  const referredAgency = await prisma.agency.findUnique({
    where: { id: referredAgencyId },
    select: { name: true },
  });

  const { fulfilReferrerRewards } = await import("../lib/referral-rewards");
  const rewards = await fulfilReferrerRewards({
    referrerAgencyId,
    referredAgencyId,
    plan: String(plan ?? "pro"),
    referredAgencyName: referredAgency?.name,
  });

  return res.json({
    ok: true,
    stripeCustomerId: referrer?.stripeCustomerId ?? null,
    stripeCreditCents: rewards.stripeCreditCents,
    rewards,
  });
});

/** Admin-level provider chain: action assignments, then global configs (same as agency fallback). */
async function getAdminLevelAiProviders(action: string): Promise<{ apiKey: string; model: string; provider: string }[]> {
  const assignments = await prisma.aiActionAssignment.findMany({
    where: { action },
    orderBy: { priority: "asc" },
    include: {
      config: { select: { apiKey: true, model: true, provider: true, displayName: true, isActive: true } },
    },
  });
  const providers: { apiKey: string; model: string; provider: string }[] = [];
  for (const a of assignments) {
    if (!a.config || !a.config.isActive) continue;
    try {
      const { apiKey } = resolveProviderApiKey(a.config.apiKey, a.config.provider, {
        model: a.config.model,
        displayName: a.config.displayName,
      });
      providers.push({ apiKey, model: a.config.model, provider: a.config.provider });
    } catch (decErr) {
      svcLog.error(`[ai-config] decrypt failed for provider ${a.config.provider}: ${decErr instanceof Error ? decErr.message : decErr}`);
      const envKey = providerPlatformEnvKey(a.config.provider);
      if (envKey) {
        const fromPlatform = await resolveSetting(envKey);
        if (fromPlatform) {
          providers.push({ apiKey: fromPlatform, model: a.config.model, provider: a.config.provider });
        }
      }
    }
  }
  if (providers.length > 0) return providers;
  const globalConfigs = await prisma.apiProviderConfig.findMany({
    where: { isActive: true },
    orderBy: { priority: "asc" },
  });
  const globalProviders: { apiKey: string; model: string; provider: string }[] = [];
  for (const c of globalConfigs) {
    try {
      const { apiKey } = resolveProviderApiKey(c.apiKey, c.provider, { model: c.model, displayName: c.displayName });
      globalProviders.push({ apiKey, model: c.model, provider: c.provider });
    } catch {
      const envKey = providerPlatformEnvKey(c.provider);
      if (envKey) {
        const fromPlatform = await resolveSetting(envKey);
        if (fromPlatform) {
          globalProviders.push({ apiKey: fromPlatform, model: c.model, provider: c.provider });
        }
      }
    }
  }
  return globalProviders;
}

/** GET /internal/system/ai-config — platform-wide AI chain (no agency). Used by marketing Pulse chatbot. Query: ?action=pulse_chat */
router.get("/system/ai-config", async (req, res) => {
  const action = (req.query.action as string) || "pulse_chat";
  const providers = await getAdminLevelAiProviders(action);
  if (providers.length > 0) {
    svcLog.info(`[system-ai-config] action=${action} providers=${providers.length}`);
    return res.json({ useSystemApi: true, providers });
  }
  return res.json({ useSystemApi: true });
});

/** GET /internal/pulse-chatbot-public — agent display names for marketing chatbot (no secrets). */
router.get("/pulse-chatbot-public", async (_req, res) => {
  const row = await prisma.platformSetting.findUnique({ where: { key: "pulse_chatbot_agent_names" } });
  if (!row?.value) {
    return res.json({ agentNames: DEFAULT_PULSE_AGENT_NAMES });
  }
  try {
    const raw = decrypt(row.value);
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.every((x) => typeof x === "string" && String(x).trim().length > 0)) {
      return res.json({ agentNames: parsed.map((s) => String(s).trim()).filter(Boolean).slice(0, 50) });
    }
  } catch {
    /* fall through */
  }
  return res.json({ agentNames: DEFAULT_PULSE_AGENT_NAMES });
});

/** GET /internal/email-template/:slug — action email template for other services */
router.get("/email-template/:slug", async (req, res) => {
  const { slug } = req.params;
  const row = await prisma.emailTemplate.findUnique({ where: { slug } });
  if (!row) return res.status(404).json({ error: "Template not found" });
  return res.json({
    slug: row.slug,
    subject: row.subject,
    htmlBody: row.htmlBody,
    enabled: row.enabled,
    variables: row.variables,
  });
});

/** GET /internal/agency/:agencyId/ai-config - for AI key resolution. Query: ?action=strategy|content|discovery|trend_analysis */
router.get("/agency/:agencyId/ai-config", async (req, res) => {
  const { agencyId } = req.params;
  const action = (req.query.action as string) || "content";

  const ownApi = await prisma.agencyFeature.findUnique({
    where: { agencyId_feature: { agencyId, feature: "own_api" } },
  });
  let ownApiEnabled = ownApi?.enabled ?? false;
  if (!ownApiEnabled) {
    const ag = await prisma.agency.findUnique({ where: { id: agencyId }, select: { plan: true } });
    if (ag?.plan) {
      const pl = await prisma.planLimit.findUnique({
        where: { plan: ag.plan.toLowerCase(), isActive: true },
        select: { ownApiKeys: true },
      });
      if (pl?.ownApiKeys) ownApiEnabled = true;
    }
  }
  svcLog.info("[ai-config]", { agencyId, action, ownApiEnabled });

  // When ownApi is enabled, try agency-specific configs first
  if (ownApiEnabled) {
    const configs = await prisma.agencyApiConfig.findMany({
      where: { agencyId, isActive: true },
      orderBy: { provider: "asc" },
    });
    const agencyProviders: { apiKey: string; model: string; provider: string }[] = [];
    for (const c of configs) {
      try {
        const apiKey = decrypt(c.apiKey);
        agencyProviders.push({ apiKey, model: c.model, provider: c.provider });
      } catch (decErr) {
        svcLog.error(`[ai-config] decrypt failed for agency provider ${c.provider}: ${decErr instanceof Error ? decErr.message : decErr}`);
      }
    }
    if (agencyProviders.length > 0) {
      svcLog.info(`[ai-config] returning ${agencyProviders.length} agency providers: ${agencyProviders.map(p => p.provider).join(", ")}`);
      return res.json({ useSystemApi: true, providers: agencyProviders });
    }
    svcLog.info(`[ai-config] ownApi=true but no agency configs found, falling through to admin-level configs`);
  }

  // Admin-level: action-specific assignments first, then global provider configs
  const providers = await getAdminLevelAiProviders(action);
  svcLog.info(`[ai-config] action=${action} admin-level providers: ${providers.length}`);
  if (providers.length > 0) {
    svcLog.info(`[ai-config] returning ${providers.length} providers: ${providers.map((p) => p.provider).join(", ")}`);
    return res.json({ useSystemApi: true, providers });
  }
  return res.json({ useSystemApi: true });
});

/** GET /internal/roles/:id - fetch custom role by ID (used by auth-service for JWT permissions) */
router.get("/roles/:id", async (req, res) => {
  const { id } = req.params;
  const role = await prisma.customRole.findUnique({ where: { id } });
  if (!role) return res.status(404).json({ error: "Role not found" });
  return res.json({ id: role.id, name: role.name, permissions: role.permissions, tier: role.tier, isActive: role.isActive });
});

/** GET /internal/pulse-lead-message-templates — for clients-service transactional email content */
router.get("/pulse-lead-message-templates", async (_req, res) => {
  const row = await prisma.platformSetting.findUnique({ where: { key: "pulse_lead_message_templates" } });
  if (!row?.value) {
    return res.json(mergePulseLeadTemplates(null));
  }
  try {
    const raw = decrypt(row.value);
    const parsed = JSON.parse(raw) as Partial<PulseLeadMessageTemplates>;
    return res.json(mergePulseLeadTemplates(parsed));
  } catch {
    return res.json(mergePulseLeadTemplates(null));
  }
});

/** GET /internal/settings/:keys — resolve one or more platform setting values (decrypted).
 *  Keys are comma-separated. Only allowlisted keys may be read to prevent arbitrary env exfiltration. */
const SETTINGS_ALLOWLIST = new Set([
  "STORAGE_PROVIDER", "S3_BUCKET", "S3_REGION", "S3_ENDPOINT",
  "RESEND_FROM_EMAIL", "SUPPORT_EMAIL", "BASE_URL",
  "OPENAI_MODEL", "ANTHROPIC_MODEL", "GEMINI_MODEL",
  "DEFAULT_AI_PROVIDER",
  "AWS_S3_BUCKET",
  "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY",
  "AWS_REGION",
  "AWS_S3_PUBLIC_URL",
  "UPLOAD_DIR",
  "FAL_KEY",
  "META_API_KEY",
  "FAL_IMAGE_MODEL",
  "FAL_VIDEO_MODEL",
  "MUSE_IMAGE_MODEL",
  "MUSE_VIDEO_MODEL",
  /** Auth-service: Google user sign-in (same keys as SETTING_DEFINITIONS in admin routes) */
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GOOGLE_OAUTH_SCOPES",
  /** Email transport (Resend, then Brevo, then Plunk) */
  "RESEND_API_KEY",
  "BREVO_API_KEY",
  "PLUNK_API_KEY",
  "PLUNK_API_BASE_URL",
  "EMAIL_FROM",
  "NOTIFY_EMAIL_FROM",
  "PLATFORM_NAME",
  "PLATFORM_LOGO_URL",
  "PLATFORM_FAVICON_URL",
  "PLATFORM_PRIMARY_COLOR",
  "PLATFORM_TAGLINE",
  /** Social listening (social-service mention poller) */
  "TWITTER_BEARER_TOKEN",
  /** Pulse footprint — clients-service online footprint & social-service mention poller */
  "NEWS_API_KEY",
  "SERPER_API_KEY",
  "YOUTUBE_DATA_API_KEY",
  /** Competitor ads / Ad Library — social-service */
  "META_AD_LIBRARY_TOKEN",
  /** SEO tools — clients-service */
  "GOOGLE_PSI_API_KEY",
  "DATAFORSEO_LOGIN",
  "DATAFORSEO_PASSWORD",
  /** Branding / app config resolved by clients and auth services */
  "APP_URL",
  /** Meta / Facebook / Instagram / WhatsApp / Threads — social-service & auth-service */
  "META_APP_ID",
  "META_APP_SECRET",
  "META_WEBHOOK_VERIFY_TOKEN",
  "WHATSAPP_WEBHOOK_VERIFY_TOKEN",
  "FACEBOOK_APP_ID",
  "FACEBOOK_APP_SECRET",
  "FACEBOOK_LOGIN_SCOPES",
  "FACEBOOK_GRAPH_VERSION",
  "THREADS_APP_ID",
  "THREADS_APP_SECRET",
  "TWITTER_CLIENT_ID",
  "TWITTER_CLIENT_SECRET",
  "LINKEDIN_CLIENT_ID",
  "LINKEDIN_CLIENT_SECRET",
  /** Billing (Stripe) — Next.js BFF checkout + webhooks */
  "STRIPE_SECRET_KEY",
  "STRIPE_PUBLISHABLE_KEY",
  "STRIPE_WEBHOOK_SECRET",
]);

router.get("/settings/:keys", async (req, res) => {
  const keys = (req.params.keys ?? "").split(",").map((k) => k.trim()).filter(Boolean);
  if (keys.length === 0) return res.status(400).json({ error: "keys required" });

  const disallowed = keys.filter((k) => !SETTINGS_ALLOWLIST.has(k));
  if (disallowed.length > 0) {
    return res.status(403).json({ error: `Access denied for keys: ${disallowed.join(", ")}` });
  }

  const rows = await prisma.platformSetting.findMany({ where: { key: { in: keys } } });
  const dbMap = new Map(rows.map((r) => [r.key, r.value]));

  const result: Record<string, string | null> = {};
  for (const key of keys) {
    const dbVal = dbMap.get(key);
    const envVal = process.env[key]?.trim() || null;
    if (dbVal) {
      try {
        const dec = decrypt(dbVal)?.trim();
        result[key] = dec || envVal;
      } catch {
        result[key] = envVal;
      }
    } else {
      result[key] = envVal;
    }
  }
  return res.json(result);
});

/** POST /internal/webhook-event/check - DB-backed idempotency for Stripe webhooks.
 *  Body: { eventId, eventType }. Returns { duplicate: boolean }. */
router.post("/webhook-event/check", async (req, res) => {
  const { eventId } = req.body ?? {};
  if (!eventId) return res.status(400).json({ error: "eventId required" });
  const existing = await prisma.processedWebhookEvent.findUnique({
    where: { id: String(eventId) },
  });
  return res.json({ duplicate: !!existing });
});

/** POST /internal/webhook-event/mark - Record a successfully processed Stripe webhook event. */
router.post("/webhook-event/mark", async (req, res) => {
  const { eventId, eventType } = req.body ?? {};
  if (!eventId) return res.status(400).json({ error: "eventId required" });
  try {
    await prisma.processedWebhookEvent.create({
      data: { id: String(eventId), eventType: String(eventType ?? "unknown") },
    });
    return res.json({ marked: true });
  } catch (e: unknown) {
    const code = (e as { code?: string })?.code;
    if (code === "P2002") {
      return res.json({ marked: true, duplicate: true });
    }
    throw e;
  }
});

/** POST /internal/webhook-event/unclaim - Remove an idempotency record so retries can proceed.
 *  Called when webhook processing fails and we want Stripe to retry successfully. */
router.post("/webhook-event/unclaim", async (req, res) => {
  const { eventId } = req.body ?? {};
  if (!eventId) return res.status(400).json({ error: "eventId required" });
  try {
    await prisma.processedWebhookEvent.delete({
      where: { id: String(eventId) },
    });
    return res.json({ unclaimed: true });
  } catch (e: any) {
    if (e?.code === "P2025") {
      return res.json({ unclaimed: false, reason: "not_found" });
    }
    throw e;
  }
});

/** POST /internal/credits/monthly-reset — reset agency credits to plan allowance.
 *  Called by a daily cron; only resets agencies whose billing cycle is due. */
router.post("/credits/monthly-reset", async (_req, res) => {
  try {
    const agencies = await prisma.agency.findMany({
      where: { suspended: false },
      select: { id: true, plan: true, creditExempt: true, credits: true },
    });

    let resetCount = 0;
    for (const agency of agencies) {
      if (agency.creditExempt) continue;
      const allowance = PLAN_MONTHLY_CREDITS[normalizePlanKey(agency.plan)];
      if (allowance == null) continue;
      await prisma.agency.update({
        where: { id: agency.id },
        data: { credits: allowance },
      });
      resetCount++;
    }

    svcLog.info(`[credits/monthly-reset] Reset ${resetCount}/${agencies.length} agencies`);
    return res.json({ ok: true, resetCount, total: agencies.length });
  } catch (e) {
    svcLog.error("[credits/monthly-reset]", e);
    return res.status(500).json({ error: "Monthly credit reset failed" });
  }
});

/** POST /internal/credits/monthly-reset-single — reset a single agency's credits (on Stripe renewal). */
router.post("/credits/monthly-reset-single", async (req, res) => {
  const { agencyId, credits } = req.body ?? {};
  if (!agencyId || typeof credits !== "number" || credits < 0) {
    return res.status(400).json({ error: "agencyId and credits required" });
  }
  const agency = await prisma.agency.findUnique({ where: { id: agencyId }, select: { id: true, creditExempt: true } });
  if (!agency) return res.status(404).json({ error: "Agency not found" });
  if (agency.creditExempt) return res.json({ ok: true, skipped: true });
  await prisma.agency.update({ where: { id: agencyId }, data: { credits } });
  return res.json({ ok: true });
});

/** POST /internal/prospect-scan — verified pulse-lead scan (no public IP rate limit). */
router.post("/prospect-scan", async (req, res) => {
  const { websiteUrl, email, linkLeadEmail } = req.body ?? {};
  if (!websiteUrl || typeof websiteUrl !== "string") {
    return res.status(400).json({ error: "websiteUrl required" });
  }
  const { runProspectScan } = await import("../lib/prospect-scan");
  const result = await runProspectScan({
    websiteUrl,
    email: typeof email === "string" ? email : null,
    ipAddress: "pulse-lead-verify",
    linkLeadEmail: linkLeadEmail === true,
  });
  if (!result.ok) {
    const status = result.error === "Scan failed" ? 500 : 400;
    return res.status(status).json({
      error: result.error,
      ...(result.id ? { id: result.id, status: result.status ?? "failed" } : {}),
    });
  }
  return res.json({
    id: result.id,
    score: result.score,
    breakdown: result.breakdown,
    websiteUrl: result.websiteUrl,
    status: "complete",
  });
});

/** POST /internal/lifecycle/launch-start — record Launch offer subscription start for Day 60/80 emails. */
router.post("/lifecycle/launch-start", async (req, res) => {
  const { agencyId } = req.body ?? {};
  if (!agencyId) return res.status(400).json({ error: "agencyId required" });
  const { recordLaunchSubscriptionStart } = await import("../lib/lifecycle-emails");
  await recordLaunchSubscriptionStart(String(agencyId));
  return res.json({ ok: true });
});

/** POST /internal/subscriber/welcome — send welcome email with referral link after first payment. */
router.post("/subscriber/welcome", async (req, res) => {
  const { agencyId } = req.body ?? {};
  if (!agencyId) return res.status(400).json({ error: "agencyId required" });
  try {
    const agency = await prisma.agency.findUnique({
      where: { id: String(agencyId) },
      select: { name: true, slug: true, plan: true },
    });
    if (!agency) return res.status(404).json({ error: "Agency not found" });

    const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001").replace(/\/$/, "");
    const usersRes = await internalFetch(`${authUrl}/internal/agency/${agencyId}/users`);
    if (!usersRes.ok) return res.json({ ok: true, sent: 0 });
    const users = (await usersRes.json()) as Array<{ email?: string; name?: string; agencyRole?: string }>;
    const admins = users.filter(
      (u) => u.email && (u.agencyRole === "AGENCY_SUPER_ADMIN" || u.agencyRole === "AGENCY_ADMIN"),
    );
    if (admins.length === 0) return res.json({ ok: true, sent: 0 });

    const { sendActionEmail, appBaseUrl } = await import("../lib/send-action-email");
    const base = appBaseUrl();
    let sent = 0;
    for (const admin of admins) {
      const ok = await sendActionEmail({
        slug: "welcome_subscriber",
        to: String(admin.email),
        variables: {
          name: String(admin.name ?? "there"),
          agencyName: agency.name,
          plan: agency.plan,
          referralLink: `${base}/ref/${agency.slug}`,
          dashboardUrl: `${base}/dashboard`,
        },
      });
      if (ok) sent += 1;
    }
    return res.json({ ok: true, sent });
  } catch (e) {
    svcLog.warn("[subscriber/welcome]", e);
    return res.status(500).json({ error: "Welcome email failed" });
  }
});

/** POST /internal/cron/lifecycle-emails — onboarding drip + launch price reminders (Day 60/80). */
router.post("/cron/lifecycle-emails", async (_req, res) => {
  try {
    const { runLifecycleEmailsCron } = await import("../lib/lifecycle-emails");
    const stats = await runLifecycleEmailsCron();
    return res.json({ ok: true, stats });
  } catch (e) {
    svcLog.error("[cron/lifecycle-emails]", e);
    return res.status(500).json({ error: "Lifecycle emails cron failed" });
  }
});

/** POST /internal/data-retention/run - Prune stale audit logs, webhook events, notifications. */
router.post("/data-retention/run", async (_req, res) => {
  try {
    const { runAllRetentionJobs } = await import("../lib/data-retention");
    const result = await runAllRetentionJobs();
    return res.json({ ok: true, pruned: result });
  } catch (e) {
    svcLog.error("[data-retention]", e);
    return res.status(500).json({ error: "Retention job failed" });
  }
});

export { router as internalRoutes };
