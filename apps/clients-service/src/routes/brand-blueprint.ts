import { Router } from "express";
import type { Prisma } from "../generated/clients-client/client";
import { prisma } from "../lib/db";
import { canAccessClient, canEditAsAgency } from "../lib/access";
import { runWithAiFallback, AiConfigError } from "../lib/ai";
import { aiRateLimit } from "../middleware/ai-rate-limit";
import { checkCreditsAndDeduct, refundCredits, recordUsage, incrementClientSpent } from "../lib/plan-limits-check";
import { getCreditWeight } from "../lib/credit-weights";
import { getOrCompileStyleLockPreset, invalidateStyleLockPreset } from "../lib/style-lock-compiler";
import type { BrandKit } from "../types/brand-kit";
import { asBrandKit } from "../types/brand-kit";

const router = Router({ mergeParams: true });

function deepMergeBrandKit(base: BrandKit, patch: Record<string, unknown>): BrandKit {
  const out = { ...base } as Record<string, unknown>;
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    if (v === null) {
      out[k] = null;
      continue;
    }
    if (k === "typography" || k === "imageStyle" || k === "videoStyle" || k === "colorPalette") {
      if (v && typeof v === "object" && !Array.isArray(v) && (out[k] && typeof out[k] === "object" && !Array.isArray(out[k]))) {
        out[k] = { ...(out[k] as object), ...(v as object) };
        continue;
      }
    }
    out[k] = v;
  }
  return out as BrandKit;
}

/** GET /clients/:clientId/brand-blueprint */
router.get("/", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  const client = await prisma.client.findUnique({ where: { id: clientId } });
  if (!client) return res.status(404).json({ error: "Client not found" });
  const kit = asBrandKit(client.brandKit);
  return res.json({
    brandKit: kit,
    brandTone: client.brandTone,
    stylePresetVersion: kit.stylePresetVersion ?? 0,
    hasCompiledPreset: !!(kit.stylePresetCompiled && String(kit.stylePresetCompiled).length > 0),
  });
});

/** PUT /clients/:clientId/brand-blueprint */
router.put("/", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can update brand blueprint" });
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  const body = (req.body ?? {}) as { brandKit?: Record<string, unknown> };
  const client = await prisma.client.findUnique({ where: { id: clientId } });
  if (!client) return res.status(404).json({ error: "Client not found" });
  const existing = asBrandKit(client.brandKit);
  const nextVersion = (existing.stylePresetVersion ?? 0) + 1;
  const merged = body.brandKit
    ? deepMergeBrandKit(existing, body.brandKit)
    : existing;
  merged.stylePresetVersion = nextVersion;
  merged.stylePresetCompiled = null;
  await prisma.client.update({
    where: { id: clientId },
    data: {
      brandKit: merged as unknown as Prisma.InputJsonValue,
    },
  });
  return res.json({ ok: true, brandKit: merged, stylePresetVersion: nextVersion });
});

/** POST /clients/:clientId/brand-blueprint/auto-suggest */
router.post("/auto-suggest", aiRateLimit("content"), async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can run auto-suggest" });
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  const client = await prisma.client.findUnique({ where: { id: clientId } });
  if (!client) return res.status(404).json({ error: "Client not found" });
  const agencyId = req.user.agencyId ?? client.agencyId ?? null;
  const creditCost = getCreditWeight("content");
  if (agencyId) {
    const c = await checkCreditsAndDeduct(agencyId, creditCost);
    if (!c.allowed) return res.status(402).json({ error: c.reason ?? "Insufficient credits" });
  }
  const kit = asBrandKit(client.brandKit);
  const prompt = `Suggest brand visual defaults for a social media content engine. Return ONLY valid JSON with this shape (fill sensible strings/arrays; omit unknowns):
{
  "colorPalette": [ { "hex": "#RRGGBB", "name": "short", "usage": "e.g. primary" } ] or [],
  "imageStyle": { "lighting": "...", "composition": "...", "colorGrading": "...", "moodKeywords": ["..."], "avoidInImagery": ["..."] },
  "videoStyle": { "pacing": "...", "transitions": "...", "movement": "...", "musicMood": "..." }
}
Business: ${client.businessName}
Industry: ${client.industry}
Description: ${client.businessDescription.slice(0, 1500)}
Website: ${client.websiteUrl ?? "n/a"}
Existing brandKit (may be empty): ${JSON.stringify(kit).slice(0, 4000)}`;

  try {
    const response = await runWithAiFallback(agencyId, "content", async ({ client: aiClient, model }) =>
      aiClient.messages.create({ model, max_tokens: 2000, messages: [{ role: "user", content: prompt }] }),
    );
    const text = response.content?.[0]?.type === "text" ? (response.content[0].text ?? "") : "";
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) {
      if (agencyId) refundCredits(agencyId, creditCost).catch(() => {});
      return res.status(500).json({ error: "Could not parse suggestions" });
    }
    const suggested = JSON.parse(m[0]) as Record<string, unknown>;
    if (agencyId) {
      recordUsage(agencyId, "content");
      incrementClientSpent(clientId, creditCost);
    }
    return res.json({ suggested });
  } catch (e) {
    if (agencyId) await refundCredits(agencyId, creditCost);
    if (e instanceof AiConfigError) return res.status(503).json({ error: e.message });
    throw e;
  }
});

/** POST /clients/:clientId/brand-blueprint/compile — persist compiled preset */
router.post("/compile", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can compile" });
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  await invalidateStyleLockPreset(clientId);
  const text = await getOrCompileStyleLockPreset(clientId);
  return res.json({ stylePresetCompiled: text, length: text.length });
});

export { router as brandBlueprintRoutes };
