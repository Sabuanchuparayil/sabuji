import { Router, type Response } from "express";
import { Prisma } from "../generated/social-client/client";
import { requireAuth, requireAgencyOrPortal, requireWriteAccess } from "../middleware/tenant";
import { prisma } from "../lib/db";
import { encrypt, decrypt } from "../lib/encryption";
import { getAdapter, getConnectionUiPlatformStatuses } from "../platforms";
import jwt from "jsonwebtoken";
import { addInsightsJob } from "../lib/queue";
import { publicAppOrigin, svcLog} from "@sabuji/shared";

import { verifyClientAccess } from "../lib/verify-client-access";
import { syncClientPlatformConnections } from "../lib/sync-client-platform-connections";
import { checkPlatformConnectionLimit } from "../lib/plan-limits-check";
import { resolveEncryptedTokenForRefresh } from "../lib/connection-token-refresh";

const router = Router();

const META_GRAPH = "https://graph.facebook.com/v21.0";

/** User token for /me/adaccounts; page tokens on facebook connections cannot list ad accounts. */
async function resolveMetaAdApiToken(conn: {
  clientId: string;
  platform: string;
  accessToken: string;
  metadata: unknown;
}): Promise<string> {
  const meta =
    conn.metadata && typeof conn.metadata === "object"
      ? (conn.metadata as Record<string, unknown>)
      : {};
  if (typeof meta.userAccessToken === "string" && meta.userAccessToken.trim()) {
    return decrypt(meta.userAccessToken);
  }
  const p = conn.platform.toLowerCase();
  if (p === "instagram" || p === "meta") {
    return decrypt(conn.accessToken);
  }
  const siblings = await prisma.platformConnection.findMany({
    where: {
      clientId: conn.clientId,
      isActive: true,
      platform: { in: ["facebook", "instagram", "meta"] },
    },
    select: { metadata: true, platform: true, accessToken: true },
  });
  for (const s of siblings) {
    const sm =
      s.metadata && typeof s.metadata === "object"
        ? (s.metadata as Record<string, unknown>)
        : {};
    if (typeof sm.userAccessToken === "string" && sm.userAccessToken.trim()) {
      return decrypt(sm.userAccessToken);
    }
    if (s.platform.toLowerCase() === "instagram") {
      return decrypt(s.accessToken);
    }
  }
  return decrypt(conn.accessToken);
}

function metaConnectionMetadata(
  existing: unknown,
  userAccessTokenEnc: string,
): Prisma.InputJsonValue {
  const prev =
    existing && typeof existing === "object" ? (existing as Record<string, unknown>) : {};
  return { ...prev, userAccessToken: userAccessTokenEnc } as Prisma.InputJsonValue;
}

function getJwtSecret(): string {
  const s = process.env.JWT_SECRET?.trim();
  if (!s) throw new Error("JWT_SECRET not set");
  return s;
}

function getBaseUrl(): string {
  return publicAppOrigin();
}
const STATE_EXPIRY = "10m";
const LINKEDIN_REST_VER = "202402";

/** Discover company pages / org identities the signed-in LinkedIn member can administer (requires w_organization_social). */
async function fetchLinkedInEligibleOrganizations(accessToken: string, personNumericId: string): Promise<Array<{ urn: string; id: string; name: string }>> {
  const roleAssignee = encodeURIComponent(`urn:li:person:${personNumericId}`);
  const url = `https://api.linkedin.com/rest/organizationAcls?q=roleAssignee&roleAssignee=${roleAssignee}&state=APPROVED`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "LinkedIn-Version": LINKEDIN_REST_VER,
      "X-Restli-Protocol-Version": "2.0.0",
    },
    signal: AbortSignal.timeout(22_000),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    svcLog.warn("[linkedin] organizationAcls failed:", res.status, t.slice(0, 200));
    return [];
  }
  const json = (await res.json().catch(() => ({}))) as { elements?: Array<Record<string, unknown>> };
  const elements = json.elements ?? [];
  const out: Array<{ urn: string; id: string; name: string }> = [];
  for (const row of elements) {
    let orgUrnRaw = "";
    const rawOrg = row.organization;
    if (typeof rawOrg === "string") orgUrnRaw = rawOrg;
    else {
      const alt = row["organizationURN"] ?? row["organizationUrn"];
      orgUrnRaw = typeof alt === "string" ? alt : "";
    }
    if (!orgUrnRaw) continue;
    const mm = /^urn:li:organization:(\d+)$/i.exec(orgUrnRaw);
    if (!mm?.[1]) continue;
    const oid = mm[1]!;
    const orgEnt = row["organization~"] as { localizedName?: string; name?: string } | undefined;
    const dn =
      typeof orgEnt?.localizedName === "string"
        ? orgEnt.localizedName
        : typeof orgEnt?.name === "string"
          ? orgEnt.name
          : "";
    const name = dn.trim() ? dn.trim() : `Organization (${oid})`;
    out.push({ urn: orgUrnRaw, id: oid, name });
  }
  return out;
}

/** Best-effort OAuth revocation via platform adapter before disconnecting. */
async function tryRevokeConnectionTokens(conn: { platform: string; accessToken: string | null }): Promise<void> {
  if (!conn.accessToken) return;
  const adapter = getAdapter(conn.platform);
  if (!adapter?.revokeAccess) return;
  try {
    await adapter.revokeAccess(decrypt(conn.accessToken));
  } catch (e) {
    svcLog.warn("revokeAccess failed (non-fatal):", conn.platform, e);
  }
}

function callbackRedirect(clientId: string | undefined, params: string): string {
  if (clientId) return `${getBaseUrl()}/dashboard/${clientId}/channels?${params}`;
  return `${getBaseUrl()}/dashboard/settings?${params}`;
}

async function guardNewPlatformConnection(
  agencyId: string,
  clientId: string,
  platform: string,
  platformUserId: string,
  pendingNew: number,
  activeAgencyCount: number
): Promise<string | null> {
  const existing = await prisma.platformConnection.findUnique({
    where: { clientId_platform_platformUserId: { clientId, platform, platformUserId } },
    select: { id: true },
  });
  if (existing) return null;
  const check = await checkPlatformConnectionLimit(agencyId, activeAgencyCount + pendingNew);
  return check.allowed ? null : check.reason ?? "Platform connection limit reached";
}

