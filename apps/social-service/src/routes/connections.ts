import { Router } from "express";
import { requireAuth, requireAgencyOrPortal, requireWriteAccess } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { encrypt, decrypt } from "../lib/encryption";
import { getAdapter } from "../platforms";
import jwt from "jsonwebtoken";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET!;
import { getServiceUrl } from "../lib/env";
import { verifyClientAccess } from "../lib/verify-client-access";

function getBaseUrl(): string {
  return getServiceUrl("BASE_URL", "http://localhost:3000");
}
const STATE_EXPIRY = "10m";

/** GET /connections/callback — OAuth callback (public; redirect from provider) */
router.get("/callback", async (req, res) => {
  const platform = (req.query.platform as string)?.toLowerCase();
  const code = req.query.code as string;
  const state = req.query.state as string;
  if (!platform || !code || !state) {
    return res.redirect(`${getBaseUrl()}/dashboard/settings?error=missing_params`);
  }
  let payload: { clientId: string; userId: string; agencyId: string; platform: string };
  try {
    payload = jwt.verify(state, JWT_SECRET) as typeof payload;
  } catch {
    return res.redirect(`${getBaseUrl()}/dashboard/settings?error=invalid_state`);
  }
  if (payload.platform !== platform) return res.redirect(`${getBaseUrl()}/dashboard/settings?error=platform_mismatch`);
  const adapter = getAdapter(platform);
  if (!adapter) return res.redirect(`${getBaseUrl()}/dashboard/settings?error=unsupported_platform`);
  const redirectUri = `${getBaseUrl()}/api/social/connections/callback`;
  let tokens: Awaited<ReturnType<typeof adapter.exchangeCode>>;
  try {
    tokens = await adapter.exchangeCode(code, redirectUri);
  } catch (e) {
    console.error("OAuth exchange error:", e);
    return res.redirect(`${getBaseUrl()}/dashboard/settings?error=exchange_failed`);
  }
  const accessEnc = encrypt(tokens.accessToken);
  const refreshEnc = tokens.refreshToken ? encrypt(tokens.refreshToken) : null;

  if (platform === "facebook" || platform === "instagram" || platform === "meta") {
    const graph = "https://graph.facebook.com/v21.0";
    const meRes = await fetch(`${graph}/me?access_token=${encodeURIComponent(tokens.accessToken)}`);
    if (!meRes.ok) {
      return res.redirect(`${getBaseUrl()}/dashboard/settings?error=me_failed`);
    }
    const me = (await meRes.json()) as { id: string; name: string };
    const accountsRes = await fetch(`${graph}/me/accounts?fields=id,name,access_token,instagram_business_account&access_token=${encodeURIComponent(tokens.accessToken)}`);
    if (!accountsRes.ok) {
      return res.redirect(`${getBaseUrl()}/dashboard/settings?error=accounts_failed`);
    }
    const accountsData = (await accountsRes.json()) as { data?: Array<{ id: string; name: string; access_token: string; instagram_business_account?: { id: string } }> };
    const accounts = accountsData.data ?? [];
    for (const page of accounts) {
      await prisma.platformConnection.upsert({
        where: {
          clientId_platform_platformUserId: {
            clientId: payload.clientId,
            platform: "facebook",
            platformUserId: page.id,
          },
        },
        create: {
          clientId: payload.clientId,
          agencyId: payload.agencyId,
          platform: "facebook",
          accountName: page.name,
          accountHandle: page.id,
          platformUserId: page.id,
          accessToken: encrypt(page.access_token),
          refreshToken: null,
          tokenExpiresAt: tokens.tokenExpiresAt ?? null,
          scopes: [],
          metadata: {},
        },
        update: {
          accountName: page.name,
          accessToken: encrypt(page.access_token),
          tokenExpiresAt: tokens.tokenExpiresAt ?? null,
          isActive: true,
        },
      });
    }
    for (const page of accounts) {
      if (page.instagram_business_account?.id) {
        const igId = page.instagram_business_account.id;
        const igRes = await fetch(`${graph}/${igId}?fields=username,name&access_token=${encodeURIComponent(tokens.accessToken)}`);
        const ig = igRes.ok ? ((await igRes.json()) as { username: string; name: string }) : { username: igId, name: "Instagram" };
        await prisma.platformConnection.upsert({
          where: {
            clientId_platform_platformUserId: {
              clientId: payload.clientId,
              platform: "instagram",
              platformUserId: igId,
            },
          },
          create: {
            clientId: payload.clientId,
            agencyId: payload.agencyId,
            platform: "instagram",
            accountName: ig.name,
            accountHandle: ig.username,
            platformUserId: igId,
            accessToken: accessEnc,
            refreshToken: refreshEnc,
            tokenExpiresAt: tokens.tokenExpiresAt ?? null,
            scopes: [],
            metadata: { instagramBusinessAccountId: igId, pageId: page.id },
          },
          update: {
            accountName: ig.name,
            accountHandle: ig.username,
            accessToken: accessEnc,
            refreshToken: refreshEnc,
            tokenExpiresAt: tokens.tokenExpiresAt ?? null,
            isActive: true,
          },
        });
      }
    }
    if (accounts.length === 0) {
      await prisma.platformConnection.upsert({
        where: {
          clientId_platform_platformUserId: {
            clientId: payload.clientId,
            platform: "facebook",
            platformUserId: me.id,
          },
        },
        create: {
          clientId: payload.clientId,
          agencyId: payload.agencyId,
          platform: "facebook",
          accountName: me.name,
          accountHandle: me.id,
          platformUserId: me.id,
          accessToken: accessEnc,
          refreshToken: refreshEnc,
          tokenExpiresAt: tokens.tokenExpiresAt ?? null,
          scopes: [],
          metadata: {},
        },
        update: {
          accessToken: accessEnc,
          refreshToken: refreshEnc,
          tokenExpiresAt: tokens.tokenExpiresAt ?? null,
          isActive: true,
        },
      });
    }
  } else {
    await prisma.platformConnection.upsert({
      where: {
        clientId_platform_platformUserId: {
          clientId: payload.clientId,
          platform,
          platformUserId: "pending",
        },
      },
      create: {
        clientId: payload.clientId,
        agencyId: payload.agencyId,
        platform,
        accountName: "Account",
        accountHandle: "",
        platformUserId: "pending",
        accessToken: accessEnc,
        refreshToken: refreshEnc,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
        scopes: [],
        metadata: {},
      },
      update: {
        accessToken: accessEnc,
        refreshToken: refreshEnc,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
        isActive: true,
      },
    });
  }

  return res.redirect(`${getBaseUrl()}/dashboard/settings?connected=${platform}`);
});

