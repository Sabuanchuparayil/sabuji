import { svcLog } from "@sabuji/shared";
import { createAiClient } from "./ai-client";
import { prisma } from "./db";
import { getAiConfig, getAiConfigProviders } from "./ai";
import { internalFetch } from "./internal-fetch";
import { getServiceUrl } from "./env";
import { generateStrategyChain } from "./strategy-chain";
import { getClientMarket } from "./pulse-engine";
import { excludedSocialPlatformsForMarket, getPulseCoveragePlatformIds } from "@sabuji/regional-data";
import { dispatchWebhook } from "./webhook-dispatcher";
import { getCreditWeight } from "./credit-weights";
import { checkCreditsAndDeduct, recordUsage, incrementClientSpent, refundCredits } from "./plan-limits-check";

export interface StrategyRequest {
  businessName: string;
  businessDescription: string;
  industry: string;
  targetAudience: string;
  competitors: string[];
  goals: string[];
  budget: number;
  platforms: string[];
  tone: string;
  painPoints: string[];
  businessLocation?: string;
  serviceArea?: string;
  targetGeographies?: string[];
  languages?: string[];
  currency?: string;
  clientNotes?: string;
  discoveryFollowUpQa?: { q: string; a: string }[];
  primaryMarket?: string;
}

export interface StrategyGenContext {
  clientId: string;
  agencyId: string | null;
  userId?: string;
  body?: Record<string, unknown>;
  /** When true, credits were reserved when the job was enqueued. */
  skipCredits?: boolean;
  creditCost?: number;
}

export interface StrategyGenError extends Error {
  status?: number;
  hint?: string;
  code?: string;
}

function strategyError(message: string, opts?: { status?: number; hint?: string; code?: string }): StrategyGenError {
  const err = new Error(message) as StrategyGenError;
  err.status = opts?.status ?? 503;
  err.hint = opts?.hint;
  err.code = opts?.code;
  return err;
}

function buildStrategyData(
  client: NonNullable<Awaited<ReturnType<typeof prisma.client.findFirst>>>,
  body: Record<string, unknown>
): StrategyRequest {
  const budgetObj = client.budget && typeof client.budget === "object" ? (client.budget as { monthly?: number }) : {};
  const clientPlatforms = Array.isArray(client.preferredPlatforms) ? client.preferredPlatforms : [];
  const clientPainPoints = Array.isArray(client.painPoints) ? client.painPoints : [];
  const clientGeo = client as {
    businessLocation?: string;
    serviceArea?: string;
    targetGeographies?: string[];
    languages?: string[];
    currency?: string;
  };
  const clientExtras =
    client.discoveryExtras && typeof client.discoveryExtras === "object" && !Array.isArray(client.discoveryExtras)
      ? (client.discoveryExtras as Record<string, unknown>)
      : {};
  const followUpQa = Array.isArray(clientExtras.followUpQa) ? (clientExtras.followUpQa as { q: string; a: string }[]) : [];
  const primaryMarket = getClientMarket({
    businessLocation: (body.businessLocation as string | undefined) ?? clientGeo.businessLocation,
    targetGeographies: Array.isArray(body.targetGeographies) && body.targetGeographies.length
      ? (body.targetGeographies as string[])
      : clientGeo.targetGeographies,
  });
  const banned = new Set(excludedSocialPlatformsForMarket(primaryMarket));
  let resolvedPlatforms: string[] =
    Array.isArray(body.platforms) && body.platforms.length > 0
      ? body.platforms.map((x: unknown) => String(x))
      : [...clientPlatforms];
  resolvedPlatforms = resolvedPlatforms.filter((p) => !banned.has(p.toLowerCase()));
  if (resolvedPlatforms.length === 0) {
    resolvedPlatforms = getPulseCoveragePlatformIds(primaryMarket).filter((p) => !banned.has(p));
  }
  return {
    businessName: (body.businessName as string | undefined) ?? client.businessName,
    businessDescription: (body.businessDescription as string | undefined) ?? client.businessDescription,
    industry: (body.industry as string | undefined) ?? client.industry,
    targetAudience: (body.targetAudience as string | undefined) ?? client.targetAudience,
    competitors: (body.competitors as string[] | undefined) ?? client.competitorWebsites ?? [],
    goals: (body.goals as string[] | undefined) ?? client.marketingGoals ?? [],
    budget: (body.budget as number | undefined) ?? budgetObj.monthly ?? 0,
    platforms: resolvedPlatforms,
    tone: (body.tone as string | undefined) ?? client.brandTone ?? "professional",
    painPoints: Array.isArray(body.painPoints) && body.painPoints.length ? (body.painPoints as string[]) : clientPainPoints,
    businessLocation: (body.businessLocation as string | undefined) ?? clientGeo.businessLocation,
    serviceArea: (body.serviceArea as string | undefined) ?? clientGeo.serviceArea,
    targetGeographies: Array.isArray(body.targetGeographies) && body.targetGeographies.length
      ? (body.targetGeographies as string[])
      : clientGeo.targetGeographies,
    languages: Array.isArray(body.languages) && body.languages.length ? (body.languages as string[]) : clientGeo.languages,
    currency: (body.currency as string | undefined) ?? clientGeo.currency ?? "USD",
    clientNotes: (client as { clientNotes?: string | null }).clientNotes ?? undefined,
    discoveryFollowUpQa: followUpQa.length > 0 ? followUpQa : undefined,
    primaryMarket,
  };
}