async function redirectIfConnectionLimit(
  res: Response,
  agencyId: string,
  clientId: string,
  platform: string,
  platformUserId: string,
  activeAgencyCount?: number,
  pendingNew = 1
): Promise<boolean> {
  const activeCount =
    activeAgencyCount ??
    (await prisma.platformConnection.count({ where: { agencyId, isActive: true } }));
  const limitErr = await guardNewPlatformConnection(agencyId, clientId, platform, platformUserId, pendingNew, activeCount);
  if (limitErr) {
    res.redirect(callbackRedirect(clientId, "error=connection_limit"));
    return true;
  }
  return false;
}

/** GET /connections/callback — OAuth callback (public; redirect from provider) */
router.get("/callback", async (req, res) => {
  const code = req.query.code as string;
  const state = req.query.state as string;
  if (!code || !state) {
    return res.redirect(callbackRedirect(undefined, "error=missing_params"));
  }
  const jwtState = state.includes("::") ? state.split("::")[0] : state;
  let payload: { clientId: string; userId: string; agencyId: string; platform: string };
  try {
    payload = jwt.verify(jwtState, getJwtSecret(), { algorithms: ["HS256"] }) as typeof payload;
  } catch {
    return res.redirect(callbackRedirect(undefined, "error=invalid_state"));
  }
  // platform may be passed as a query param (some providers) or embedded in the state JWT (e.g. Facebook)
  const platformParam = (req.query.platform as string)?.toLowerCase();
  const platform = platformParam || payload.platform?.toLowerCase();
  if (!platform) return res.redirect(callbackRedirect(payload.clientId, "error=missing_params"));
  if (payload.platform?.toLowerCase() !== platform) return res.redirect(callbackRedirect(payload.clientId, "error=platform_mismatch"));
  const adapter = getAdapter(platform);
  if (!adapter) return res.redirect(callbackRedirect(payload.clientId, "error=unsupported_platform"));
  const redirectUri = `${getBaseUrl()}/api/social/connections/callback`;
  let tokens: Awaited<ReturnType<typeof adapter.exchangeCode>>;
  try {
    tokens = await adapter.exchangeCode(code, redirectUri, state);
  } catch (e) {
    svcLog.error("OAuth exchange error:", e);
    return res.redirect(callbackRedirect(payload.clientId, "error=exchange_failed"));
  }
  const accessEnc = encrypt(tokens.accessToken);
  const refreshEnc = tokens.refreshToken ? encrypt(tokens.refreshToken) : null;

  if (platform === "facebook" || platform === "instagram" || platform === "meta") {
    const userAccessTokenEnc = encrypt(tokens.accessToken);
    const meRes = await fetch(`${META_GRAPH}/me?access_token=${encodeURIComponent(tokens.accessToken)}`);
    if (!meRes.ok) {
      return res.redirect(callbackRedirect(payload.clientId, "error=me_failed"));
    }
    const me = (await meRes.json()) as { id: string; name: string };
    const accountsRes = await fetch(`${META_GRAPH}/me/accounts?fields=id,name,access_token,instagram_business_account&access_token=${encodeURIComponent(tokens.accessToken)}`);
    if (!accountsRes.ok) {
      return res.redirect(callbackRedirect(payload.clientId, "error=accounts_failed"));
    }
    const accountsData = (await accountsRes.json()) as { data?: Array<{ id: string; name: string; access_token: string; instagram_business_account?: { id: string } }> };
    const accounts = accountsData.data ?? [];
    const activeAgencyCount = await prisma.platformConnection.count({
      where: { agencyId: payload.agencyId, isActive: true },
    });
    let pendingNew = 0;
    for (const page of accounts) {
      if (!(await prisma.platformConnection.findUnique({
        where: { clientId_platform_platformUserId: { clientId: payload.clientId, platform: "facebook", platformUserId: page.id } },
        select: { id: true },
      }))) {
        pendingNew++;
        const limitErr = await guardNewPlatformConnection(
          payload.agencyId,
          payload.clientId,
          "facebook",
          page.id,
          pendingNew,
          activeAgencyCount
        );
        if (limitErr) return res.redirect(callbackRedirect(payload.clientId, "error=connection_limit"));
      }
      const existingFb = await prisma.platformConnection.findUnique({
        where: {
          clientId_platform_platformUserId: {
            clientId: payload.clientId,
            platform: "facebook",
            platformUserId: page.id,
          },
        },
        select: { metadata: true },
      });
      const fbMetadata = metaConnectionMetadata(existingFb?.metadata, userAccessTokenEnc);
      const conn = await prisma.platformConnection.upsert({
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
          metadata: fbMetadata,
        },
        update: {
          accountName: page.name,
          accessToken: encrypt(page.access_token),
          tokenExpiresAt: tokens.tokenExpiresAt ?? null,
          isActive: true,
          metadata: fbMetadata,
        },
      });
      addInsightsJob(conn.id, payload.clientId).catch((e) => svcLog.error("Insights job enqueue failed:", e?.message));
    }
    for (const page of accounts) {
      if (page.instagram_business_account?.id) {
        const igId = page.instagram_business_account.id;
        if (!(await prisma.platformConnection.findUnique({
          where: { clientId_platform_platformUserId: { clientId: payload.clientId, platform: "instagram", platformUserId: igId } },
          select: { id: true },
        }))) {
          pendingNew++;
          const limitErr = await guardNewPlatformConnection(
            payload.agencyId,
            payload.clientId,
            "instagram",
            igId,
            pendingNew,
            activeAgencyCount
          );
          if (limitErr) return res.redirect(callbackRedirect(payload.clientId, "error=connection_limit"));
        }
        const igRes = await fetch(`${META_GRAPH}/${igId}?fields=username,name&access_token=${encodeURIComponent(tokens.accessToken)}`);
        const ig = igRes.ok ? ((await igRes.json()) as { username: string; name: string }) : { username: igId, name: "Instagram" };
        const igConn = await prisma.platformConnection.upsert({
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
            metadata: {
              instagramBusinessAccountId: igId,
              pageId: page.id,
              userAccessToken: userAccessTokenEnc,
            },
          },
          update: {
            accountName: ig.name,
            accountHandle: ig.username,
            accessToken: accessEnc,
            refreshToken: refreshEnc,
            tokenExpiresAt: tokens.tokenExpiresAt ?? null,
            isActive: true,
            metadata: {
              instagramBusinessAccountId: igId,
              pageId: page.id,
              userAccessToken: userAccessTokenEnc,
            },
          },
        });
        addInsightsJob(igConn.id, payload.clientId).catch((e) => svcLog.error("Insights job enqueue failed:", e?.message));
      }
    }
    if (accounts.length === 0) {
      if (await redirectIfConnectionLimit(res, payload.agencyId, payload.clientId, "facebook", me.id, activeAgencyCount, pendingNew + 1)) {
        return;
      }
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
    // Discover Meta Ad Account and attach to Facebook connections for ads support
    try {
      const adAccountsRes = await fetch(`${META_GRAPH}/me/adaccounts?fields=id,name,account_status&access_token=${encodeURIComponent(tokens.accessToken)}`);
      if (adAccountsRes.ok) {
        const adAccountsData = (await adAccountsRes.json()) as { data?: Array<{ id: string; name: string; account_status: number }> };
        const activeAdAccounts = (adAccountsData.data ?? []).filter((a) => a.account_status === 1);
        if (activeAdAccounts.length > 0) {
          const adAccountId = activeAdAccounts[0].id.replace(/^act_/, "");
          const fbConnections = await prisma.platformConnection.findMany({
            where: { clientId: payload.clientId, platform: "facebook", isActive: true },
            select: { id: true, metadata: true },
          });
          for (const conn of fbConnections) {
            const meta = (conn.metadata && typeof conn.metadata === "object" ? conn.metadata : {}) as Record<string, unknown>;
            if (!meta.adAccountId) {
              await prisma.platformConnection.update({
                where: { id: conn.id },
                data: { metadata: { ...meta, adAccountId } },
              });
            }
          }
        }
      }
    } catch (e) {
      svcLog.warn("Ad account discovery failed (non-fatal):", e);
    }
  } else if (platform === "twitter") {
    const meRes = await fetch("https://api.twitter.com/2/users/me?user.fields=username,name", {
      headers: { Authorization: `Bearer ${tokens.accessToken}` },
    });
    if (!meRes.ok) return res.redirect(callbackRedirect(payload.clientId, "error=me_failed"));
    const me = (await meRes.json()) as { data?: { id: string; username?: string; name?: string } };
    const userId = me.data?.id ?? "unknown";
    if (await redirectIfConnectionLimit(res, payload.agencyId, payload.clientId, "twitter", userId)) return;
    const conn = await prisma.platformConnection.upsert({
      where: {
        clientId_platform_platformUserId: {
          clientId: payload.clientId,
          platform: "twitter",
          platformUserId: userId,
        },
      },
      create: {
        clientId: payload.clientId,
        agencyId: payload.agencyId,
        platform: "twitter",
        accountName: me.data?.name ?? "Twitter",
        accountHandle: me.data?.username ?? userId,
        platformUserId: userId,
        accessToken: accessEnc,
        refreshToken: refreshEnc,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
        scopes: [],
        metadata: {},
      },
      update: {
        accountName: me.data?.name ?? "Twitter",
        accountHandle: me.data?.username ?? userId,
        accessToken: accessEnc,
        refreshToken: refreshEnc,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
        isActive: true,
      },
    });
    addInsightsJob(conn.id, payload.clientId).catch((e) => svcLog.error("Insights job enqueue failed:", e?.message));
  } else if (platform === "linkedin") {
    const meRes = await fetch("https://api.linkedin.com/v2/me", {
      headers: { Authorization: `Bearer ${tokens.accessToken}` },
    });
    if (!meRes.ok) return res.redirect(callbackRedirect(payload.clientId, "error=me_failed"));
    const me = (await meRes.json()) as { id?: string; localizedFirstName?: string; localizedLastName?: string };
    const userId = me.id ?? "unknown";
    const name = [me.localizedFirstName, me.localizedLastName].filter(Boolean).join(" ") || "LinkedIn";
    const orgs =
      userId !== "unknown"
        ? await fetchLinkedInEligibleOrganizations(tokens.accessToken, userId).catch((e) => {
            svcLog.warn("[linkedin] org discovery threw:", e);
            return [];
          })
        : [];
    const prev = await prisma.platformConnection.findUnique({
      where: {
        clientId_platform_platformUserId: {
          clientId: payload.clientId,
          platform: "linkedin",
          platformUserId: userId,
        },
      },
      select: { metadata: true },
    });
    const prevMeta = prev?.metadata && typeof prev.metadata === "object" ? (prev.metadata as Record<string, unknown>) : {};
    const mergedMeta: Record<string, unknown> = {
      ...prevMeta,
      linkedinEligibleOrganizations: orgs,
    };
    if (await redirectIfConnectionLimit(res, payload.agencyId, payload.clientId, "linkedin", userId)) return;
    const conn = await prisma.platformConnection.upsert({
      where: {
        clientId_platform_platformUserId: {
          clientId: payload.clientId,
          platform: "linkedin",
          platformUserId: userId,
        },
      },
      create: {
        clientId: payload.clientId,
        agencyId: payload.agencyId,
        platform: "linkedin",
        accountName: name,
        accountHandle: userId,
        platformUserId: userId,
        accessToken: accessEnc,
        refreshToken: refreshEnc,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
        scopes: [],
        metadata: mergedMeta as Prisma.InputJsonValue,
      },
      update: {
        accountName: name,
        accessToken: accessEnc,
        refreshToken: refreshEnc,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
        isActive: true,
        metadata: mergedMeta as Prisma.InputJsonValue,
      },
    });
    addInsightsJob(conn.id, payload.clientId).catch((e) => svcLog.error("Insights job enqueue failed:", e?.message));
  } else if (platform === "tiktok") {
    const userRes = await fetch("https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,avatar_url", {
      headers: {
        Authorization: `Bearer ${tokens.accessToken}`,
        "Content-Type": "application/json",
      },
    });
    if (!userRes.ok) return res.redirect(callbackRedirect(payload.clientId, "error=me_failed"));
    const userData = (await userRes.json()) as { data?: { user?: { open_id?: string; display_name?: string } } };
    const userId = userData.data?.user?.open_id ?? "unknown";
    const displayName = userData.data?.user?.display_name ?? "TikTok";
    if (await redirectIfConnectionLimit(res, payload.agencyId, payload.clientId, "tiktok", userId)) return;
    const conn = await prisma.platformConnection.upsert({
      where: {
        clientId_platform_platformUserId: {
          clientId: payload.clientId,
          platform: "tiktok",
          platformUserId: userId,
        },
      },
      create: {
        clientId: payload.clientId,
        agencyId: payload.agencyId,
        platform: "tiktok",
        accountName: displayName,
        accountHandle: userId,
        platformUserId: userId,
        accessToken: accessEnc,
        refreshToken: refreshEnc,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
        scopes: [],
        metadata: {},
      },
      update: {
        accountName: displayName,
        accessToken: accessEnc,
        refreshToken: refreshEnc,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
        isActive: true,
      },
    });
    addInsightsJob(conn.id, payload.clientId).catch((e) => svcLog.error("Insights job enqueue failed:", e?.message));
  } else if (platform === "whatsapp") {
    const graph = "https://graph.facebook.com/v21.0";
    let wabaId = "unknown";
    let phoneNumberId = "unknown";
    let displayPhone = "";
    try {
      const wabaListRes = await fetch(`${graph}/me/businesses?access_token=${encodeURIComponent(tokens.accessToken)}`);
      if (wabaListRes.ok) {
        const businesses = (await wabaListRes.json()) as { data?: Array<{ id: string; name: string }> };
        const businessId = businesses.data?.[0]?.id;
        if (businessId) {
          const ownedRes = await fetch(`${graph}/${businessId}/owned_whatsapp_business_accounts?access_token=${encodeURIComponent(tokens.accessToken)}`);
          if (ownedRes.ok) {
            const owned = (await ownedRes.json()) as { data?: Array<{ id: string }> };
            wabaId = owned.data?.[0]?.id ?? "unknown";
          }
        }
      }
      if (wabaId !== "unknown") {
        const phoneRes = await fetch(`${graph}/${wabaId}/phone_numbers?access_token=${encodeURIComponent(tokens.accessToken)}`);
        if (phoneRes.ok) {
          const phones = (await phoneRes.json()) as { data?: Array<{ id: string; display_phone_number?: string }> };
          phoneNumberId = phones.data?.[0]?.id ?? phoneNumberId;
          displayPhone = phones.data?.[0]?.display_phone_number ?? displayPhone;
        }
      }
    } catch { /* best-effort WABA discovery */ }
    if (await redirectIfConnectionLimit(res, payload.agencyId, payload.clientId, "whatsapp", phoneNumberId)) return;
    const conn = await prisma.platformConnection.upsert({
      where: {
        clientId_platform_platformUserId: {
          clientId: payload.clientId,
          platform: "whatsapp",
          platformUserId: phoneNumberId,
        },
      },
      create: {
        clientId: payload.clientId,
        agencyId: payload.agencyId,
        platform: "whatsapp",
        accountName: displayPhone || "WhatsApp Business",
        accountHandle: displayPhone || phoneNumberId,
        platformUserId: phoneNumberId,
        accessToken: accessEnc,
        refreshToken: refreshEnc,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
        scopes: [],
        metadata: { wabaId, displayPhoneNumber: displayPhone },
      },
      update: {
        accessToken: accessEnc,
        refreshToken: refreshEnc,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
        isActive: true,
        metadata: { wabaId, displayPhoneNumber: displayPhone },
      },
    });
    addInsightsJob(conn.id, payload.clientId).catch((e) => svcLog.error("Insights job enqueue failed:", e?.message));
  } else if (platform === "google_business" || platform === "gbp") {
    let accountId = "unknown";
    let locationId = "unknown";
    let locationName = "Google Business Profile";
    try {
      const acctRes = await fetch("https://mybusinessaccountmanagement.googleapis.com/v1/accounts", {
        headers: { Authorization: `Bearer ${tokens.accessToken}` },
      });
      if (acctRes.ok) {
        const acctData = (await acctRes.json()) as { accounts?: Array<{ name: string; accountName?: string }> };
        const acct = acctData.accounts?.[0];
        if (acct) {
          accountId = acct.name.replace("accounts/", "");
          locationName = acct.accountName ?? locationName;
          const locRes = await fetch(`https://mybusinessbusinessinformation.googleapis.com/v1/accounts/${accountId}/locations`, {
            headers: { Authorization: `Bearer ${tokens.accessToken}` },
          });
          if (locRes.ok) {
            const locData = (await locRes.json()) as { locations?: Array<{ name: string; title?: string }> };
            const loc = locData.locations?.[0];
            if (loc) {
              locationId = loc.name.split("/").pop() ?? locationId;
              locationName = loc.title ?? locationName;
            }
          }
        }
      }
    } catch { /* best-effort account/location discovery */ }
    if (locationId === "unknown" && accountId !== "unknown") {
      locationId = accountId;
    }
    if (await redirectIfConnectionLimit(res, payload.agencyId, payload.clientId, "google_business", locationId)) return;
    const conn = await prisma.platformConnection.upsert({
      where: {
        clientId_platform_platformUserId: {
          clientId: payload.clientId,
          platform: "google_business",
          platformUserId: locationId,
        },
      },
      create: {
        clientId: payload.clientId,
        agencyId: payload.agencyId,
        platform: "google_business",
        accountName: locationName,
        accountHandle: locationId,
        platformUserId: locationId,
        accessToken: accessEnc,
        refreshToken: refreshEnc,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
        scopes: [],
        metadata: { accountId, locationId },
      },
      update: {
        accountName: locationName,
        accessToken: accessEnc,
        refreshToken: refreshEnc,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
        isActive: true,
        metadata: { accountId, locationId },
      },
    });
    addInsightsJob(conn.id, payload.clientId).catch((e) => svcLog.error("Insights job enqueue failed:", e?.message));
  } else if (platform === "youtube") {
    const channelRes = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", {
      headers: { Authorization: `Bearer ${tokens.accessToken}` },
    });
    if (!channelRes.ok) return res.redirect(callbackRedirect(payload.clientId, "error=me_failed"));
    const channelData = (await channelRes.json()) as { items?: Array<{ id: string; snippet?: { title?: string; customUrl?: string } }> };
    const channel = channelData.items?.[0];
    const userId = channel?.id ?? "unknown";
    const title = channel?.snippet?.title ?? "YouTube";
    const handle = channel?.snippet?.customUrl ?? userId;
    if (await redirectIfConnectionLimit(res, payload.agencyId, payload.clientId, "youtube", userId)) return;
    const conn = await prisma.platformConnection.upsert({
      where: {
        clientId_platform_platformUserId: {
          clientId: payload.clientId,
          platform: "youtube",
          platformUserId: userId,
        },
      },
      create: {
        clientId: payload.clientId,
        agencyId: payload.agencyId,
        platform: "youtube",
        accountName: title,
        accountHandle: handle,
        platformUserId: userId,
        accessToken: accessEnc,
        refreshToken: refreshEnc,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
        scopes: [],
        metadata: {},
      },
      update: {
        accountName: title,
        accountHandle: handle,
        accessToken: accessEnc,
        refreshToken: refreshEnc,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
        isActive: true,
      },
    });
    addInsightsJob(conn.id, payload.clientId).catch((e) => svcLog.error("Insights job enqueue failed:", e?.message));
  } else if (platform === "threads") {
    const THREADS_GRAPH = "https://graph.threads.net";
    const meRes = await fetch(
      `${THREADS_GRAPH}/v1.0/me?fields=id,username,name&access_token=${encodeURIComponent(tokens.accessToken)}`,
      { signal: AbortSignal.timeout(20_000) },
    );
    if (!meRes.ok) {
      const t = await meRes.text();
      svcLog.error("Threads /me failed:", meRes.status, t.slice(0, 240));
      return res.redirect(callbackRedirect(payload.clientId, "error=threads_me_failed"));
    }
    const me = (await meRes.json()) as { id?: string; username?: string; name?: string };
    const userId = typeof me.id === "string" && me.id.trim() !== "" ? me.id.trim() : "";
    if (!userId) {
      return res.redirect(callbackRedirect(payload.clientId, "error=threads_no_user_id"));
    }
    const accountName = me.name?.trim() || me.username?.trim() || "Threads";
    const accountHandle = me.username?.trim() || userId;
    await prisma.platformConnection.deleteMany({
      where: {
        clientId: payload.clientId,
        platform: "threads",
        platformUserId: "pending",
      },
    });
    if (await redirectIfConnectionLimit(res, payload.agencyId, payload.clientId, "threads", userId)) return;
    const conn = await prisma.platformConnection.upsert({
      where: {
        clientId_platform_platformUserId: {
          clientId: payload.clientId,
          platform: "threads",
          platformUserId: userId,
        },
      },
      create: {
        clientId: payload.clientId,
        agencyId: payload.agencyId,
        platform: "threads",
        accountName,
        accountHandle,
        platformUserId: userId,
        accessToken: accessEnc,
        refreshToken: refreshEnc,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
        scopes: [],
        metadata: {},
      },
      update: {
        accountName,
        accountHandle,
        accessToken: accessEnc,
        refreshToken: refreshEnc,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
        isActive: true,
      },
    });
    addInsightsJob(conn.id, payload.clientId).catch((e) => svcLog.error("Insights job enqueue failed:", e?.message));
  } else {
    if (await redirectIfConnectionLimit(res, payload.agencyId, payload.clientId, platform, "pending")) return;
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

  await syncClientPlatformConnections(payload.clientId).catch((e) =>
    svcLog.warn("[connections] post-OAuth clients sync failed:", e),
  );

  const redirectTarget = payload.clientId
    ? `${getBaseUrl()}/dashboard/${payload.clientId}/channels?connected=${platform}`
    : `${getBaseUrl()}/dashboard/settings?connected=${platform}`;
  return res.redirect(redirectTarget);
});

