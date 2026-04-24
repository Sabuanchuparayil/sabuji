import type {
  PlatformAdapter,
  OAuthTokens,
  ConnectionForAdapter,
  PublishPayload,
  PublishResult,
  PostInsights,
  AccountInsights,
  DateRange,
} from "./types";

const WA_API_BASE = "https://graph.facebook.com/v21.0";

/**
 * WhatsApp Business Platform adapter.
 * Uses the WhatsApp Business API via Meta's Graph API.
 * Connection.platformUserId = phone number ID
 * Connection.metadata = { wabaId, businessId, displayPhoneNumber }
 */
export const whatsappAdapter: PlatformAdapter = {
  platform: "whatsapp",

  isConfigured(): boolean {
    const appId = process.env.META_APP_ID ?? "";
    const appSecret = process.env.META_APP_SECRET ?? "";
    return !!(appId && appSecret);
  },

  getAuthUrl(state: string, _scopes: string[], redirectUri: string): string {
    const appId = process.env.META_APP_ID ?? "";
    return `https://www.facebook.com/v21.0/dialog/oauth?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${encodeURIComponent(state)}&scope=whatsapp_business_management,whatsapp_business_messaging`;
  },

  async exchangeCode(code: string, redirectUri: string): Promise<OAuthTokens> {
    const appId = process.env.META_APP_ID ?? "";
    const appSecret = process.env.META_APP_SECRET ?? "";
    const url = `${WA_API_BASE}/oauth/access_token?client_id=${appId}&client_secret=${appSecret}&redirect_uri=${encodeURIComponent(redirectUri)}&code=${encodeURIComponent(code)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`WhatsApp token exchange failed: ${res.status}`);
    const data = (await res.json()) as { access_token: string; expires_in?: number };
    return {
      accessToken: data.access_token,
      refreshToken: null,
      expiresIn: data.expires_in ?? 0,
      tokenExpiresAt: data.expires_in ? new Date(Date.now() + (data.expires_in ?? 0) * 1000) : undefined,
    };
  },

  async refreshAccessToken(refreshToken: string): Promise<OAuthTokens> {
    const appId = process.env.META_APP_ID ?? "";
    const appSecret = process.env.META_APP_SECRET ?? "";
    const url = `${WA_API_BASE}/oauth/access_token?grant_type=fb_exchange_token&client_id=${appId}&client_secret=${appSecret}&fb_exchange_token=${encodeURIComponent(refreshToken)}`;
    const res = await fetch(url, { method: "GET", signal: AbortSignal.timeout(30_000) });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`WhatsApp token refresh failed: ${res.status} ${err}`);
    }
    const data = (await res.json()) as { access_token: string; expires_in?: number };
    const expiresIn = data.expires_in ?? 0;
    return {
      accessToken: data.access_token,
      refreshToken: data.access_token,
      expiresIn,
      tokenExpiresAt: expiresIn > 0 ? new Date(Date.now() + expiresIn * 1000) : undefined,
    };
  },

  async revokeAccess(accessToken: string): Promise<void> {
    const url = `${WA_API_BASE}/me/permissions?access_token=${encodeURIComponent(accessToken)}`;
    const res = await fetch(url, { method: "DELETE", signal: AbortSignal.timeout(15_000) });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      console.warn("WhatsApp/Meta revokeAccess:", res.status, t.slice(0, 200));
    }
  },

  async publishPost(connection: ConnectionForAdapter, content: PublishPayload): Promise<PublishResult> {
    const phoneNumberId = connection.platformUserId;
    const meta = (connection.metadata ?? {}) as Record<string, unknown>;
    const recipientPhone = meta.defaultRecipient as string | undefined;
    if (!recipientPhone) throw new Error("WhatsApp: no default recipient configured in connection metadata");

    const messagePayload: Record<string, unknown> = {
      messaging_product: "whatsapp",
      to: recipientPhone,
      type: "text",
      text: { body: content.caption },
    };

    // If image is provided, send as media message
    if (content.imageUrl) {
      messagePayload.type = "image";
      delete messagePayload.text;
      messagePayload.image = { link: content.imageUrl, caption: content.caption };
    }

    const url = `${WA_API_BASE}/${phoneNumberId}/messages`;
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${connection.accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(messagePayload),
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`WhatsApp send failed: ${res.status} ${err}`);
    }

    const data = (await res.json()) as { messages?: { id: string }[] };
    const messageId = data.messages?.[0]?.id ?? "unknown";

    return { platformPostId: messageId, platformPostUrl: undefined };
  },

  async deletePost(_connection: ConnectionForAdapter, _platformPostId: string): Promise<void> {
    throw new Error("WhatsApp messages cannot be deleted via the Business API once sent");
  },

  async getPostInsights(_connection: ConnectionForAdapter, platformPostId: string): Promise<PostInsights> {
    return {
      platformPostId,
      impressions: 0,
      reach: 0,
      engagement: 0,
      fetchedAt: new Date(),
    };
  },

  async getAccountInsights(connection: ConnectionForAdapter, dateRange: DateRange): Promise<AccountInsights> {
    const phoneNumberId = connection.platformUserId;
    const url = `${WA_API_BASE}/${phoneNumberId}/analytics?granularity=DAILY&start=${Math.floor(dateRange.since.getTime() / 1000)}&end=${Math.floor(dateRange.until.getTime() / 1000)}`;
    try {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${connection.accessToken}` },
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) throw new Error(`Analytics fetch failed: ${res.status}`);
      const data = (await res.json()) as Record<string, unknown>;
      return {
        platformUserId: phoneNumberId,
        impressions: (data as any).sent ?? 0,
        reach: (data as any).delivered ?? 0,
        engagement: (data as any).read ?? 0,
        dateRange,
        fetchedAt: new Date(),
      };
    } catch {
      return { platformUserId: phoneNumberId, dateRange, fetchedAt: new Date() };
    }
  },
};
