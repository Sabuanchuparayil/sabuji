/** Shown on product list when this marketplace type cannot sync listings yet */
export const AMAZON_LISTINGS_SYNC_NOTE =
  "Listing sync is not yet available for Amazon — connect to prepare for upcoming catalog import.";

export const GENERIC_LISTINGS_SYNC_NOTE = "Listing sync is not yet available for this marketplace.";

export interface MarketplaceAdapter {
  readonly marketplace: string;
  testConnection(credentials: Record<string, string>): Promise<{
    success: boolean;
    storeName?: string;
    error?: string;
    note?: string;
  }>;
  fetchListings(credentials: Record<string, string>, page?: number): Promise<{
    listings: Array<{
      externalId: string;
      title: string;
      price?: number;
      currency?: string;
      url?: string;
      status?: string;
      imageUrl?: string;
    }>;
    hasMore: boolean;
    total?: number;
    /** Shown in dashboard when listing sync is limited or unavailable */
    note?: string;
  }>;
}

const shopifyAdapter: MarketplaceAdapter = {
  marketplace: "shopify",
  async testConnection(credentials) {
    const { shopDomain, accessToken } = credentials;
    if (!shopDomain || !accessToken) return { success: false, error: "shopDomain and accessToken are required" };
    try {
      const domain = shopDomain.replace(/^https?:\/\//, "").replace(/\/$/, "");
      const res = await fetch(`https://${domain}/admin/api/2024-01/shop.json`, {
        headers: { "X-Shopify-Access-Token": accessToken },
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) return { success: false, error: `Shopify API returned ${res.status}` };
      const data = (await res.json()) as { shop?: { name?: string } };
      return { success: true, storeName: data.shop?.name ?? domain };
    } catch (e) {
      return { success: false, error: (e as Error).message };
    }
  },
  async fetchListings(credentials, page = 1) {
    const { shopDomain, accessToken } = credentials;
    const domain = shopDomain.replace(/^https?:\/\//, "").replace(/\/$/, "");
    const limit = 50;
    const res = await fetch(
      `https://${domain}/admin/api/2024-01/products.json?limit=${limit}&page=${page}`,
      {
        headers: { "X-Shopify-Access-Token": accessToken },
        signal: AbortSignal.timeout(30_000),
      },
    );
    if (!res.ok) throw new Error(`Shopify products fetch failed: ${res.status}`);
    const data = (await res.json()) as {
      products?: Array<{
        id: number;
        title: string;
        variants?: Array<{ price?: string }>;
        images?: Array<{ src?: string }>;
        handle?: string;
        status?: string;
      }>;
    };
    const products = data.products ?? [];
    return {
      listings: products.map((p) => ({
        externalId: String(p.id),
        title: p.title,
        price: p.variants?.[0]?.price ? parseFloat(p.variants[0].price) : undefined,
        currency: "USD",
        url: `https://${domain}/products/${p.handle}`,
        status: p.status ?? "active",
        imageUrl: p.images?.[0]?.src,
      })),
      hasMore: products.length === limit,
    };
  },
};

const amazonAdapter: MarketplaceAdapter = {
  marketplace: "amazon",
  async testConnection(credentials) {
    const { sellerId, mwsAuthToken } = credentials;
    if (!sellerId || !mwsAuthToken) return { success: false, error: "sellerId and mwsAuthToken are required" };
    if (sellerId.length < 10) return { success: false, error: "Invalid sellerId format" };
    return {
      success: true,
      storeName: `Amazon Seller ${sellerId.slice(0, 6)}… (listings sync coming soon)`,
      note: "Credentials look valid for your seller ID. Full product listing sync via Amazon SP-API is not available yet — this connection is for future catalog sync.",
    };
  },
  async fetchListings() {
    // Amazon SP-API requires AWS Signature V4 — not yet implemented
    return {
      listings: [],
      hasMore: false,
      total: 0,
      note: AMAZON_LISTINGS_SYNC_NOTE,
    };
  },
};

const noonAdapter: MarketplaceAdapter = {
  marketplace: "noon",
  async testConnection(credentials) {
    const { apiKey, sellerId } = credentials;
    if (!apiKey || !sellerId) return { success: false, error: "apiKey and sellerId are required" };
    try {
      const res = await fetch("https://api.noon.partners/seller/api/v1/seller/profile", {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) return { success: false, error: `Noon API returned ${res.status}` };
      const data = (await res.json()) as { result?: { seller_name?: string } };
      return { success: true, storeName: data.result?.seller_name ?? `Noon Seller ${sellerId}` };
    } catch (e) {
      return { success: false, error: (e as Error).message };
    }
  },
  async fetchListings(credentials, page = 1) {
    const { apiKey } = credentials;
    try {
      const res = await fetch(
        `https://api.noon.partners/seller/api/v1/catalog/items?page=${page}&limit=50`,
        {
          headers: { Authorization: `Bearer ${apiKey}` },
          signal: AbortSignal.timeout(30_000),
        },
      );
      if (!res.ok) throw new Error(`Noon API returned ${res.status}`);
      const data = (await res.json()) as {
        result?: { items?: Array<{ sku: string; title: string; price?: number; url?: string }> };
      };
      const items = data.result?.items ?? [];
      return {
        listings: items.map((item) => ({
          externalId: item.sku,
          title: item.title,
          price: item.price,
          currency: "AED",
          url: item.url,
          status: "active",
        })),
        hasMore: items.length === 50,
      };
    } catch {
      return { listings: [], hasMore: false };
    }
  },
};

const genericAdapter: MarketplaceAdapter = {
  marketplace: "generic",
  async testConnection(credentials) {
    const { apiUrl, apiKey } = credentials;
    if (!apiUrl) return { success: false, error: "apiUrl is required" };
    try {
      const headers: Record<string, string> = {};
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
      const res = await fetch(apiUrl, { headers, signal: AbortSignal.timeout(15_000) });
      return {
        success: res.ok,
        storeName: new URL(apiUrl).hostname,
        error: res.ok ? undefined : `API returned ${res.status}`,
      };
    } catch (e) {
      return { success: false, error: (e as Error).message };
    }
  },
  async fetchListings() {
    return {
      listings: [],
      hasMore: false,
      note: GENERIC_LISTINGS_SYNC_NOTE,
    };
  },
};

const adapters: Record<string, MarketplaceAdapter> = {
  shopify: shopifyAdapter,
  amazon_ae: amazonAdapter,
  amazon_in: amazonAdapter,
  noon: noonAdapter,
  flipkart: genericAdapter,
  daraz_pk: genericAdapter,
  daraz_bd: genericAdapter,
  evaly_bd: genericAdapter,
};

export function getMarketplaceAdapter(marketplace: string): MarketplaceAdapter {
  return adapters[marketplace.toLowerCase()] ?? genericAdapter;
}

/** Best-effort note for dashboard product list (no network); aligns with adapter `fetchListings` notes. */
export function getListingsSyncNoteForMarketplace(marketplace: string): string | undefined {
  const adapter = getMarketplaceAdapter(marketplace);
  if (adapter.marketplace === "amazon") return AMAZON_LISTINGS_SYNC_NOTE;
  if (adapter.marketplace === "generic") return GENERIC_LISTINGS_SYNC_NOTE;
  return undefined;
}