router.use(requireAuth);
router.use(requireAgencyOrPortal);

/** GET /connections/workspace — all connections for JWT agency (or all for platform admin) */
router.get("/workspace", async (req: any, res) => {
  const agencyId = req.user?.agencyId;
  const isPlatformAdmin = req.user?.isPlatformAdmin;

  const where = isPlatformAdmin ? {} : agencyId ? { agencyId } : undefined;
  if (!where) return res.status(403).json({ error: "Agency context required" });

  const connections = await prisma.platformConnection.findMany({
    where: { ...where, isActive: true },
    select: {
      id: true,
      clientId: true,
      platform: true,
      accountName: true,
      accountHandle: true,
      platformUserId: true,
      isActive: true,
      scopes: true,
      tokenExpiresAt: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: [{ platform: "asc" }, { accountName: "asc" }],
  });

  return res.json(connections);
});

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
      metadata: true,
    },
    take: 100,
  });
  const withStatus = list.map((c) => {
    const meta = c.metadata && typeof c.metadata === "object" ? (c.metadata as Record<string, unknown>) : {};
    const base = {
      id: c.id,
      platform: c.platform,
      accountName: c.accountName,
      accountHandle: c.accountHandle,
      platformUserId: c.platformUserId,
      tokenExpiresAt: c.tokenExpiresAt,
      isActive: c.isActive,
      createdAt: c.createdAt,
      tokenStatus: !c.tokenExpiresAt
        ? (c.isActive ? "active" : "unknown")
        : c.tokenExpiresAt < new Date()
          ? "expired"
          : c.tokenExpiresAt < new Date(Date.now() + 24 * 60 * 60 * 1000)
            ? "expiring_soon"
            : "active",
    };
    if (c.platform.toLowerCase() !== "linkedin") return base;
    return {
      ...base,
      linkedinEligibleOrganizations: Array.isArray(meta.linkedinEligibleOrganizations)
        ? (meta.linkedinEligibleOrganizations as Array<{ urn: string; id: string; name: string }>)
        : [],
      linkedinPostingAuthor: typeof meta.linkedinPostingAuthor === "string" ? meta.linkedinPostingAuthor : null,
    };
  });
  syncClientPlatformConnections(clientId).catch((e) =>
    svcLog.warn("[connections] list sync to clients-service failed:", e),
  );
  res.json(withStatus);
});

