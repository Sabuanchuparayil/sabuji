import { Router } from "express";
import { prisma } from "../lib/db";
import { canEditAsAgency } from "../middleware/tenant";
import { getMarketplaceAdapter } from "../lib/marketplace-adapters";

const router = Router();

const SUPPORTED_MARKETPLACES = [
  { id: "noon", name: "Noon", regions: ["UAE", "KSA"], status: "available" },
  { id: "amazon_ae", name: "Amazon.ae", regions: ["UAE"], status: "available" },
  { id: "amazon_in", name: "Amazon.in", regions: ["INDIA"], status: "available" },
  { id: "flipkart", name: "Flipkart", regions: ["INDIA"], status: "available" },
  { id: "daraz_pk", name: "Daraz Pakistan", regions: ["PAKISTAN"], status: "available" },
  { id: "daraz_bd", name: "Daraz Bangladesh", regions: ["BANGLADESH"], status: "available" },
  { id: "evaly_bd", name: "Evaly", regions: ["BANGLADESH"], status: "available" },
  { id: "shopify", name: "Shopify", regions: ["UAE", "KSA", "INDIA", "PAKISTAN", "BANGLADESH", "UK", "US"], status: "available" },
];

/** GET /connectors/marketplaces — list supported marketplaces */
router.get("/marketplaces", (_req, res) => {
  return res.json({ marketplaces: SUPPORTED_MARKETPLACES });
});

/** GET /connectors — list connections for this agency/client */
router.get("/", async (req: any, res) => {
  const { agencyId } = req.user;
  if (!agencyId) return res.status(403).json({ error: "Agency context required" });

  const clientId = typeof req.query.clientId === "string" ? req.query.clientId : undefined;
  const where: Record<string, unknown> = { agencyId };
  if (clientId) where.clientId = clientId;

  const connections = await prisma.marketplaceConnection.findMany({
    where: where as any,
    orderBy: { updatedAt: "desc" },
  });
  const safe = connections.map(({ credentials, ...rest }) => {
    const cred = credentials && typeof credentials === "object" ? (credentials as Record<string, unknown>) : null;
    const hasCredentials = cred != null && Object.keys(cred).some((k) => {
      const v = cred[k];
      return v != null && String(v).trim() !== "";
    });
    return { ...rest, hasCredentials };
  });
  return res.json({ connections: safe });
});

/** POST /connectors — create/register a marketplace connection */
router.post("/", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Insufficient permissions" });

  const { agencyId } = req.user;
  const { clientId, marketplace, region, storeName, storeUrl } = req.body ?? {};

  if (!clientId || !marketplace) {
    return res.status(400).json({ error: "clientId and marketplace are required" });
  }

  const supported = SUPPORTED_MARKETPLACES.find((m) => m.id === marketplace);
  if (!supported) return res.status(400).json({ error: `Unsupported marketplace: ${marketplace}. Supported: ${SUPPORTED_MARKETPLACES.map((m) => m.id).join(", ")}` });

  const effectiveRegion = region || supported.regions[0];
  if (!supported.regions.includes(effectiveRegion)) {
    return res.status(400).json({ error: `Region ${effectiveRegion} not supported for ${marketplace}` });
  }

  const connection = await prisma.marketplaceConnection.upsert({
    where: { clientId_marketplace_region: { clientId, marketplace, region: effectiveRegion } },
    create: {
      agencyId,
      clientId,
      marketplace,
      region: effectiveRegion,
      storeName: storeName ? String(storeName).slice(0, 255) : null,
      storeUrl: storeUrl ? String(storeUrl).slice(0, 2048) : null,
      status: "pending",
    },
    update: {
      storeName: storeName ? String(storeName).slice(0, 255) : undefined,
      storeUrl: storeUrl ? String(storeUrl).slice(0, 2048) : undefined,
    },
  });

  return res.status(201).json(connection);
});

