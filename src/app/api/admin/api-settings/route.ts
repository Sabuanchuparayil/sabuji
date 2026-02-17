import { getTenantContext } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.isPlatformAdmin) return NextResponse.json({ error: "Platform admin only" }, { status: 403 });

  const configs = await prisma.apiProviderConfig.findMany({
    orderBy: { priority: "asc" },
  });

  const masked = configs.map((c) => ({
    ...c,
    apiKey: c.apiKey ? `${c.apiKey.slice(0, 8)}...${c.apiKey.slice(-4)}` : "",
  }));

  return NextResponse.json(masked);
}

export async function POST(request: NextRequest) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.isPlatformAdmin) return NextResponse.json({ error: "Platform admin only" }, { status: 403 });

  const body = await request.json().catch(() => ({}));
  const { provider, displayName, apiKey, model, maxTokens, costPer1kIn, costPer1kOut, notes, priority, isActive } = body;

  if (!provider || !displayName || !apiKey || !model) {
    return NextResponse.json({ error: "provider, displayName, apiKey, and model are required" }, { status: 400 });
  }

  const existing = await prisma.apiProviderConfig.findUnique({ where: { provider } });
  if (existing) {
    return NextResponse.json({ error: "Provider already exists. Use PATCH to update." }, { status: 400 });
  }

  const config = await prisma.apiProviderConfig.create({
    data: {
      provider: String(provider).trim(),
      displayName: String(displayName).trim(),
      apiKey: String(apiKey).trim(),
      model: String(model).trim(),
      maxTokens: typeof maxTokens === "number" ? maxTokens : 4000,
      costPer1kIn: typeof costPer1kIn === "number" ? costPer1kIn : 0,
      costPer1kOut: typeof costPer1kOut === "number" ? costPer1kOut : 0,
      notes: notes ? String(notes) : null,
      priority: typeof priority === "number" ? priority : 0,
      isActive: typeof isActive === "boolean" ? isActive : true,
    },
  });

  return NextResponse.json({
    ...config,
    apiKey: `${config.apiKey.slice(0, 8)}...${config.apiKey.slice(-4)}`,
  }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.isPlatformAdmin) return NextResponse.json({ error: "Platform admin only" }, { status: 403 });

  const body = await request.json().catch(() => ({}));
  const { id, ...rest } = body;
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  const existing = await prisma.apiProviderConfig.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Config not found" }, { status: 404 });

  const data: Record<string, unknown> = {};
  if (typeof rest.displayName === "string") data.displayName = rest.displayName.trim();
  if (typeof rest.apiKey === "string" && rest.apiKey.trim() && !rest.apiKey.includes("...")) {
    data.apiKey = rest.apiKey.trim();
  }
  if (typeof rest.model === "string") data.model = rest.model.trim();
  if (typeof rest.maxTokens === "number") data.maxTokens = rest.maxTokens;
  if (typeof rest.costPer1kIn === "number") data.costPer1kIn = rest.costPer1kIn;
  if (typeof rest.costPer1kOut === "number") data.costPer1kOut = rest.costPer1kOut;
  if (typeof rest.notes === "string") data.notes = rest.notes;
  if (typeof rest.priority === "number") data.priority = rest.priority;
  if (typeof rest.isActive === "boolean") data.isActive = rest.isActive;

  const updated = await prisma.apiProviderConfig.update({ where: { id }, data });

  return NextResponse.json({
    ...updated,
    apiKey: `${updated.apiKey.slice(0, 8)}...${updated.apiKey.slice(-4)}`,
  });
}

export async function DELETE(request: NextRequest) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.isPlatformAdmin) return NextResponse.json({ error: "Platform admin only" }, { status: 403 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id query param required" }, { status: 400 });

  await prisma.apiProviderConfig.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
