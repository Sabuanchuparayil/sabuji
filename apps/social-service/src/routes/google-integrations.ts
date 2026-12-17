import { svcLog} from "@sabuji/shared";
import { Router, type Response } from "express";
import { requireAuth, requireAgencyOrPortal, requireWriteAccess } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { decrypt, encrypt } from "../lib/encryption";

const openToken = (value: string): string => (value.startsWith("enc:") ? decrypt(value.slice(4)) : value);
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";

const router = Router();
router.use(requireAuth);
router.use(requireAgencyOrPortal);

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID ?? "";
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET ?? "";
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI ?? "";

async function requireGoogleAddon(req: any, res: any, next: () => void) {
  const agencyId = req.user?.agencyId;
  if (!agencyId) return res.status(403).json({ error: "Agency required" });
  try {
    const url = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002");
    const addonRes = await internalFetch(`${url}/internal/agency/${agencyId}/addon/google_integration`);
    if (addonRes.ok) {
      const data = (await addonRes.json()) as { enabled?: boolean };
      if (data.enabled) return next();
    }
  } catch { /* fall through */ }
  return res.status(403).json({ error: "Google Integration add-on required. Upgrade your plan or purchase the add-on.", code: "ADDON_REQUIRED" });
}

router.get("/auth-url", requireGoogleAddon, async (req: any, res: Response) => {
  if (!GOOGLE_CLIENT_ID) return res.status(503).json({ error: "Google integration not configured" });

  const type = (req.query.type as string) || "ga4";
  const clientId = req.query.clientId as string;

  const scopes: string[] = [];
  if (type === "ga4") scopes.push("https://www.googleapis.com/auth/analytics.readonly");
  if (type === "gsc") scopes.push("https://www.googleapis.com/auth/webmasters.readonly");
  if (type === "ads") scopes.push("https://www.googleapis.com/auth/adwords");
  scopes.push("openid", "email");

  const state = JSON.stringify({ type, clientId: clientId || null, agencyId: req.user.agencyId });
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: GOOGLE_REDIRECT_URI,
    response_type: "code",
    scope: scopes.join(" "),
    access_type: "offline",
    prompt: "consent",
    state,
  });

  return res.json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params}` });
});

router.get("/", async (req: any, res) => {
  const agencyId = req.user.agencyId;
  if (!agencyId) return res.status(403).json({ error: "Agency required" });

  const integrations = await prisma.googleIntegration.findMany({
    where: { agencyId, isActive: true },
    select: { id: true, type: true, propertyId: true, email: true, clientId: true, isActive: true, createdAt: true },
  });
  return res.json(integrations);
});

router.delete("/:id", requireWriteAccess, async (req: any, res: Response) => {
  const integration = await prisma.googleIntegration.findFirst({
    where: { id: req.params.id, agencyId: req.user.agencyId },
  });
  if (!integration) return res.status(404).json({ error: "Integration not found" });
  await prisma.googleIntegration.update({ where: { id: integration.id }, data: { isActive: false } });
  return res.json({ success: true });
});

async function getValidToken(integration: { id: string; accessToken: string; refreshToken: string | null; tokenExpiresAt: Date | null }): Promise<string | null> {
  const accessToken = openToken(integration.accessToken);
  const refreshToken = integration.refreshToken ? openToken(integration.refreshToken) : null;
  if (integration.tokenExpiresAt && integration.tokenExpiresAt > new Date(Date.now() + 60_000)) {
    return accessToken;
  }
  if (!refreshToken || !GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) return null;
  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });
    if (!tokenRes.ok) return null;
    const tokens = (await tokenRes.json()) as { access_token?: string; expires_in?: number };
    if (!tokens.access_token) return null;
    await prisma.googleIntegration.update({
      where: { id: integration.id },
      data: {
        accessToken: `enc:${encrypt(tokens.access_token)}`,
        tokenExpiresAt: tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000) : null,
      },
    });
    return tokens.access_token;
  } catch {
    return null;
  }
}

router.get("/:id/ga4-properties", requireGoogleAddon, async (req: any, res: Response) => {
  const integration = await prisma.googleIntegration.findFirst({
    where: { id: req.params.id, agencyId: req.user.agencyId, type: "ga4", isActive: true },
  });
  if (!integration) return res.status(404).json({ error: "GA4 integration not found" });

  const token = await getValidToken(integration);
  if (!token) return res.status(401).json({ error: "Token expired. Re-connect Google Analytics." });

  try {
    const apiRes = await fetch("https://analyticsadmin.googleapis.com/v1beta/accountSummaries", {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!apiRes.ok) return res.status(502).json({ error: `Google API error (${apiRes.status})` });
    const data = (await apiRes.json()) as { accountSummaries?: Array<{ account: string; displayName: string; propertySummaries?: Array<{ property: string; displayName: string }> }> };
    const properties = (data.accountSummaries ?? []).flatMap((acct) =>
      (acct.propertySummaries ?? []).map((p) => ({
        accountName: acct.displayName,
        propertyId: p.property.replace("properties/", ""),
        propertyName: p.displayName,
      }))
    );
    return res.json({ properties });
  } catch (e) {
    svcLog.error("[ga4-properties]", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to fetch GA4 properties" });
  }
});

router.post("/:id/ga4-select", requireGoogleAddon, requireWriteAccess, async (req: any, res: Response) => {
  const { propertyId } = req.body ?? {};
  if (!propertyId) return res.status(400).json({ error: "propertyId required" });

  const integration = await prisma.googleIntegration.findFirst({
    where: { id: req.params.id, agencyId: req.user.agencyId, type: "ga4", isActive: true },
  });
  if (!integration) return res.status(404).json({ error: "GA4 integration not found" });

  await prisma.googleIntegration.update({
    where: { id: integration.id },
    data: { propertyId: String(propertyId) },
  });
  return res.json({ success: true });
});

router.get("/:id/ga4-report", requireGoogleAddon, async (req: any, res: Response) => {
  const integration = await prisma.googleIntegration.findFirst({
    where: { id: req.params.id, agencyId: req.user.agencyId, type: "ga4", isActive: true },
  });
  if (!integration || !integration.propertyId || integration.propertyId === "pending") {
    return res.status(400).json({ error: "GA4 property not selected. Use ga4-properties and ga4-select first." });
  }

  const token = await getValidToken(integration);
  if (!token) return res.status(401).json({ error: "Token expired. Re-connect Google Analytics." });

  const days = Math.min(90, Math.max(7, parseInt(req.query.days as string) || 30));
  const startDate = new Date(Date.now() - days * 86400000).toISOString().split("T")[0];
  const endDate = new Date().toISOString().split("T")[0];

  try {
    const apiRes = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${integration.propertyId}:runReport`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        dateRanges: [{ startDate, endDate }],
        dimensions: [{ name: "date" }],
        metrics: [
          { name: "activeUsers" },
          { name: "sessions" },
          { name: "screenPageViews" },
          { name: "bounceRate" },
          { name: "averageSessionDuration" },
        ],
        orderBys: [{ dimension: { dimensionName: "date" }, desc: false }],
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!apiRes.ok) {
      const errText = await apiRes.text().catch(() => "");
      return res.status(502).json({ error: `GA4 API error (${apiRes.status})`, detail: errText.slice(0, 500) });
    }
    const report = (await apiRes.json()) as { rows?: Array<{ dimensionValues: Array<{ value: string }>; metricValues: Array<{ value: string }> }> };
    const rows = (report.rows ?? []).map((r) => ({
      date: r.dimensionValues[0]?.value,
      activeUsers: parseInt(r.metricValues[0]?.value ?? "0"),
      sessions: parseInt(r.metricValues[1]?.value ?? "0"),
      pageViews: parseInt(r.metricValues[2]?.value ?? "0"),
      bounceRate: parseFloat(r.metricValues[3]?.value ?? "0"),
      avgSessionDuration: parseFloat(r.metricValues[4]?.value ?? "0"),
    }));
    return res.json({ propertyId: integration.propertyId, period: { startDate, endDate, days }, rows });
  } catch (e) {
    svcLog.error("[ga4-report]", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to fetch GA4 report" });
  }
});

