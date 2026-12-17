import { createHmac, timingSafeEqual } from "crypto";
import { Router, type Request, type Response } from "express";
import { publicAppOrigin, svcLog } from "@sabuji/shared";
import { prisma } from "../lib/db";
import { encrypt } from "../lib/encryption";
import { verifyClientAccess } from "../lib/verify-client-access";
import { requireAuth, requireAgencyOrPortal, requireWriteAccess } from "../middleware/tenant";
import { describeGoogleAdsCustomer, googleAdsAdapter, listGoogleAdsCustomers } from "../platforms/google-ads";
import { tiktokAdsAdapter } from "../platforms/tiktok-ads";

const googleRedirect = () => process.env.GOOGLE_ADS_REDIRECT_URI?.trim() ?? "";
const tiktokRedirect = () => process.env.TIKTOK_ADS_REDIRECT_URI?.trim() ?? "";

type ConnectState = { clientId: string; agencyId: string };

const stateSecret = (): string => process.env.ENCRYPTION_KEY?.trim() || "";

export const encodeAdConnectState = (state: ConnectState): string => {
  const secret = stateSecret();
  if (!secret) throw new Error("ENCRYPTION_KEY is not set");
  const body = Buffer.from(JSON.stringify(state)).toString("base64url");
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
};

export const parseAdConnectState = (raw: string): ConnectState | null => {
  const secret = stateSecret();
  const dot = raw.lastIndexOf(".");
  if (dot <= 0 || !secret) return null;
  const body = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  const expected = createHmac("sha256", secret).update(body).digest("base64url");
  const given = Buffer.from(sig);
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString()) as Partial<ConnectState>;
    if (!parsed.clientId || !parsed.agencyId) return null;
    return { clientId: parsed.clientId, agencyId: parsed.agencyId };
  } catch {
    return null;
  }
};

const finish = (res: Response, platform: string, status: string) => {
  const url = new URL("/dashboard/ads", publicAppOrigin());
  url.searchParams.set("ads", platform);
  url.searchParams.set("status", status);
  return res.redirect(url.toString());
};

/** Public browser callbacks. Mount before the authenticated router. */
export const adPlatformCallbackRouter = Router();

adPlatformCallbackRouter.get("/google/callback", async (req: Request, res: Response) => {
  const code = typeof req.query.code === "string" ? req.query.code : "";
  const state = typeof req.query.state === "string" ? parseAdConnectState(req.query.state) : null;
  if (!code || !state) return res.status(400).json({ error: "Missing code or state" });
  const redirectUri = googleRedirect();
  if (!redirectUri) return res.status(503).json({ error: "GOOGLE_ADS_REDIRECT_URI is not set" });
  try {
    const tokens = await googleAdsAdapter.exchangeCode(code, redirectUri);
    const customers = await listGoogleAdsCustomers(tokens.accessToken);
    if (customers.length === 0) return finish(res, "google_ads", "no_customers");
    const described = await Promise.all(
      customers.slice(0, 20).map(async (id) => {
        try {
          return await describeGoogleAdsCustomer(tokens.accessToken, id);
        } catch {
          return { id, name: id, manager: false };
        }
      }),
    );
    const chosen = described.find((customer) => !customer.manager);
    if (!chosen) return finish(res, "google_ads", "no_customers");
    const customerId = chosen.id;
    await prisma.platformConnection.upsert({
      where: {
        clientId_platform_platformUserId: {
          clientId: state.clientId,
          platform: "google_ads",
          platformUserId: customerId,
        },
      },
      create: {
        clientId: state.clientId,
        agencyId: state.agencyId,
        platform: "google_ads",
        accountName: chosen.name === customerId ? `Google Ads ${customerId}` : chosen.name,
        accountHandle: customerId,
        platformUserId: customerId,
        accessToken: encrypt(tokens.accessToken),
        refreshToken: tokens.refreshToken ? encrypt(tokens.refreshToken) : null,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
        scopes: ["https://www.googleapis.com/auth/adwords"],
        metadata: {
          customerId,
          customerIds: described.map((customer) => customer.id),
          customerNames: Object.fromEntries(described.map((customer) => [customer.id, customer.name])),
        },
      },
      update: {
        accessToken: encrypt(tokens.accessToken),
        refreshToken: tokens.refreshToken ? encrypt(tokens.refreshToken) : undefined,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
        isActive: true,
        metadata: {
          customerId,
          customerIds: described.map((customer) => customer.id),
          customerNames: Object.fromEntries(described.map((customer) => [customer.id, customer.name])),
        },
      },
    });
    return finish(res, "google_ads", "connected");
  } catch (error) {
    svcLog.error("[google-ads] callback failed", error instanceof Error ? error.message : error);
    return finish(res, "google_ads", "error");
  }
});

