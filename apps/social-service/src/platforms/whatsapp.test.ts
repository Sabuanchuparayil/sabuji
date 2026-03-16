import { describe, it, expect, vi, beforeEach } from "vitest";
import { whatsappAdapter } from "./whatsapp";
import type { ConnectionForAdapter } from "./types";

const mockFetch = vi.fn();
globalThis.fetch = mockFetch;

function makeConnection(overrides: Partial<ConnectionForAdapter> = {}): ConnectionForAdapter {
  return {
    id: "conn-1",
    clientId: "client-1",
    agencyId: "agency-1",
    platform: "whatsapp",
    accountName: "WhatsApp Account",
    accountHandle: "@wa-account",
    platformUserId: "phone-123",
    accessToken: "wa-token-abc",
    refreshToken: null,
    metadata: { wabaId: "waba-1", businessId: "biz-1", defaultRecipient: "+1234567890" },
    ...overrides,
  };
}

describe("WhatsApp Adapter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("META_APP_ID", "test-app-id");
    vi.stubEnv("META_APP_SECRET", "test-app-secret");
  });

  describe("platform", () => {
    it("has correct platform name", () => {
      expect(whatsappAdapter.platform).toBe("whatsapp");
    });
  });

  describe("getAuthUrl", () => {
    it("returns correct Facebook OAuth URL", () => {
      const url = whatsappAdapter.getAuthUrl("test-state", [], "http://localhost/callback");
      expect(url).toContain("facebook.com/v21.0/dialog/oauth");
      expect(url).toContain("client_id=test-app-id");
      expect(url).toContain("whatsapp_business_management");
    });
  });

  describe("exchangeCode", () => {
    it("exchanges code for tokens", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ access_token: "new-token", expires_in: 5184000 }),
      });
      const tokens = await whatsappAdapter.exchangeCode("auth-code", "http://localhost/callback");
      expect(tokens.accessToken).toBe("new-token");
      expect(tokens.expiresIn).toBe(5184000);
      expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining("oauth/access_token"), expect.objectContaining({ signal: expect.any(AbortSignal) }));
    });

    it("throws on failed exchange", async () => {
      mockFetch.mockResolvedValueOnce({ ok: false, status: 400 });
      await expect(whatsappAdapter.exchangeCode("bad-code", "http://localhost/callback")).rejects.toThrow("WhatsApp token exchange failed");
    });
  });

  describe("refreshAccessToken", () => {
    it("refreshes token using fb_exchange_token grant", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ access_token: "refreshed-token", expires_in: 5184000 }),
      });
      const tokens = await whatsappAdapter.refreshAccessToken("old-token");
      expect(tokens.accessToken).toBe("refreshed-token");
      expect(tokens.refreshToken).toBe("refreshed-token");
      const calledUrl = mockFetch.mock.calls[0][0] as string;
      expect(calledUrl).toContain("grant_type=fb_exchange_token");
      expect(calledUrl).toContain("fb_exchange_token=old-token");
    });

    it("throws on failed refresh", async () => {
      mockFetch.mockResolvedValueOnce({ ok: false, status: 401, text: () => Promise.resolve("Unauthorized") });
      await expect(whatsappAdapter.refreshAccessToken("expired-token")).rejects.toThrow("WhatsApp token refresh failed");
    });
  });

  describe("publishPost", () => {
    it("sends text message", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ messages: [{ id: "msg-123" }] }),
      });
      const conn = makeConnection();
      const result = await whatsappAdapter.publishPost(conn, {
        contentItemId: "content-1",
        platform: "whatsapp",
        caption: "Hello World",
      });
      expect(result.platformPostId).toBe("msg-123");
      const body = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(body.type).toBe("text");
      expect(body.text.body).toBe("Hello World");
    });

    it("sends image message when imageUrl provided", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ messages: [{ id: "msg-456" }] }),
      });
      const conn = makeConnection();
      const result = await whatsappAdapter.publishPost(conn, {
        contentItemId: "content-2",
        platform: "whatsapp",
        caption: "Photo",
        imageUrl: "https://img.com/photo.jpg",
      });
      expect(result.platformPostId).toBe("msg-456");
      const body = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(body.type).toBe("image");
      expect(body.image.link).toBe("https://img.com/photo.jpg");
    });

    it("throws when no default recipient", async () => {
      const conn = makeConnection({ metadata: {} });
      await expect(whatsappAdapter.publishPost(conn, {
        contentItemId: "content-3",
        platform: "whatsapp",
        caption: "Hi",
      })).rejects.toThrow("no default recipient");
    });

    it("throws on API error", async () => {
      mockFetch.mockResolvedValueOnce({ ok: false, status: 400, text: () => Promise.resolve("Bad Request") });
      const conn = makeConnection();
      await expect(whatsappAdapter.publishPost(conn, {
        contentItemId: "content-4",
        platform: "whatsapp",
        caption: "Test",
      })).rejects.toThrow("WhatsApp send failed");
    });
  });

  describe("deletePost", () => {
    it("throws descriptive error about API limitation", async () => {
      const conn = makeConnection();
      await expect(whatsappAdapter.deletePost(conn, "msg-123")).rejects.toThrow("cannot be deleted");
    });
  });

  describe("getPostInsights", () => {
    it("returns zero metrics (WhatsApp limitation)", async () => {
      const conn = makeConnection();
      const insights = await whatsappAdapter.getPostInsights(conn, "msg-123");
      expect(insights.platformPostId).toBe("msg-123");
      expect(insights.impressions).toBe(0);
      expect(insights.reach).toBe(0);
    });
  });

  describe("getAccountInsights", () => {
    it("fetches analytics", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ sent: 100, delivered: 95, read: 80 }),
      });
      const conn = makeConnection();
      const dateRange = { since: new Date("2024-01-01"), until: new Date("2024-01-31") };
      const insights = await whatsappAdapter.getAccountInsights(conn, dateRange);
      expect(insights.impressions).toBe(100);
      expect(insights.reach).toBe(95);
      expect(insights.engagement).toBe(80);
    });

    it("returns fallback on API error", async () => {
      mockFetch.mockResolvedValueOnce({ ok: false, status: 500 });
      const conn = makeConnection();
      const dateRange = { since: new Date("2024-01-01"), until: new Date("2024-01-31") };
      const insights = await whatsappAdapter.getAccountInsights(conn, dateRange);
      expect(insights.platformUserId).toBe("phone-123");
      expect(insights.dateRange).toBe(dateRange);
    });
  });
});
