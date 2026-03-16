import { Router } from "express";
import { canAccessClient } from "../lib/access";
import { searchImages, suggestImagesForContent, trackDownload } from "../lib/media-service";

const router = Router({ mergeParams: true });

/** GET /clients/:clientId/media/search?q=...&page=1&perPage=12&orientation=landscape */
router.get("/search", async (req: any, res) => {
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const q = String(req.query.q ?? "").trim();
  if (!q) return res.status(400).json({ error: "Query parameter 'q' is required" });

  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const perPage = Math.min(30, Math.max(1, parseInt(req.query.perPage as string) || 12));
  const orientation = ["landscape", "portrait", "squarish"].includes(req.query.orientation as string)
    ? (req.query.orientation as "landscape" | "portrait" | "squarish")
    : undefined;

  const results = await searchImages(q, { page, perPage, orientation });
  return res.json(results);
});

/** GET /clients/:clientId/media/suggest?caption=...&platform=instagram&industry=fashion */
router.get("/suggest", async (req: any, res) => {
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const caption = String(req.query.caption ?? "").trim();
  if (!caption) return res.status(400).json({ error: "Query parameter 'caption' is required" });

  const platform = String(req.query.platform ?? "instagram");
  const industry = req.query.industry ? String(req.query.industry) : undefined;

  const suggestions = await suggestImagesForContent(caption, platform, industry);
  return res.json(suggestions);
});

/** POST /clients/:clientId/media/track-download */
router.post("/track-download", async (req: any, res) => {
  const allowed = await canAccessClient(req.user, req.params.clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const { downloadUrl } = req.body ?? {};
  if (!downloadUrl || typeof downloadUrl !== "string") {
    return res.status(400).json({ error: "downloadUrl is required" });
  }

  await trackDownload(downloadUrl);
  return res.json({ success: true });
});

export { router as mediaRoutes };
