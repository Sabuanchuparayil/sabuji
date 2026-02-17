import { Router } from "express";
import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/db";
import { canAccessClient } from "../lib/access";

const router = Router({ mergeParams: true });

/** POST /clients/:clientId/discovery */
router.post("/", async (req: any, res) => {
  try {
    const allowed = await canAccessClient(req.user, req.params.clientId);
    if (!allowed) return res.status(404).json({ error: "Client not found" });
    const client = await prisma.client.findFirst({ where: { id: req.params.clientId } });
    if (!client) return res.status(404).json({ error: "Client not found" });
    const discoveryData = req.body ?? {};
    const updated = await prisma.client.update({
      where: { id: req.params.clientId },
      data: {
        businessName: discoveryData.businessName ?? client.businessName,
        businessDescription: discoveryData.businessDescription ?? client.businessDescription,
        industry: discoveryData.industry ?? client.industry,
        targetAudience: discoveryData.targetAudience ?? client.targetAudience,
        competitorWebsites: discoveryData.competitors ?? client.competitorWebsites,
        marketingGoals: discoveryData.goals ?? client.marketingGoals,
        budget: (discoveryData.budget ? { monthly: discoveryData.budget } : client.budget) as Prisma.InputJsonValue,
      },
    });
    return res.json(updated);
  } catch (e) {
    console.error("Discovery error:", e);
    return res.status(500).json({ error: "Failed to save discovery data" });
  }
});

export { router as discoveryRoutes };