/** GET /connections/platform-config — which platforms have OAuth adapters + env configured on this deploy */
router.get("/platform-config", (_req, res) => {
  res.json(getConnectionUiPlatformStatuses());
});

/** GET /connections/auth-url — generate OAuth URL (editors only, initiates connection) */
router.get("/auth-url", requireWriteAccess, async (req, res) => {
  const platform = (req.query.platform as string)?.toLowerCase();
  const clientId = req.query.clientId as string;
  if (!platform || !clientId) return res.status(400).json({ error: "platform and clientId required" });

  // Check adapter availability and configuration BEFORE expensive verifyClientAccess call
  // This ensures fast failure (no 8s+ delay) when OAuth credentials are not configured
  const adapter = getAdapter(platform);
  if (!adapter) return res.status(400).json({ error: "Unsupported platform", platform });
  if (!adapter.isConfigured()) {
    svcLog.warn(`[auth-url] ${platform} adapter not configured — returning 503 immediately`);
    return res.status(503).json({ error: `${platform} integration is not configured. Contact your administrator to set up the OAuth credentials.` });
  }

  const allowedAuth = await verifyClientAccess(req.user!, clientId);
  if (!allowedAuth) return res.status(403).json({ error: "Forbidden" });

  const agencyId = req.user!.agencyId ?? "platform";
  const state = jwt.sign(
    { clientId, userId: req.user!.sub, agencyId, platform },
    getJwtSecret(),
    { algorithm: "HS256", expiresIn: STATE_EXPIRY }
  );
  const redirectUri = `${getBaseUrl()}/api/social/connections/callback`;
  const scopes =
    platform === "facebook"
      ? [
          "pages_show_list",
          "pages_read_engagement",
          "pages_manage_posts",
          "business_management",
          "ads_read",
        ]
      : platform === "instagram"
        ? [
            "pages_show_list",
            "pages_read_engagement",
            "pages_manage_posts",
            "business_management",
            // Meta deprecated instagram_* scopes; use instagram_business_* for Facebook Login.
            "instagram_business_basic",
            "instagram_business_content_publish",
            "instagram_business_manage_insights",
          ]
      : platform === "twitter"
        ? ["tweet.read", "tweet.write", "users.read", "offline.access", "media.write"]
        : platform === "linkedin"
          ? ["openid", "profile", "email", "w_member_social", "w_organization_social"]
          : platform === "tiktok"
            ? ["user.info.basic", "video.list", "video.publish"]
            : platform === "youtube"
              ? ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube"]
              : platform === "whatsapp"
                ? ["whatsapp_business_management", "whatsapp_business_messaging"]
                : platform === "google_business" || platform === "gbp"
                  ? ["https://www.googleapis.com/auth/business.manage"]
                  : platform === "threads"
                    ? []
                    : [];
  try {
    const url = adapter.getAuthUrl(state, scopes, redirectUri);
    res.json({ url, state });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("must be set")) {
      svcLog.error(`[auth-url] ${platform} adapter not configured: ${msg}`);
      return res.status(503).json({ error: `${platform} integration is not configured. Contact your administrator to set up the OAuth credentials.` });
    }
    throw err;
  }
});