export async function fetchStrategyTrends(clientId: string): Promise<Record<string, unknown> | null> {
  const socialUrl = getServiceUrl("SOCIAL_SERVICE_URL", "http://localhost:4004");
  if (!socialUrl) return null;
  try {
    const r = await internalFetch(`${socialUrl}/internal/trends/${clientId}?platform=instagram`);
    return r.ok ? ((await r.json()) as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function reserveStrategyCredits(agencyId: string): Promise<{ allowed: boolean; reason?: string; creditCost: number }> {
  const creditCost = getCreditWeight("strategy");
  const check = await checkCreditsAndDeduct(agencyId, creditCost);
  return { ...check, creditCost };
}

export async function assertStrategyAiConfigured(agencyId: string | null): Promise<void> {
  const providers = await getAiConfigProviders(agencyId, "strategy");
  const configsToTry =
    Array.isArray(providers) && providers.length > 0
      ? providers.filter((p) => p.apiKey?.trim())
      : await (async () => {
          try {
            const c = await getAiConfig(agencyId, "strategy");
            return c.apiKey?.trim() ? [c] : [];
          } catch {
            return [];
          }
        })();
  if (configsToTry.length === 0) {
    throw strategyError("AI not configured. Set CLAUDE_API_KEY or configure AI in API Settings.", {
      status: 503,
      code: "AI_NOT_CONFIGURED",
    });
  }
}

export async function executeStrategyGeneration(ctx: StrategyGenContext) {
  const tStart = Date.now();
  const { clientId, agencyId, userId, body = {}, skipCredits, creditCost: presetCost } = ctx;
  const client = await prisma.client.findFirst({ where: { id: clientId } });
  if (!client) throw strategyError("Client not found", { status: 404, code: "NOT_FOUND" });

  const creditCost = presetCost ?? getCreditWeight("strategy");
  let deducted = 0;
  if (agencyId && !skipCredits) {
    const check = await checkCreditsAndDeduct(agencyId, creditCost);
    if (!check.allowed) {
      throw strategyError(check.reason ?? "Insufficient credits", { status: 402, code: "INSUFFICIENT_CREDITS" });
    }
    deducted = creditCost;
  }

  const trends = await fetchStrategyTrends(clientId);

  const strategyData = buildStrategyData(client, body);
  const providers = await getAiConfigProviders(agencyId, "strategy");
  const configsToTry: { apiKey: string; model: string; provider: string | undefined }[] =
    Array.isArray(providers) && providers.length > 0
      ? providers.filter((p) => p.apiKey?.trim()).map((p) => ({ apiKey: p.apiKey, model: p.model, provider: p.provider }))
      : await (async () => {
          try {
            const c = await getAiConfig(agencyId, "strategy");
            if (!c.apiKey?.trim()) return [];
            return [{ apiKey: c.apiKey, model: c.model, provider: c.provider }];
          } catch {
            return [];
          }
        })();

  if (configsToTry.length === 0) {
    if (deducted > 0 && agencyId) await refundCredits(agencyId, deducted);
    throw strategyError("AI not configured. Set CLAUDE_API_KEY or configure AI in API Settings.", {
      status: 503,
      code: "AI_NOT_CONFIGURED",
    });
  }

  let strategy: Awaited<ReturnType<typeof generateStrategyChain>> | null = null;
  let winningAiClient: ReturnType<typeof createAiClient> | null = null;
  let winningModel = "";
  let lastErr: unknown = null;

  for (let i = 0; i < configsToTry.length; i++) {
    const { apiKey, model, provider } = configsToTry[i];
    svcLog.info(`[strategy] try ${i + 1}/${configsToTry.length} — provider: ${provider ?? "default"}, model: ${model}`);
    const aiClient = createAiClient(apiKey, provider);
    try {
      strategy = await generateStrategyChain(aiClient as any, model, strategyData, trends ?? undefined);
      winningAiClient = aiClient;
      winningModel = model;
      break;
    } catch (chainErr: any) {
      lastErr = chainErr;
      if (i < configsToTry.length - 1) continue;
      svcLog.error("Strategy chain error:", chainErr);
    }
  }

  if (!strategy) {
    if (deducted > 0 && agencyId) await refundCredits(agencyId, deducted);
    const lastErrMsg = lastErr instanceof Error ? lastErr.message : "";
    const is401 =
      (lastErr as any)?.status === 401 ||
      (lastErrMsg.includes("authentication") && lastErrMsg.includes("key")) ||
      lastErrMsg.includes("invalid x-api-key");
    const isQuota =
      lastErrMsg.includes("quota") || lastErrMsg.includes("credit balance") || lastErrMsg.includes("billing") || (lastErr as any)?.status === 402;
    const is429 = lastErrMsg.includes("429") || (lastErr as any)?.status === 429;
    const isModel = (lastErr as any)?.status === 404 || (lastErrMsg.includes("model") && lastErrMsg.includes("not found"));
    let hint: string;
    if (is401) hint = "AI API key is invalid or expired. Check your API key in API Settings or set CLAUDE_API_KEY.";
    else if (isQuota) hint = "AI provider billing/quota issue. Check your AI provider account credits.";
    else if (is429) hint = "AI provider rate limit exceeded. Wait a moment and try again.";
    else if (isModel) hint = "AI model not found. Check the model name in API Settings.";
    else hint = lastErrMsg ? `AI provider error: ${lastErrMsg.slice(0, 200)}` : "AI provider returned an unexpected error.";
    svcLog.error("[strategy] all providers failed", { hint, lastErrMsg: lastErrMsg?.slice(0, 300), providersAttempted: configsToTry.length });
    throw strategyError(`Strategy generation failed: ${hint}`, {
      hint,
      code: is401 ? "AI_AUTH_ERROR" : isQuota ? "AI_QUOTA" : is429 ? "AI_RATE_LIMIT" : isModel ? "AI_MODEL_ERROR" : "AI_PROVIDER_ERROR",
    });
  }

  let saved: Awaited<ReturnType<typeof prisma.marketingStrategy.upsert>>;
  try {
    saved = await prisma.marketingStrategy.upsert({
      where: { clientId },
      update: {
        strategyTitle: strategy.strategyTitle,
        executiveSummary: strategy.executiveSummary,
        competitorAnalysis: strategy.competitorAnalysis,
        targetAudienceProfile: strategy.targetAudienceProfile,
        contentThemes: strategy.contentThemes,
        contentPillars: strategy.contentPillars as object,
        keyMessages: strategy.keyMessages,
        platformStrategies: strategy.platformStrategies as object,
        budgetAllocation: strategy.budgetAllocation as object,
        expectedResults: strategy.expectedResults as object,
        implementationTimeline: strategy.implementationTimeline,
        keyMilestones: strategy.keyMilestones,
      },
      create: {
        clientId,
        strategyTitle: strategy.strategyTitle,
        executiveSummary: strategy.executiveSummary,
        competitorAnalysis: strategy.competitorAnalysis,
        targetAudienceProfile: strategy.targetAudienceProfile,
        contentThemes: strategy.contentThemes,
        contentPillars: strategy.contentPillars as object,
        keyMessages: strategy.keyMessages,
        platformStrategies: strategy.platformStrategies as object,
        budgetAllocation: strategy.budgetAllocation as object,
        expectedResults: strategy.expectedResults as object,
        implementationTimeline: strategy.implementationTimeline,
        keyMilestones: strategy.keyMilestones,
      },
    });
  } catch (saveErr) {
    svcLog.error("Strategy save error:", saveErr);
    if (deducted > 0 && agencyId) await refundCredits(agencyId, deducted);
    throw strategyError("Failed to save strategy. Your discovery data was saved — try again from the Strategy tab.", {
      code: "SAVE_FAILED",
    });
  }

  try {
    const existingMilestones = await prisma.milestone.count({ where: { strategyId: saved.id } });
    if (existingMilestones === 0 && strategy.keyMilestones.length > 0) {
      const horizonDays = 90;
      const interval = Math.floor(horizonDays / strategy.keyMilestones.length);
      const startDate = new Date();
      for (let i = 0; i < strategy.keyMilestones.length; i++) {
        const targetDate = new Date(startDate);
        targetDate.setDate(targetDate.getDate() + interval * (i + 1));
        const lower = strategy.keyMilestones[i].toLowerCase();
        let category = "general";
        if (lower.includes("content") || lower.includes("post")) category = "content";
        else if (lower.includes("engage") || lower.includes("comment")) category = "engagement";
        else if (lower.includes("follow") || lower.includes("grow") || lower.includes("reach")) category = "growth";
        else if (lower.includes("brand") || lower.includes("voice")) category = "brand";
        else if (lower.includes("campaign") || lower.includes("launch")) category = "campaign";
        await prisma.milestone.create({
          data: {
            strategyId: saved.id,
            title: strategy.keyMilestones[i].slice(0, 500),
            targetDate,
            category,
          },
        });
      }
    }
  } catch (milestoneErr) {
    svcLog.warn("Auto-milestone generation failed (non-fatal):", milestoneErr);
  }

  void (async () => {
    try {
      if (!winningAiClient || !winningModel) return;
      const predRes = await (winningAiClient as any).messages.create({
        model: winningModel,
        max_tokens: 600,
        messages: [
          {
            role: "user",
            content: `Based on ${strategyData.industry} business, $${strategyData.budget}/month, ${strategyData.platforms.join(", ")}. Return JSON: { "predictions": [ {"type":"reach","timeframe":"week_1","value":15000,"confidence":80}, {"type":"engagement","timeframe":"week_1","value":750,"confidence":75} ] }`,
          },
        ],
      });
      const predText = predRes.content?.[0]?.type === "text" ? (predRes.content[0].text ?? "") : "";
      const predMatch = predText.match(/\{[\s\S]*\}/);
      if (predMatch) {
        const { predictions } = JSON.parse(predMatch[0]) as {
          predictions?: Array<{ type: string; timeframe: string; value: number; confidence: number }>;
        };
        if (Array.isArray(predictions)) {
          for (const p of predictions) {
            await prisma.prediction.create({
              data: {
                strategyId: saved.id,
                predictionType: p.type,
                timeframe: p.timeframe,
                predictedValue: p.value,
                confidence: p.confidence,
                methodology: "AI-generated",
              },
            });
          }
        }
      }
    } catch (predErr) {
      svcLog.warn("Strategy predictions failed (non-fatal background):", predErr);
    }
  })();

  const admins = await prisma.clientStakeholder.findMany({ where: { clientId, role: "CLIENT_ADMIN" }, select: { userId: true } });
  if (admins.length > 0) {
    import("./notify-in-app")
      .then(({ createNotifications }) =>
        createNotifications({
          userIds: admins.map((a) => a.userId),
          type: "strategy_ready",
          title: "Strategy ready",
          body: `Marketing strategy for ${client.businessName ?? "client"} is ready.`,
          link: `/portal/${clientId}/shared`,
          metadata: { clientId },
          agencyId: client.agencyId,
        }).catch(() => {})
      )
      .catch(() => {});
  }
  void import("./send-action-email")
    .then(({ notifyStrategyReadyEmails }) =>
      notifyStrategyReadyEmails({
        clientId,
        businessName: client.businessName ?? "Client",
        type: "Marketing Strategy",
        creatorUserId: userId,
      })
    )
    .catch(() => {});
  dispatchWebhook(clientId, "strategy.generated", {
    strategyId: saved.id,
    clientId,
    title: saved.strategyTitle,
  }).catch(() => {});

  if (agencyId) recordUsage(agencyId, "strategy");
  incrementClientSpent(clientId, creditCost);
  svcLog.info(`[strategy] total strategy generation: ${Date.now() - tStart}ms`);
  return saved;
}

export async function runStrategyJobWorker(jobId: string): Promise<void> {
  const job = await prisma.strategyGenerationJob.findUnique({ where: { id: jobId } });
  if (!job || job.status !== "pending") return;

  await prisma.strategyGenerationJob.update({
    where: { id: jobId },
    data: { status: "processing" },
  });

  const body =
    job.requestBody && typeof job.requestBody === "object" && !Array.isArray(job.requestBody)
      ? (job.requestBody as Record<string, unknown>)
      : {};

  try {
    const saved = await executeStrategyGeneration({
      clientId: job.clientId,
      agencyId: job.agencyId,
      userId: job.createdByUserId ?? undefined,
      body,
      skipCredits: job.creditCost > 0,
      creditCost: job.creditCost,
    });
    await prisma.strategyGenerationJob.update({
      where: { id: jobId },
      data: { status: "completed", strategyId: saved.id, errorMessage: null, errorCode: null },
    });
  } catch (e) {
    const err = e as StrategyGenError;
    if (job.creditCost > 0 && job.agencyId) {
      await refundCredits(job.agencyId, job.creditCost).catch(() => {});
    }
    const hintSuffix = err.hint ? ` (${err.hint})` : "";
    await prisma.strategyGenerationJob.update({
      where: { id: jobId },
      data: {
        status: "failed",
        errorMessage: (err.message ?? "Strategy generation failed") + hintSuffix,
        errorCode: err.code ?? "STRATEGY_ERROR",
      },
    });
  }
}