router.get("/:id/gsc-sites", requireGoogleAddon, async (req: any, res: Response) => {
  const integration = await prisma.googleIntegration.findFirst({
    where: { id: req.params.id, agencyId: req.user.agencyId, type: "gsc", isActive: true },
  });
  if (!integration) return res.status(404).json({ error: "GSC integration not found" });

  const token = await getValidToken(integration);
  if (!token) return res.status(401).json({ error: "Token expired. Re-connect Google Search Console." });

  try {
    const apiRes = await fetch("https://www.googleapis.com/webmasters/v3/sites", {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!apiRes.ok) return res.status(502).json({ error: `GSC API error (${apiRes.status})` });
    const data = (await apiRes.json()) as { siteEntry?: Array<{ siteUrl: string; permissionLevel: string }> };
    return res.json({ sites: data.siteEntry ?? [] });
  } catch (e) {
    svcLog.error("[gsc-sites]", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to fetch GSC sites" });
  }
});

router.post("/:id/gsc-select", requireGoogleAddon, requireWriteAccess, async (req: any, res: Response) => {
  const { siteUrl } = req.body ?? {};
  if (!siteUrl) return res.status(400).json({ error: "siteUrl required" });

  const integration = await prisma.googleIntegration.findFirst({
    where: { id: req.params.id, agencyId: req.user.agencyId, type: "gsc", isActive: true },
  });
  if (!integration) return res.status(404).json({ error: "GSC integration not found" });

  await prisma.googleIntegration.update({
    where: { id: integration.id },
    data: { propertyId: String(siteUrl) },
  });
  return res.json({ success: true });
});

router.get("/:id/gsc-report", requireGoogleAddon, async (req: any, res: Response) => {
  const integration = await prisma.googleIntegration.findFirst({
    where: { id: req.params.id, agencyId: req.user.agencyId, type: "gsc", isActive: true },
  });
  if (!integration || !integration.propertyId || integration.propertyId === "pending") {
    return res.status(400).json({ error: "GSC site not selected. Use gsc-sites and gsc-select first." });
  }

  const token = await getValidToken(integration);
  if (!token) return res.status(401).json({ error: "Token expired. Re-connect Google Search Console." });

  const days = Math.min(90, Math.max(7, parseInt(req.query.days as string) || 28));
  const startDate = new Date(Date.now() - days * 86400000).toISOString().split("T")[0];
  const endDate = new Date(Date.now() - 2 * 86400000).toISOString().split("T")[0]; // GSC has ~2-day lag

  try {
    const apiRes = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(integration.propertyId)}/searchAnalytics/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        startDate,
        endDate,
        dimensions: ["query"],
        rowLimit: 50,
        type: "web",
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!apiRes.ok) {
      const errText = await apiRes.text().catch(() => "");
      return res.status(502).json({ error: `GSC API error (${apiRes.status})`, detail: errText.slice(0, 500) });
    }
    const data = (await apiRes.json()) as { rows?: Array<{ keys: string[]; clicks: number; impressions: number; ctr: number; position: number }> };
    const keywords = (data.rows ?? []).map((r) => ({
      query: r.keys[0],
      clicks: r.clicks,
      impressions: r.impressions,
      ctr: Math.round(r.ctr * 10000) / 100,
      position: Math.round(r.position * 10) / 10,
    }));
    return res.json({ siteUrl: integration.propertyId, period: { startDate, endDate, days }, keywords });
  } catch (e) {
    svcLog.error("[gsc-report]", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to fetch GSC report" });
  }
});

export { router as googleIntegrationsRoutes };