/** POST /connections/bluesky — connect with Bluesky handle + app password (editors only) */
router.post("/bluesky", requireWriteAccess, async (req, res) => {
  const clientId = typeof req.body?.clientId === "string" ? req.body.clientId : "";
  const identifier = typeof req.body?.identifier === "string" ? req.body.identifier.trim() : "";
  const appPassword = typeof req.body?.appPassword === "string" ? req.body.appPassword.trim() : "";
  if (!clientId || !identifier || !appPassword) {
    return res.status(400).json({ error: "clientId, identifier, and appPassword are required" });
  }
  const allowed = await verifyClientAccess(req.user!, clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  const adapter = getAdapter("bluesky");
  if (!adapter) return res.status(400).json({ error: "Bluesky adapter unavailable" });

  const agencyId = req.user!.agencyId ?? "platform";
  let tokens: Awaited<ReturnType<typeof adapter.exchangeCode>>;
  try {
    tokens = await adapter.exchangeCode("", "", `${identifier}::${appPassword}`);
  } catch (e) {
    svcLog.error("[connections] Bluesky session error:", e);
    return res.status(502).json({ error: "Bluesky login failed" });
  }

  const accessEnc = encrypt(tokens.accessToken);
  const refreshEnc = tokens.refreshToken ? encrypt(tokens.refreshToken) : null;
  const did = tokens.platformUserId ?? "unknown";
  const handle = tokens.accountHandle ?? identifier;

  const activeCount = await prisma.platformConnection.count({ where: { agencyId, isActive: true } });
  const limitErr = await guardNewPlatformConnection(agencyId, clientId, "bluesky", did, 1, activeCount);
  if (limitErr) return res.status(403).json({ error: limitErr });

  const conn = await prisma.platformConnection.upsert({
    where: {
      clientId_platform_platformUserId: {
        clientId,
        platform: "bluesky",
        platformUserId: did,
      },
    },
    create: {
      clientId,
      agencyId,
      platform: "bluesky",
      accountName: handle,
      accountHandle: handle,
      platformUserId: did,
      accessToken: accessEnc,
      refreshToken: refreshEnc,
      tokenExpiresAt: null,
      scopes: [],
      metadata: {},
    },
    update: {
      accountName: handle,
      accountHandle: handle,
      accessToken: accessEnc,
      refreshToken: refreshEnc,
      isActive: true,
    },
  });
  addInsightsJob(conn.id, clientId).catch((e) => svcLog.error("Insights job enqueue failed:", e?.message));
  return res.json({ ok: true, connectionId: conn.id });
});

/** PATCH /connections/:id/linkedin-posting-author — post as personal profile vs organization page */
router.patch("/:id/linkedin-posting-author", requireWriteAccess, async (req, res) => {
  const id = req.params.id;
  const postingAuthorUrn = (req.body as { postingAuthorUrn?: string | null }).postingAuthorUrn;

  const conn = await prisma.platformConnection.findUnique({ where: { id } });
  if (!conn) return res.status(404).json({ error: "Connection not found" });
  if (!(await verifyClientAccess(req.user!, conn.clientId))) return res.status(403).json({ error: "Forbidden" });
  if (conn.platform !== "linkedin") return res.status(400).json({ error: "Not a LinkedIn connection" });

  if (postingAuthorUrn === undefined) {
    return res.status(400).json({
      error: "postingAuthorUrn is required — use null / empty string for personal posting",
    });
  }

  const prevMeta =
    conn.metadata && typeof conn.metadata === "object" ? (conn.metadata as Record<string, unknown>) : {};
  const nextMeta: Record<string, unknown> = { ...prevMeta };
  const eligible = Array.isArray(prevMeta.linkedinEligibleOrganizations)
    ? (prevMeta.linkedinEligibleOrganizations as Array<{ urn?: string }>)
    : [];

  if (postingAuthorUrn === null || (typeof postingAuthorUrn === "string" && !postingAuthorUrn.trim())) {
    delete nextMeta.linkedinPostingAuthor;
    await prisma.platformConnection.update({
      where: { id },
      data: { metadata: nextMeta as object },
    });
    return res.json({ ok: true, linkedinPostingAuthor: null });
  }

  const u = String(postingAuthorUrn).trim();
  if (!/^urn:li:organization:\d+$/i.test(u)) {
    return res.status(400).json({
      error: "Unsupported posting author — pass an eligible organization URN or clear to post as yourself.",
    });
  }
  const ok = eligible.some((e) => typeof e?.urn === "string" && e.urn.toLowerCase() === u.toLowerCase());
  if (!ok) {
    return res.status(400).json({
      error: "Organization is not eligible for posting with this connection. Try reconnecting LinkedIn.",
    });
  }

  nextMeta.linkedinPostingAuthor = u;
  await prisma.platformConnection.update({
    where: { id },
    data: { metadata: nextMeta as object },
  });
  return res.json({ ok: true, linkedinPostingAuthor: u });
});

/** DELETE /connections/:id — disconnect (editors only) */
router.delete("/:id", requireWriteAccess, async (req, res) => {
  const id = req.params.id;
  const conn = await prisma.platformConnection.findUnique({ where: { id } });
  if (!conn) return res.status(404).json({ error: "Connection not found" });
  const allowedDel = await verifyClientAccess(req.user!, conn.clientId);
  if (!allowedDel) return res.status(403).json({ error: "Forbidden" });
  await tryRevokeConnectionTokens(conn);
  await prisma.platformConnection.delete({ where: { id } });
  syncClientPlatformConnections(conn.clientId).catch((e) =>
    svcLog.warn("[connections] post-delete clients sync failed:", e),
  );
  res.json({ ok: true });
});

/** POST /connections/:id/refresh — force token refresh (editors only) */
router.post("/:id/refresh", requireWriteAccess, async (req, res) => {
  const id = req.params.id;
  const conn = await prisma.platformConnection.findUnique({ where: { id } });
  if (!conn) return res.status(404).json({ error: "Connection not found" });
  const allowedRefresh = await verifyClientAccess(req.user!, conn.clientId);
  if (!allowedRefresh) return res.status(403).json({ error: "Forbidden" });
  const tokenEnc = resolveEncryptedTokenForRefresh(conn);
  if (!tokenEnc) return res.status(400).json({ error: "No refresh token" });
  const adapter = getAdapter(conn.platform);
  if (!adapter) return res.status(400).json({ error: "Unsupported platform" });
  try {
    const decrypted = decrypt(tokenEnc);
    const tokens = await adapter.refreshAccessToken(decrypted);
    await prisma.platformConnection.update({
      where: { id },
      data: {
        accessToken: encrypt(tokens.accessToken),
        refreshToken: tokens.refreshToken ? encrypt(tokens.refreshToken) : conn.refreshToken,
        tokenExpiresAt: tokens.tokenExpiresAt ?? null,
      },
    });
    res.json({ ok: true });
  } catch (e) {
    svcLog.error("Token refresh error:", e);
    res.status(502).json({ error: "Refresh failed" });
  }
});

/** GET /connections/:id/ad-accounts — list available Meta ad accounts for this connection */
router.get("/:id/ad-accounts", async (req, res) => {
  const id = req.params.id;
  const conn = await prisma.platformConnection.findUnique({ where: { id } });
  if (!conn) return res.status(404).json({ error: "Connection not found" });
  const allowed = await verifyClientAccess(req.user!, conn.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  const platformKey = conn.platform.toLowerCase();
  if (platformKey === "google_ads" || platformKey === "tiktok_ads") {
    const meta = (conn.metadata && typeof conn.metadata === "object" ? conn.metadata : {}) as Record<string, unknown>;
    const stored = platformKey === "google_ads" ? meta.customerIds : meta.advertiserIds;
    const ids = Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : [];
    const selected = platformKey === "google_ads" ? meta.customerId : meta.advertiserId;
    const names = (platformKey === "google_ads" ? meta.customerNames : meta.advertiserNames) as Record<string, unknown> | undefined;
    return res.json({
      accounts: ids.map((accountId) => ({
        id: accountId,
        rawId: accountId,
        name: typeof names?.[accountId] === "string" ? names[accountId] : accountId,
        status: "active",
        statusCode: 1,
        currency: "",
        fundingSource: null,
        disableReason: null,
      })),
      currentAdAccountId: typeof selected === "string" ? selected : null,
      total: ids.length,
      platform: platformKey,
    });
  }

  const metaPlatforms = ["meta", "facebook", "instagram"];
  if (!metaPlatforms.includes(conn.platform.toLowerCase())) {
    return res.status(400).json({ error: "Ad accounts are only available for Meta platforms" });
  }

  try {
    const accessToken = await resolveMetaAdApiToken(conn);
    const adAccountsRes = await fetch(
      `${META_GRAPH}/me/adaccounts?fields=id,name,account_status,currency,funding_source_details,disable_reason&access_token=${encodeURIComponent(accessToken)}`,
      { signal: AbortSignal.timeout(30_000) }
    );

    if (!adAccountsRes.ok) {
      const errText = await adAccountsRes.text();
      svcLog.warn(`[ad-accounts] Failed to fetch for ${id}:`, errText.slice(0, 200));
      const needsReconnect = conn.platform.toLowerCase() === "facebook";
      return res.status(502).json({
        error: "Failed to fetch ad accounts",
        detail: needsReconnect
          ? "Disconnect and reconnect Facebook to grant ads_read permission, then configure your ad account again."
          : "This connection may lack ads_read permission. Try reconnecting.",
      });
    }

    const data = (await adAccountsRes.json()) as {
      data?: Array<{
        id: string;
        name: string;
        account_status: number;
        currency?: string;
        funding_source_details?: { type?: string; display_string?: string };
        disable_reason?: number;
      }>;
    };

    const accounts = (data.data ?? []).map((acc) => ({
      id: acc.id.replace(/^act_/, ""),
      rawId: acc.id,
      name: acc.name,
      status: acc.account_status === 1 ? "active" : acc.account_status === 2 ? "disabled" : acc.account_status === 3 ? "unsettled" : "unknown",
      statusCode: acc.account_status,
      currency: acc.currency ?? "USD",
      fundingSource: acc.funding_source_details?.display_string ?? null,
      disableReason: acc.disable_reason ?? null,
    }));

    const currentAdAccountId = (conn.metadata as Record<string, unknown> | null)?.adAccountId;

    return res.json({
      accounts,
      currentAdAccountId,
      total: accounts.length,
    });
  } catch (e) {
    svcLog.error("[ad-accounts] Error:", e);
    return res.status(500).json({ error: "Failed to fetch ad accounts" });
  }
});

/** PATCH /connections/:id/ad-account — set or update the ad account for this connection (editors only) */
router.patch("/:id/ad-account", requireWriteAccess, async (req, res) => {
  const id = req.params.id;
  const { adAccountId } = req.body ?? {};

  if (!adAccountId || typeof adAccountId !== "string") {
    return res.status(400).json({ error: "adAccountId is required" });
  }

  const conn = await prisma.platformConnection.findUnique({ where: { id } });
  if (!conn) return res.status(404).json({ error: "Connection not found" });
  const allowed = await verifyClientAccess(req.user!, conn.clientId);
  if (!allowed) return res.status(403).json({ error: "Forbidden" });

  const platformKey = conn.platform.toLowerCase();
  if (platformKey === "google_ads" || platformKey === "tiktok_ads") {
    const currentMeta = (conn.metadata && typeof conn.metadata === "object" ? conn.metadata : {}) as Record<string, unknown>;
    const stored = platformKey === "google_ads" ? currentMeta.customerIds : currentMeta.advertiserIds;
    const ids = Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : [];
    if (!ids.includes(adAccountId)) {
      return res.status(400).json({ error: "That account is not on this connection", code: "UNKNOWN_AD_ACCOUNT" });
    }
    await prisma.platformConnection.update({
      where: { id },
      data: {
        metadata: {
          ...currentMeta,
          ...(platformKey === "google_ads" ? { customerId: adAccountId } : { advertiserId: adAccountId }),
          adAccountUpdatedAt: new Date().toISOString(),
        },
      },
    });
    return res.json({ ok: true, adAccountId, adAccountName: adAccountId });
  }

  const metaPlatforms = ["meta", "facebook", "instagram"];
  if (!metaPlatforms.includes(conn.platform.toLowerCase())) {
    return res.status(400).json({ error: "Ad account can only be set for Meta platforms" });
  }

  try {
    const accessToken = await resolveMetaAdApiToken(conn);
    const cleanId = adAccountId.replace(/^act_/, "");

    // Verify the ad account exists and is accessible
    const verifyRes = await fetch(
      `${META_GRAPH}/act_${cleanId}?fields=id,name,account_status,currency&access_token=${encodeURIComponent(accessToken)}`,
      { signal: AbortSignal.timeout(15_000) }
    );

    if (!verifyRes.ok) {
      const errText = await verifyRes.text();
      svcLog.warn(`[ad-account] Verification failed for ${cleanId}:`, errText.slice(0, 200));
      return res.status(400).json({
        error: "Invalid ad account",
        detail: "Could not verify access to this ad account. Ensure you have permission to manage it.",
      });
    }

    const verifyData = (await verifyRes.json()) as { id: string; name: string; account_status: number; currency: string };

    if (verifyData.account_status !== 1) {
      return res.status(400).json({
        error: "Ad account not active",
        detail: `This ad account has status ${verifyData.account_status}. Only active accounts (status 1) can be used for campaigns.`,
      });
    }

    // Update connection metadata
    const currentMeta = (conn.metadata && typeof conn.metadata === "object" ? conn.metadata : {}) as Record<string, unknown>;
    await prisma.platformConnection.update({
      where: { id },
      data: {
        metadata: {
          ...currentMeta,
          adAccountId: cleanId,
          adAccountName: verifyData.name,
          adAccountCurrency: verifyData.currency,
          adAccountUpdatedAt: new Date().toISOString(),
        },
      },
    });

    // Also update any related Facebook/Instagram connections for the same client
    const relatedConns = await prisma.platformConnection.findMany({
      where: {
        clientId: conn.clientId,
        platform: { in: ["facebook", "instagram", "meta"] },
        id: { not: id },
        isActive: true,
      },
    });

    for (const related of relatedConns) {
      const relMeta = (related.metadata && typeof related.metadata === "object" ? related.metadata : {}) as Record<string, unknown>;
      if (!relMeta.adAccountId) {
        await prisma.platformConnection.update({
          where: { id: related.id },
          data: {
            metadata: {
              ...relMeta,
              adAccountId: cleanId,
              adAccountName: verifyData.name,
              adAccountCurrency: verifyData.currency,
              adAccountUpdatedAt: new Date().toISOString(),
            },
          },
        });
      }
    }

    return res.json({
      ok: true,
      adAccountId: cleanId,
      adAccountName: verifyData.name,
      currency: verifyData.currency,
    });
  } catch (e) {
    svcLog.error("[ad-account] Update error:", e);
    return res.status(500).json({ error: "Failed to update ad account" });
  }
});

export { router as connectionsRoutes };