router.use(requireAuth);
router.use(requireAgencyOrPortal);

/** GET /connections — list connections for client */
router.get("/", async (req, res) => {
  const clientId = req.query.clientId as string;
  if (!clientId) return res.status(400).json({ error: "clientId required" });
  const allowed = await verifyClientAccess(req.user!, clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });
  const list = await prisma.platformConnection.findMany({
    where: { clientId },
    select: {
      id: true,
      platform: true,
      accountName: true,
      accountHandle: true,
      platformUserId: true,
      tokenExpiresAt: true,
      isActive: true,
      createdAt: true,
    },
  });
  const withStatus = list.map((c) => ({
    ...c,
    tokenStatus: !c.tokenExpiresAt ? "unknown" : c.tokenExpiresAt < new Date() ? "expired" : c.tokenExpiresAt < new Date(Date.now() + 24 * 60 * 60 * 1000) ? "expiring_soon" : "active",
  }));
  res.json(withStatus);
});

/** GET /connections/auth-url — generate OAuth URL (editors only, initiates connection) */
router.get("/auth-url", requireWriteAccess, async (req, res) => {
  const platform = (req.query.platform as string)?.toLowerCase();
  const clientId = req.query.clientId as string;
  if (!platform || !clientId) return res.status(400).json({ error: "platform and clientId required" });
  const allowedAuth = await verifyClientAccess(req.user!, clientId);
  if (!allowedAuth) return res.status(403).json({ error: "Forbidden" });
  const adapter = getAdapter(platform);
  if (!adapter) return res.status(400).json({ error: "Unsupported platform", platform });
  const agencyId = req.user!.agencyId ?? "platform";
  const state = jwt.sign(
    { clientId, userId: req.user!.sub, agencyId, platform },
    JWT_SECRET,
    { expiresIn: STATE_EXPIRY }
  );
  const redirectUri = `${getBaseUrl()}/api/social/connections/callback`;
  const scopes = platform === "instagram" || platform === "facebook" ? ["pages_show_list", "pages_read_engagement", "instagram_basic", "instagram_content_publish", "pages_manage_posts"] : [];
  const url = adapter.getAuthUrl(state, scopes, redirectUri);
  res.json({ url, state });
});

/** DELETE /connections/:id — disconnect (editors only) */
router.delete("/:id", requireWriteAccess, async (req, res) => {
  const id = req.params.id;
  const conn = await prisma.platformConnection.findUnique({ where: { id } });
  if (!conn) return res.status(404).json({ error: "Connection not found" });
  const allowedDel = await verifyClientAccess(req.user!, conn.clientId);
  if (!allowedDel) return res.status(403).json({ error: "Forbidden" });
  await prisma.platformConnection.delete({ where: { id } });
  res.json({ ok: true });
});

/** POST /connections/:id/refresh — force token refresh (editors only) */
router.post("/:id/refresh", requireWriteAccess, async (req, res) => {
  const id = req.params.id;
  const conn = await prisma.platformConnection.findUnique({ where: { id } });
  if (!conn) return res.status(404).json({ error: "Connection not found" });
  const allowedRefresh = await verifyClientAccess(req.user!, conn.clientId);
  if (!allowedRefresh) return res.status(403).json({ error: "Forbidden" });
  if (!conn.refreshToken) return res.status(400).json({ error: "No refresh token" });
  const adapter = getAdapter(conn.platform);
  if (!adapter) return res.status(400).json({ error: "Unsupported platform" });
  try {
    const decrypted = decrypt(conn.refreshToken);
    const tokens = await adapter.refreshAccessToken(decrypted);
    await prisma.platformConnection.update({
      where: { id },
      data: {
        accessToken: encrypt(tokens.accessToken),
        refreshToken: tokens.refreshToken ? encrypt(tokens.refreshToken) : undefined,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
      },
    });
    res.json({ ok: true });
  } catch (e) {
    console.error("Token refresh error:", e);
    res.status(502).json({ error: "Refresh failed" });
  }
});

export { router as connectionsRoutes };
