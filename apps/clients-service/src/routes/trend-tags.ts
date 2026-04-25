import { Router } from "express";
import { canAccessClient } from "../lib/access";
import { fetchTrendTagsForClient } from "../lib/trend-tags-service";

const router = Router({ mergeParams: true });

/** GET /clients/:clientId/trend-tags?platform=instagram */
router.get("/", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });
  const platform = typeof req.query.platform === "string" && req.query.platform ? req.query.platform : "instagram";
  const tags = await fetchTrendTagsForClient(clientId, platform);
  return res.json({ tags });
});

export { router as trendTagsRoutes };
