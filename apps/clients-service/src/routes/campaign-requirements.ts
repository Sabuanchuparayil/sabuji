import { svcLog} from "@sabuji/shared";
import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient, isAgencyUser, canEditAsAgency } from "../lib/access";
import { runWithAiFallback, AiConfigError } from "../lib/ai";
import { checkCampaignLimit } from "../lib/plan-limits-check";
import { buildContentPromptPrefix, normalizeLanguageCode } from "@sabuji/regional-data";

const router = Router({ mergeParams: true });

async function ensureRead(req: any, res: any, next: () => void) {
  if (!isAgencyUser(req.user)) return res.status(403).json({ error: "Agency membership required" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

async function ensureWrite(req: any, res: any, next: () => void) {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Editors only" });
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  next();
}

const VALID_OBJECTIVES = ["lead_generation", "brand_awareness", "engagement", "sales", "event_promotion", "custom"];
const VALID_STATUSES = ["draft", "generated", "active", "paused", "completed"];

router.get("/", ensureRead, async (req: any, res) => {
  const list = await prisma.campaignRequirement.findMany({
    where: { clientId: req.params.clientId },
    orderBy: { createdAt: "desc" },
  });
  return res.json(list);
});

router.get("/:requirementId", ensureRead, async (req: any, res) => {
  const row = await prisma.campaignRequirement.findFirst({
    where: { id: req.params.requirementId, clientId: req.params.clientId },
  });
  if (!row) return res.status(404).json({ error: "Campaign requirement not found" });
  return res.json(row);
});

router.post("/", ensureWrite, async (req: any, res) => {
  const { clientId } = req.params;
  const agencyId = req.user.agencyId;
  const b = req.body ?? {};

  const name = typeof b.name === "string" ? b.name.trim() : "";
  const objective = typeof b.objective === "string" ? b.objective.trim() : "";
  if (!name) return res.status(400).json({ error: "name is required" });
  if (!objective || !VALID_OBJECTIVES.includes(objective)) {
    return res.status(400).json({ error: `objective must be one of: ${VALID_OBJECTIVES.join(", ")}` });
  }

  const row = await prisma.campaignRequirement.create({
    data: {
      clientId,
      agencyId,
      name,
      objective,
      description: b.description ? String(b.description).trim() : null,
      targetAudience: b.targetAudience ? String(b.targetAudience).trim() : null,
      platforms: Array.isArray(b.platforms) ? b.platforms.filter((p: unknown) => typeof p === "string") : [],
      startDate: b.startDate ? new Date(b.startDate) : null,
      endDate: b.endDate ? new Date(b.endDate) : null,
      budget: typeof b.budget === "number" ? b.budget : null,
      culturalEventId: typeof b.culturalEventId === "string" ? b.culturalEventId : null,
      hashtags: Array.isArray(b.hashtags) ? b.hashtags.filter((h: unknown) => typeof h === "string") : [],
      tone: typeof b.tone === "string" ? b.tone.trim() : null,
      contentTypes: Array.isArray(b.contentTypes) ? b.contentTypes.filter((c: unknown) => typeof c === "string") : [],
      frequency: typeof b.frequency === "string" ? b.frequency.trim() : null,
      createdById: req.user.sub ?? null,
      status: "draft",
    },
  });
  return res.status(201).json(row);
});

router.patch("/:requirementId", ensureWrite, async (req: any, res) => {
  const existing = await prisma.campaignRequirement.findFirst({
    where: { id: req.params.requirementId, clientId: req.params.clientId },
  });
  if (!existing) return res.status(404).json({ error: "Not found" });

  const b = req.body ?? {};
  const data: Record<string, unknown> = {};

  if (b.name !== undefined) data.name = String(b.name).trim();
  if (b.objective !== undefined && VALID_OBJECTIVES.includes(b.objective)) data.objective = b.objective;
  if (b.description !== undefined) data.description = b.description ? String(b.description).trim() : null;
  if (b.targetAudience !== undefined) data.targetAudience = b.targetAudience ? String(b.targetAudience).trim() : null;
  if (b.platforms !== undefined) data.platforms = Array.isArray(b.platforms) ? b.platforms : [];
  if (b.startDate !== undefined) data.startDate = b.startDate ? new Date(b.startDate) : null;
  if (b.endDate !== undefined) data.endDate = b.endDate ? new Date(b.endDate) : null;
  if (b.budget !== undefined) data.budget = typeof b.budget === "number" ? b.budget : null;
  if (b.culturalEventId !== undefined) data.culturalEventId = b.culturalEventId || null;
  if (b.hashtags !== undefined) data.hashtags = Array.isArray(b.hashtags) ? b.hashtags : [];
  if (b.tone !== undefined) data.tone = b.tone || null;
  if (b.contentTypes !== undefined) data.contentTypes = Array.isArray(b.contentTypes) ? b.contentTypes : [];
  if (b.frequency !== undefined) data.frequency = b.frequency || null;
  if (b.status !== undefined && VALID_STATUSES.includes(b.status)) data.status = b.status;

  const updated = await prisma.campaignRequirement.update({
    where: { id: existing.id },
    data: data as any,
  });
  return res.json(updated);
});

router.delete("/:requirementId", ensureWrite, async (req: any, res) => {
  const existing = await prisma.campaignRequirement.findFirst({
    where: { id: req.params.requirementId, clientId: req.params.clientId },
  });
  if (!existing) return res.status(404).json({ error: "Not found" });
  await prisma.campaignRequirement.delete({ where: { id: existing.id } });
  return res.json({ success: true });
});

router.post("/:requirementId/generate", ensureWrite, async (req: any, res) => {
  const requirement = await prisma.campaignRequirement.findFirst({
    where: { id: req.params.requirementId, clientId: req.params.clientId },
  });
  if (!requirement) return res.status(404).json({ error: "Not found" });

  const client = await prisma.client.findUnique({
    where: { id: req.params.clientId },
    select: {
      businessName: true,
      businessDescription: true,
      industry: true,
      targetAudience: true,
      preferredPlatforms: true,
      brandTone: true,
      marketingGoals: true,
      languages: true,
    },
  });

  const langCode = normalizeLanguageCode(client?.languages?.[0] ?? "en");
  const langPrefix = buildContentPromptPrefix(langCode);

  let culturalEvent: { name: string; date: Date; type: string; commercialOpportunity: string | null; hashtags: string[] } | null = null;
  if (requirement.culturalEventId) {
    culturalEvent = await prisma.culturalEvent.findUnique({
      where: { id: requirement.culturalEventId },
      select: { name: true, date: true, type: true, commercialOpportunity: true, hashtags: true },
    });
  }

  const platforms = requirement.platforms.length > 0 ? requirement.platforms : client?.preferredPlatforms ?? ["instagram"];
  const dateRange = requirement.startDate && requirement.endDate
    ? `${requirement.startDate.toISOString().split("T")[0]} to ${requirement.endDate.toISOString().split("T")[0]}`
    : "2 weeks from today";

  const prompt = `${langPrefix ? `${langPrefix}\n\n` : ""}You are a social media marketing strategist. Generate a campaign plan.

BRAND: ${client?.businessName ?? "Unknown"}
INDUSTRY: ${client?.industry ?? "General"}
DESCRIPTION: ${client?.businessDescription ?? "N/A"}
TARGET AUDIENCE: ${requirement.targetAudience || client?.targetAudience || "General audience"}
OUTPUT LANGUAGE: ${langCode}

CAMPAIGN: "${requirement.name}"
OBJECTIVE: ${requirement.objective.replace(/_/g, " ")}
${requirement.description ? `BRIEF: ${requirement.description}` : ""}
PLATFORMS: ${platforms.join(", ")}
DATE RANGE: ${dateRange}
TONE: ${requirement.tone || client?.brandTone || "professional"}
CONTENT TYPES: ${requirement.contentTypes.length > 0 ? requirement.contentTypes.join(", ") : "any"}
POSTING FREQUENCY: ${requirement.frequency || "every_other_day"}
${requirement.budget ? `BUDGET: $${requirement.budget}` : ""}
${requirement.hashtags.length > 0 ? `HASHTAGS TO USE: ${requirement.hashtags.join(", ")}` : ""}
${culturalEvent ? `CULTURAL EVENT: "${culturalEvent.name}" on ${culturalEvent.date.toISOString().split("T")[0]} (${culturalEvent.type}). Opportunity: ${culturalEvent.commercialOpportunity ?? "N/A"}. Hashtags: ${culturalEvent.hashtags.join(", ")}` : ""}

Return ONLY valid JSON with this structure:
{
  "summary": "2-3 sentence campaign overview",
  "theme": "campaign theme/tagline",
  "posts": [
    {
      "day": 1,
      "date": "YYYY-MM-DD",
      "platform": "instagram",
      "contentType": "image_post",
      "caption": "Full caption text with emojis",
      "hashtags": ["hashtag1", "hashtag2"],
      "visualDescription": "Description of the image/video to create",
      "bestTime": "10:00 AM"
    }
  ],
  "tips": ["tip1", "tip2"]
}

Generate ${requirement.frequency === "daily" ? "14" : requirement.frequency === "weekly" ? "4" : "7"} posts spread across the date range and platforms.`;

  try {
    const result = await runWithAiFallback(req.user.agencyId, "content", async (ctx) => {
      const response = await ctx.client.messages.create({
        model: ctx.model,
        max_tokens: 4000,
        messages: [{ role: "user", content: prompt }],
      });
      const text = response.content
        .filter((b: any) => b.type === "text")
        .map((b: any) => b.text)
        .join("");
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON in AI response");
      return JSON.parse(jsonMatch[0]);
    });

    const updated = await prisma.campaignRequirement.update({
      where: { id: requirement.id },
      data: { generatedContent: result as any, status: "generated" },
    });
    return res.json(updated);
  } catch (e) {
    if (e instanceof AiConfigError) {
      return res.status(503).json({ error: "AI not configured", code: "AI_NOT_CONFIGURED" });
    }
    svcLog.error("[campaign-generate] error:", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to generate campaign plan" });
  }
});

router.post("/:requirementId/activate", ensureWrite, async (req: any, res) => {
  const existing = await prisma.campaignRequirement.findFirst({
    where: { id: req.params.requirementId, clientId: req.params.clientId },
  });
  if (!existing) return res.status(404).json({ error: "Not found" });
  if (existing.status !== "generated" && existing.status !== "paused") {
    return res.status(400).json({ error: "Campaign must be generated or paused to activate" });
  }

  const client = await prisma.client.findUnique({
    where: { id: req.params.clientId },
    select: { agencyId: true },
  });
  if (!client?.agencyId) return res.status(404).json({ error: "Client not found" });

  const activeCount = await prisma.campaignRequirement.count({
    where: { client: { agencyId: client.agencyId }, status: "active" },
  });
  const limitCheck = await checkCampaignLimit(client.agencyId, activeCount + 1);
  if (!limitCheck.allowed) {
    return res.status(403).json({ error: limitCheck.reason, code: "PLAN_LIMIT" });
  }

  const plan = existing.generatedContent as {
    posts?: Array<{
      date?: string;
      platform?: string;
      contentType?: string;
      caption?: string;
      hashtags?: string[];
      visualDescription?: string;
      bestTime?: string;
    }>;
  } | null;

  let createdCount = 0;
  if (plan?.posts?.length) {
    for (const post of plan.posts) {
      const scheduledFor = post.date ? parseScheduleDate(post.date, post.bestTime) : null;
      await prisma.contentItem.create({
        data: {
          clientId: req.params.clientId,
          campaignRequirementId: existing.id,
          contentType: post.contentType ?? "image_post",
          platform: post.platform ?? "instagram",
          title: `${existing.name} - ${post.contentType ?? "Post"}`,
          caption: post.caption ?? "",
          contentTheme: existing.objective.replace(/_/g, " "),
          hashtags: post.hashtags ?? existing.hashtags,
          scheduledFor,
          status: scheduledFor ? "scheduled" : "draft",
        },
      });
      createdCount++;
    }
  }

  const updated = await prisma.campaignRequirement.update({
    where: { id: existing.id },
    data: { status: "active" },
  });
  return res.json({ ...updated, contentItemsCreated: createdCount });
});

function parseScheduleDate(dateStr: string, timeStr?: string): Date | null {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return null;
    if (timeStr) {
      const match = timeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
      if (match) {
        let hours = parseInt(match[1]);
        const mins = parseInt(match[2]);
        if (match[3]?.toUpperCase() === "PM" && hours < 12) hours += 12;
        if (match[3]?.toUpperCase() === "AM" && hours === 12) hours = 0;
        d.setHours(hours, mins, 0, 0);
      }
    }
    return d;
  } catch {
    return null;
  }
}

export default router;
