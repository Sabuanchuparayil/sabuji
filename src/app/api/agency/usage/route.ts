import { getTenantContext } from "@/lib/tenant";
import { prisma } from "@/lib/db";

export type UsageType =
  | "clients"
  | "strategy"
  | "content_items"
  | "campaigns"
  | "creatives"
  | "platform_connections"
  | "stakeholders"
  | "requirements"
  | "social_handles"
  | "brand_assets";

export interface ClientUsageRow {
  clientId: string;
  businessName: string;
  usage: {
    strategy: number;
    content_items: number;
    campaigns: number;
    creatives: number;
    platform_connections: number;
    stakeholders: number;
    requirements: number;
    social_handles: number;
    brand_assets: number;
  };
}

export interface UsageResponse {
  agency: { id: string; name: string; plan: string; credits: number | null };
  usageTypes: { id: UsageType; label: string; description: string }[];
  byClient: ClientUsageRow[];
  totals: Record<UsageType, number>;
}

const USAGE_TYPE_LABELS: { id: UsageType; label: string; description: string }[] = [
  { id: "clients", label: "Clients", description: "Number of active clients under this agency." },
  { id: "strategy", label: "AI strategy", description: "Marketing strategy generated (1 per client when used). Drives setup effort and AI cost." },
  { id: "content_items", label: "Content items", description: "Calendar posts / content pieces. Each item can incur AI generation cost." },
  { id: "campaigns", label: "Campaigns", description: "Paid campaigns created. Used for ad spend and management effort." },
  { id: "creatives", label: "Creatives", description: "Uploaded images/videos. Storage and asset management effort." },
  { id: "platform_connections", label: "Platform connections", description: "Connected social accounts (e.g. Instagram, Facebook). Integration effort." },
  { id: "stakeholders", label: "Stakeholders", description: "Client portal users. Support and collaboration effort." },
  { id: "requirements", label: "Requirements", description: "Client brief/requirements submitted. Onboarding effort." },
  { id: "social_handles", label: "Social handles", description: "Handles added per client. Profile setup effort." },
  { id: "brand_assets", label: "Brand assets", description: "Uploaded brand files. Asset management effort." },
];

export async function GET() {
  const ctx = await getTenantContext();
  if (!ctx) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.agencyId) {
    return Response.json(
      { error: "Platform admin: view usage per agency (e.g. from admin)." },
      { status: 400 }
    );
  }

  const agency = await prisma.agency.findUnique({
    where: { id: ctx.agencyId },
    select: { id: true, name: true, plan: true, credits: true },
  });
  if (!agency) return Response.json({ error: "Agency not found" }, { status: 404 });

  const clients = await prisma.client.findMany({
    where: { agencyId: ctx.agencyId },
    select: {
      id: true,
      businessName: true,
      _count: {
        select: {
          contentCalendar: true,
          campaigns: true,
          creatives: true,
          connectedPlatforms: true,
          stakeholders: true,
          socialHandles: true,
          brandAssets: true,
        },
      },
      marketingStrategy: { select: { id: true } },
      requirements: { select: { id: true } },
    },
  });

  const byClient: ClientUsageRow[] = clients.map((c) => ({
    clientId: c.id,
    businessName: c.businessName,
    usage: {
      strategy: c.marketingStrategy ? 1 : 0,
      content_items: c._count.contentCalendar,
      campaigns: c._count.campaigns,
      creatives: c._count.creatives,
      platform_connections: c._count.connectedPlatforms,
      stakeholders: c._count.stakeholders,
      requirements: (c.requirements?.length ?? 0) > 0 ? 1 : 0,
      social_handles: c._count.socialHandles,
      brand_assets: c._count.brandAssets,
    },
  }));

  const totals: Record<UsageType, number> = {
    clients: byClient.length,
    strategy: byClient.reduce((s, r) => s + r.usage.strategy, 0),
    content_items: byClient.reduce((s, r) => s + r.usage.content_items, 0),
    campaigns: byClient.reduce((s, r) => s + r.usage.campaigns, 0),
    creatives: byClient.reduce((s, r) => s + r.usage.creatives, 0),
    platform_connections: byClient.reduce((s, r) => s + r.usage.platform_connections, 0),
    stakeholders: byClient.reduce((s, r) => s + r.usage.stakeholders, 0),
    requirements: byClient.reduce((s, r) => s + r.usage.requirements, 0),
    social_handles: byClient.reduce((s, r) => s + r.usage.social_handles, 0),
    brand_assets: byClient.reduce((s, r) => s + r.usage.brand_assets, 0),
  };

  const response: UsageResponse = {
    agency: {
      id: agency.id,
      name: agency.name,
      plan: agency.plan,
      credits: agency.credits,
    },
    usageTypes: USAGE_TYPE_LABELS,
    byClient,
    totals,
  };

  return Response.json(response);
}
