import { Router } from "express";
import { prisma } from "../lib/db";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";
import { runProspectScan } from "../lib/prospect-scan";

const router = Router();

router.get("/pulse-badge/:clientId", async (req, res) => {
  const { clientId } = req.params;
  const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
  const dataRes = await internalFetch(`${clientsUrl}/internal/clients/${clientId}/pulse-badge-data`);
  if (!dataRes.ok) return res.status(404).send("Not found");
  const { score, agencyId } = (await dataRes.json()) as { score: number | null; agencyId: string };
  if (score == null) return res.status(404).send("No score");
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { pulseBadgeEnabled: true },
  });
  if (!agency?.pulseBadgeEnabled) return res.status(404).send("Not found");

  const safeScore = Math.max(0, Math.min(100, Math.round(Number(score))));
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="200" height="28" viewBox="0 0 200 28">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" style="stop-color:#6366f1"/>
      <stop offset="100%" style="stop-color:#8b5cf6"/>
    </linearGradient>
  </defs>
  <rect width="200" height="28" rx="6" fill="url(#g)"/>
  <text x="12" y="19" font-family="system-ui,Segoe UI,sans-serif" font-size="12" font-weight="600" fill="#fff">Pulse Score</text>
  <text x="188" y="19" font-family="system-ui,Segoe UI,sans-serif" font-size="13" font-weight="700" fill="#fff" text-anchor="end">${safeScore}</text>
</svg>`;
  res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=86400");
  return res.send(svg);
});

router.post("/prospect-scan", async (req, res) => {
  const { websiteUrl, email } = req.body ?? {};
  if (!websiteUrl || typeof websiteUrl !== "string") {
    return res.status(400).json({ error: "websiteUrl required" });
  }
  const ip =
    (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
    req.socket.remoteAddress ||
    "unknown";
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recent = await prisma.prospectScan.count({
    where: { ipAddress: ip, createdAt: { gte: dayAgo } },
  });
  if (recent >= 3) {
    return res.status(429).json({
      error:
        "Free scan limit reached (3 per 24 hours per IP). Try again tomorrow or sign up for unlimited scans.",
    });
  }

  const result = await runProspectScan({
    websiteUrl,
    email: typeof email === "string" ? email : null,
    ipAddress: ip,
    linkLeadEmail: true,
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
    status: "complete",
  });
});

router.get("/prospect-scan/:id", async (req, res) => {
  const row = await prisma.prospectScan.findUnique({ where: { id: req.params.id } });
  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json({
    id: row.id,
    score: row.pulseScore,
    breakdown: row.breakdown,
    status: row.status,
    websiteUrl: row.websiteUrl,
  });
});

export { router as publicPulseRoutes };
