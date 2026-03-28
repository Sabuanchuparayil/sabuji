import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getMarketplaceAdapter,
  getListingsSyncNoteForMarketplace,
  AMAZON_LISTINGS_SYNC_NOTE,
  GENERIC_LISTINGS_SYNC_NOTE,
} from "./marketplace-adapters";

const mockFetch = vi.fn();
globalThis.fetch = mockFetch;

describe("Marketplace Adapters", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getMarketplaceAdapter", () => {
    it("returns shopify adapter for shopify", () => {
      const adapter = getMarketplaceAdapter("shopify");
      expect(adapter.marketplace).toBe("shopify");
    });

    it("returns noon adapter for noon", () => {
      const adapter = getMarketplaceAdapter("noon");
      expect(adapter.marketplace).toBe("noon");
    });

    it("returns amazon adapter for amazon_ae", () => {
      const adapter = getMarketplaceAdapter("amazon_ae");
      expect(adapter.marketplace).toBe("amazon");
    });

    it("returns generic adapter for unknown marketplaces", () => {
      const adapter = getMarketplaceAdapter("unknown_marketplace");
      expect(adapter.marketplace).toBe("generic");
    });

    it("returns generic adapter for flipkart", () => {
      const adapter = getMarketplaceAdapter("flipkart");
      expect(adapter.marketplace).toBe("generic");
    });
  });

  describe("getListingsSyncNoteForMarketplace", () => {
    it("returns Amazon note for amazon_ae", () => {
      expect(getListingsSyncNoteForMarketplace("amazon_ae")).toBe(AMAZON_LISTINGS_SYNC_NOTE);
    });
    it("returns generic note for flipkart", () => {
      expect(getListingsSyncNoteForMarketplace("flipkart")).toBe(GENERIC_LISTINGS_SYNC_NOTE);
    });
    it("returns undefined for shopify and noon", () => {
      expect(getListingsSyncNoteForMarketplace("shopify")).toBeUndefined();
      expect(getListingsSyncNoteForMarketplace("noon")).toBeUndefined();
    });
  });

  describe("Shopify Adapter", () => {
    const adapter = getMarketplaceAdapter("shopify");

    describe("testConnection", () => {
      it("returns error when credentials missing", async () => {
        const result = await adapter.testConnection({});
        expect(result.success).toBe(false);
        expect(result.error).toMatch(/shopDomain.*accessToken/i);
      });

      it("succeeds with valid credentials", async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ shop: { name: "My Store" } }),
        });
        const result = await adapter.testConnection({ shopDomain: "mystore.myshopify.com", accessToken: "shpat_xxx" });
        expect(result.success).toBe(true);
        expect(result.storeName).toBe("My Store");
        expect(mockFetch).toHaveBeenCalledWith(
          expect.stringContaining("mystore.myshopify.com/admin/api/2024-01/shop.json"),
          expect.objectContaining({ headers: { "X-Shopify-Access-Token": "shpat_xxx" } })
        );
      });

      it("strips protocol from shopDomain", async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ shop: { name: "Store" } }),
        });
        await adapter.testConnection({ shopDomain: "https://mystore.myshopify.com/", accessToken: "token" });
        expect(mockFetch).toHaveBeenCalledWith(
          expect.stringContaining("mystore.myshopify.com/admin"),
          expect.any(Object)
        );
      });

      it("returns error on API failure", async () => {
        mockFetch.mockResolvedValueOnce({ ok: false, status: 401 });
        const result = await adapter.testConnection({ shopDomain: "bad.shop", accessToken: "bad" });
        expect(result.success).toBe(false);
        expect(result.error).toContain("401");
      });

      it("returns error on network failure", async () => {
        mockFetch.mockRejectedValueOnce(new Error("ENOTFOUND"));
        const result = await adapter.testConnection({ shopDomain: "gone.shop", accessToken: "x" });
        expect(result.success).toBe(false);
        expect(result.error).toContain("ENOTFOUND");
      });
    });

    describe("fetchListings", () => {
      it("fetches products from Shopify", async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({
            products: [
              { id: 1, title: "T-Shirt", variants: [{ price: "29.99" }], images: [{ src: "https://img.com/1.jpg" }], handle: "t-shirt", status: "active" },
              { id: 2, title: "Hoodie", variants: [{ price: "49.99" }], images: [], handle: "hoodie", status: "draft" },
            ],
          }),
        });
        const result = await adapter.fetchListings({ shopDomain: "store.myshopify.com", accessToken: "token" });
        expect(result.listings).toHaveLength(2);
        expect(result.listings[0].externalId).toBe("1");
        expect(result.listings[0].title).toBe("T-Shirt");
        expect(result.listings[0].price).toBe(29.99);
        expect(result.listings[0].url).toContain("/products/t-shirt");
        expect(result.hasMore).toBe(false);
      });

      it("throws on API error", async () => {
        mockFetch.mockResolvedValueOnce({ ok: false, status: 500 });
        await expect(adapter.fetchListings({ shopDomain: "x", accessToken: "x" })).rejects.toThrow();
      });
    });
  });

  describe("Amazon Adapter", () => {
    const adapter = getMarketplaceAdapter("amazon_ae");

    describe("testConnection", () => {
      it("returns error when credentials missing", async () => {
        const result = await adapter.testConnection({});
        expect(result.success).toBe(false);
      });

      it("returns error for short sellerId", async () => {
        const result = await adapter.testConnection({ sellerId: "short", mwsAuthToken: "token" });
        expect(result.success).toBe(false);
        expect(result.error).toMatch(/sellerId/i);
      });

      it("succeeds with valid credentials", async () => {
        const result = await adapter.testConnection({ sellerId: "A1234567890", mwsAuthToken: "amzn1.xxx" });
        expect(result.success).toBe(true);
        expect(result.storeName).toContain("Amazon Seller");
        expect(result.note).toMatch(/not available|coming soon|SP-API|listing/i);
      });
    });

    describe("fetchListings", () => {
      it("returns empty (SP-API not yet integrated)", async () => {
        const result = await adapter.fetchListings({ sellerId: "A123", mwsAuthToken: "x" });
        expect(result.listings).toHaveLength(0);
        expect(result.hasMore).toBe(false);
        expect(result.note).toMatch(/not yet available|Amazon/i);
      });
    });
  });

  describe("Noon Adapter", () => {
    const adapter = getMarketplaceAdapter("noon");

    describe("testConnection", () => {
      it("returns error when credentials missing", async () => {
        const result = await adapter.testConnection({});
        expect(result.success).toBe(false);
      });

      it("succeeds with valid API response", async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ result: { seller_name: "Noon Seller Co" } }),
        });
        const result = await adapter.testConnection({ apiKey: "noon-key", sellerId: "seller-1" });
        expect(result.success).toBe(true);
        expect(result.storeName).toBe("Noon Seller Co");
      });

      it("returns error on API failure", async () => {
        mockFetch.mockResolvedValueOnce({ ok: false, status: 403 });
        const result = await adapter.testConnection({ apiKey: "bad", sellerId: "s1" });
        expect(result.success).toBe(false);
        expect(result.error).toContain("403");
      });
    });

    describe("fetchListings", () => {
      it("fetches catalog items", async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({
            result: { items: [{ sku: "SKU-1", title: "Widget", price: 99.0, url: "https://noon.com/widget" }] },
          }),
        });
        const result = await adapter.fetchListings({ apiKey: "key" });
        expect(result.listings).toHaveLength(1);
        expect(result.listings[0].externalId).toBe("SKU-1");
        expect(result.listings[0].currency).toBe("AED");
      });

      it("returns empty on error", async () => {
        mockFetch.mockResolvedValueOnce({ ok: false, status: 500 });
        const result = await adapter.fetchListings({ apiKey: "key" });
        expect(result.listings).toHaveLength(0);
      });
    });
  });

  describe("Generic Adapter", () => {
    const adapter = getMarketplaceAdapter("daraz_pk");

    describe("testConnection", () => {
      it("returns error when apiUrl missing", async () => {
        const result = await adapter.testConnection({});
        expect(result.success).toBe(false);
        expect(result.error).toMatch(/apiUrl/i);
      });

      it("succeeds when API responds OK", async () => {
        mockFetch.mockResolvedValueOnce({ ok: true });
        const result = await adapter.testConnection({ apiUrl: "https://api.daraz.pk/v1/health" });
        expect(result.success).toBe(true);
        expect(result.storeName).toBe("api.daraz.pk");
      });
    });

    describe("fetchListings", () => {
      it("returns empty (generic stub)", async () => {
        const result = await adapter.fetchListings({});
        expect(result.listings).toHaveLength(0);
        expect(result.note).toMatch(/not yet available/i);
      });
    });
  });
});
