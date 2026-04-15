import { svcLog} from "@sabuji/shared";
import { Router } from "express";
import { requireAuth, requireAgencyOrPortal, requireWriteAccess } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { verifyClientAccess } from "../lib/verify-client-access";
import { resolveSetting } from "../lib/platform-settings";

const router = Router();
router.use(requireAuth);
router.use(requireAgencyOrPortal);

const META_AD_LIBRARY_API = "https://graph.facebook.com/v19.0/ads_archive";

router.post("/search", requireWriteAccess, async (req: any, res) => {
  const b = req.body ?? {};
  const clientId = typeof b.clientId === "string" ? b.clientId : "";
  const advertiser = typeof b.advertiser === "string" ? b.advertiser.trim() : "";
  const platform = typeof b.platform === "string" ? b.platform : "facebook";
  const country = typeof b.country === "string" && /^[A-Z]{2}$/.test(b.country) ? b.country : "US";

  if (!clientId || !advertiser) return res.status(400).json({ error: "clientId and advertiser required" });

  const allowed = await verifyClientAccess(req.user!, clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  const accessToken = await resolveSetting("META_AD_LIBRARY_TOKEN");
  if (!accessToken) return res.status(503).json({ error: "Meta Ad Library not configured", code: "ADS_INTEL_NOT_CONFIGURED" });

  try {
    const params = new URLSearchParams({
      access_token: accessToken,
      search_terms: advertiser,
      ad_reached_countries: country,
      ad_active_status: "ALL",
      fields: "id,ad_creative_bodies,ad_creative_link_titles,ad_creative_link_descriptions,ad_delivery_start_time,ad_delivery_stop_time,page_name",
      limit: "25",
    });

    const apiRes = await fetch(`${META_AD_LIBRARY_API}?${params}`, { signal: AbortSignal.timeout(15000) });
    if (!apiRes.ok) {
      const errText = await apiRes.text().catch(() => "");
      return res.status(502).json({ error: `Meta API error (${apiRes.status})`, detail: errText.slice(0, 500) });
    }
    const apiData = await apiRes.json() as any;
    const ads = (apiData.data ?? []).map((ad: any) => ({
      adId: ad.id,
      advertiser: ad.page_name ?? advertiser,
      headline: ad.ad_creative_link_titles?.[0] ?? null,
      body: ad.ad_creative_bodies?.[0] ?? null,
      description: ad.ad_creative_link_descriptions?.[0] ?? null,
      startDate: ad.ad_delivery_start_time ?? null,
      endDate: ad.ad_delivery_stop_time ?? null,
      isActive: !ad.ad_delivery_stop_time,
    }));

    for (const ad of ads.slice(0, 25)) {
      if (!ad.adId) continue;
      const data = {
        advertiser: ad.advertiser,
        headline: ad.headline,
        body: ad.body,
        startDate: ad.startDate ? new Date(ad.startDate) : null,
        endDate: ad.endDate ? new Date(ad.endDate) : null,
        isActive: ad.isActive,
      };
      await prisma.competitorAdSnapshot.upsert({
        where: { clientId_platform_adId: { clientId, platform, adId: ad.adId } },
        create: {
          agencyId: req.user.agencyId ?? "system",
          clientId,
          platform,
          adId: ad.adId,
          ...data,
        },
        update: data,
      });
    }

    return res.json({ ads, total: ads.length });
  } catch (e) {
    svcLog.error("[competitor-ads] error:", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to fetch competitor ads" });
  }
});

router.get("/", async (req: any, res) => {
  const clientId = req.query.clientId as string;
  if (!clientId) return res.status(400).json({ error: "clientId required" });
  const allowed = await verifyClientAccess(req.user!, clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  const platform = req.query.platform as string | undefined;
  const where: Record<string, unknown> = { clientId };
  if (platform) where.platform = platform;

  const snapshots = await prisma.competitorAdSnapshot.findMany({
    where,
    orderBy: { capturedAt: "desc" },
    take: 100,
    select: {
      id: true, platform: true, advertiser: true, adId: true,
      headline: true, body: true, imageUrl: true, destinationUrl: true,
      startDate: true, endDate: true, isActive: true, capturedAt: true,
    },
  });

  return res.json({ items: snapshots });
});

export { router as competitorAdsRoutes };
