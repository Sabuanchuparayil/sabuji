/** Credential field specs for marketplace adapter `testConnection` / `fetchListings` (see marketplace-service `marketplace-adapters.ts`). */

export type CredentialFieldSpec = {
  key: string;
  label: string;
  type: "text" | "password";
  placeholder?: string;
};

export function credentialFieldsForMarketplace(marketplace: string): CredentialFieldSpec[] {
  switch (marketplace) {
    case "shopify":
      return [
        {
          key: "shopDomain",
          label: "Shop domain",
          type: "text",
          placeholder: "your-store.myshopify.com",
        },
        {
          key: "accessToken",
          label: "Admin API access token",
          type: "password",
          placeholder: "shpat_…",
        },
      ];
    case "noon":
      return [
        { key: "apiKey", label: "API key", type: "password", placeholder: "Bearer token" },
        { key: "sellerId", label: "Seller ID", type: "text" },
      ];
    case "amazon_ae":
    case "amazon_in":
      return [
        { key: "sellerId", label: "Seller ID", type: "text" },
        { key: "mwsAuthToken", label: "MWS / auth token", type: "password" },
      ];
    case "flipkart":
    case "daraz_pk":
    case "daraz_bd":
    case "evaly_bd":
      return [
        { key: "apiUrl", label: "API base URL", type: "text", placeholder: "https://…" },
        { key: "apiKey", label: "API key", type: "password" },
      ];
    default:
      return [
        { key: "apiUrl", label: "API URL", type: "text" },
        { key: "apiKey", label: "API key (optional)", type: "password" },
      ];
  }
}

/** Build payload for POST …/test — only non-empty trimmed strings. */
export function buildCredentialsPayload(
  fields: CredentialFieldSpec[],
  values: Record<string, string>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of fields) {
    const v = values[f.key]?.trim();
    if (v) out[f.key] = v;
  }
  return out;
}