adPlatformCallbackRouter.get("/tiktok/callback", async (req: Request, res: Response) => {
  const code = typeof req.query.auth_code === "string" ? req.query.auth_code : typeof req.query.code === "string" ? req.query.code : "";
  const state = typeof req.query.state === "string" ? parseAdConnectState(req.query.state) : null;
  if (!code || !state) return res.status(400).json({ error: "Missing code or state" });
  try {
    const tokens = await tiktokAdsAdapter.exchangeCode(code, tiktokRedirect());
    const advertiserIds = tokens.advertiserIds?.length
      ? tokens.advertiserIds
      : tokens.platformUserId
        ? [tokens.platformUserId]
        : [];
    const advertiserId = advertiserIds[0];
    if (!advertiserId) return finish(res, "tiktok_ads", "no_advertisers");
    await prisma.platformConnection.upsert({
      where: {
        clientId_platform_platformUserId: {
          clientId: state.clientId,
          platform: "tiktok_ads",
          platformUserId: advertiserId,
        },
      },
      create: {
        clientId: state.clientId,
        agencyId: state.agencyId,
        platform: "tiktok_ads",
        accountName: `TikTok Ads ${advertiserId}`,
        accountHandle: advertiserId,
        platformUserId: advertiserId,
        accessToken: encrypt(tokens.accessToken),
        scopes: ["tiktok_ads"],
        metadata: { advertiserId, advertiserIds },
      },
      update: {
        accessToken: encrypt(tokens.accessToken),
        isActive: true,
        metadata: { advertiserId, advertiserIds },
      },
    });
    return finish(res, "tiktok_ads", "connected");
  } catch (error) {
    svcLog.error("[tiktok-ads] callback failed", error instanceof Error ? error.message : error);
    return finish(res, "tiktok_ads", "error");
  }
});

/** Authenticated connect links. */
export const adPlatformAuthRouter = Router();
adPlatformAuthRouter.use(requireAuth, requireAgencyOrPortal, requireWriteAccess);

const authUrl = async (req: Request, res: Response, platform: "google" | "tiktok") => {
  const clientId = typeof req.query.clientId === "string" ? req.query.clientId : "";
  const agencyId = req.user?.agencyId;
  const redirectUri = platform === "google" ? googleRedirect() : tiktokRedirect();
  const configured = platform === "google" ? googleAdsAdapter.isConfigured() : tiktokAdsAdapter.isConfigured();
  if (!clientId || !agencyId) return res.status(400).json({ error: "clientId is required" });
  if (!req.user || !(await verifyClientAccess(req.user, clientId))) {
    return res.status(403).json({ error: "Forbidden" });
  }
  if (!redirectUri || !configured || !stateSecret()) {
    return res.status(503).json({
      error: platform === "google" ? "Google Ads is not configured" : "TikTok Ads is not configured",
      code: "ADS_NOT_CONFIGURED",
    });
  }
  const state = encodeAdConnectState({ clientId, agencyId });
  const url =
    platform === "google"
      ? googleAdsAdapter.getAuthUrl(state, [], redirectUri)
      : tiktokAdsAdapter.getAuthUrl(state, [], redirectUri);
  return res.json({ url });
};

adPlatformAuthRouter.get("/google/auth-url", (req, res) => void authUrl(req, res, "google"));
adPlatformAuthRouter.get("/tiktok/auth-url", (req, res) => void authUrl(req, res, "tiktok"));
