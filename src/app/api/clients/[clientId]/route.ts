import { getTenantContext, canAccessClient } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { clientId } = await params;
  if (!(await canAccessClient(clientId, ctx))) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  try {
    const client = await prisma.client.findFirst({
      where: { id: clientId },
      include: {
        marketingStrategy: { include: { predictions: true } },
        campaigns: true,
        contentCalendar: true,
        connectedPlatforms: true,
        performanceMetrics: { orderBy: { date: "desc" }, take: 30 },
      },
    });
    if (!client) return NextResponse.json({ error: "Client not found" }, { status: 404 });
    return NextResponse.json(client);
  } catch (e) {
    console.error("Error fetching client:", e);
    return NextResponse.json({ error: "Failed to fetch client" }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { clientId } = await params;
  if (!(await canAccessClient(clientId, ctx))) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const allowedFields = [
      "businessName", "businessDescription", "industry", "targetAudience",
      "websiteUrl", "competitorWebsites", "marketingGoals", "primaryGoal",
      "targetMetrics", "budget",
    ] as const;
    const data: Record<string, unknown> = {};
    for (const key of allowedFields) {
      if (body[key] !== undefined) data[key] = body[key];
    }
    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
    }
    const updatedClient = await prisma.client.update({
      where: { id: clientId },
      data,
    });
    return NextResponse.json(updatedClient);
  } catch (e) {
    console.error("Error updating client:", e);
    return NextResponse.json({ error: "Failed to update client" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { clientId } = await params;
  if (!(await canAccessClient(clientId, ctx))) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  try {
    await prisma.client.delete({ where: { id: clientId } });
    return NextResponse.json({ message: "Client deleted successfully" });
  } catch (e) {
    console.error("Error deleting client:", e);
    return NextResponse.json({ error: "Failed to delete client" }, { status: 500 });
  }
}