/** POST /connectors/:connectionId/test — test connection by calling marketplace API */
router.post("/:connectionId/test", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Insufficient permissions" });

  const connection = await prisma.marketplaceConnection.findUnique({ where: { id: req.params.connectionId } });
  if (!connection || connection.agencyId !== req.user.agencyId) {
    return res.status(404).json({ error: "Connection not found" });
  }

  const adapter = getMarketplaceAdapter(connection.marketplace);
  const prev = (connection.credentials && typeof connection.credentials === "object"
    ? (connection.credentials as Record<string, string>)
    : {}) as Record<string, string>;
  const incomingRaw = (req.body.credentials && typeof req.body.credentials === "object"
    ? (req.body.credentials as Record<string, string>)
    : {}) as Record<string, string>;
  const incoming = Object.fromEntries(
    Object.entries(incomingRaw).filter(([, v]) => v != null && String(v).trim() !== ""),
  ) as Record<string, string>;
  const merged: Record<string, string> = { ...prev, ...incoming };
  if (Object.keys(incoming).length > 0) {
    await prisma.marketplaceConnection.update({
      where: { id: connection.id },
      data: { credentials: merged },
    });
  }

  const result = await adapter.testConnection(merged);

  await prisma.marketplaceConnection.update({
    where: { id: connection.id },
    data: {
      lastHealthCheck: new Date(),
      status: result.success ? "connected" : "error",
      storeName: result.storeName ?? connection.storeName,
    },
  });

  return res.json({
    connectionId: connection.id,
    marketplace: connection.marketplace,
    status: result.success ? "connected" : "error",
    storeName: result.storeName,
    error: result.error,
    note: result.note,
  });
});

/** POST /connectors/:connectionId/sync — sync listings from marketplace */
router.post("/:connectionId/sync", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Insufficient permissions" });

  const connection = await prisma.marketplaceConnection.findUnique({ where: { id: req.params.connectionId } });
  if (!connection || connection.agencyId !== req.user.agencyId) {
    return res.status(404).json({ error: "Connection not found" });
  }
  const okToSync = connection.status === "connected" || connection.status === "active";
  if (!okToSync) {
    return res.status(400).json({ error: "Connection must be connected. Test the connection first." });
  }

  const adapter = getMarketplaceAdapter(connection.marketplace);
  const credentials = (connection.credentials ?? {}) as Record<string, string>;

  try {
    const result = await adapter.fetchListings(credentials);
    let synced = 0;

    for (const item of result.listings) {
      let product = await prisma.product.findFirst({
        where: { agencyId: connection.agencyId, name: item.title },
      });
      if (!product) {
        product = await prisma.product.create({
          data: {
            agencyId: connection.agencyId,
            clientId: connection.clientId,
            name: item.title,
            description: "",
            category: connection.marketplace,
            basePrice: item.price ?? 0,
            currency: item.currency ?? "USD",
          },
        });
      }

      await prisma.listing.upsert({
        where: {
          productId_marketplace_marketplaceRegion: {
            productId: product.id,
            marketplace: connection.marketplace,
            marketplaceRegion: connection.region,
          },
        },
        create: {
          productId: product.id,
          marketplace: connection.marketplace,
          marketplaceRegion: connection.region,
          externalId: item.externalId,
          title: item.title,
          description: "",
          commerceUrl: item.url ?? "",
          price: item.price ?? 0,
          currency: item.currency ?? "USD",
          status: item.status ?? "active",
        },
        update: {
          externalId: item.externalId,
          commerceUrl: item.url ?? undefined,
          price: item.price ?? undefined,
          status: item.status ?? undefined,
          title: item.title,
        },
      });
      synced++;
    }

    await prisma.marketplaceConnection.update({
      where: { id: connection.id },
      data: { lastSyncedAt: new Date() },
    });

    return res.json({ synced, hasMore: result.hasMore, total: result.total, note: result.note });
  } catch (e) {
    return res.status(500).json({ error: `Sync failed: ${(e as Error).message}` });
  }
});

/** DELETE /connectors/:connectionId */
router.delete("/:connectionId", async (req: any, res) => {
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Insufficient permissions" });

  const connection = await prisma.marketplaceConnection.findUnique({ where: { id: req.params.connectionId } });
  if (!connection || connection.agencyId !== req.user.agencyId) {
    return res.status(404).json({ error: "Connection not found" });
  }

  await prisma.marketplaceConnection.delete({ where: { id: connection.id } });
  return res.json({ success: true });
});

export { router as connectorRoutes };
