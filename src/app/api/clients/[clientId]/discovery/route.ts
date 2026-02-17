import { getTenantContext, canAccessClient } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  try {
    const ctx = await getTenantContext();
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { clientId } = await params;
    if (!(await canAccessClient(clientId, ctx))) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }

    const client = await prisma.client.findFirst({ where: { id: clientId } });
    if (!client) return NextResponse.json({ error: "Client not found" }, { status: 404 });

    const discoveryData = await request.json();

    const updatedClient = await prisma.client.update({
      where: { id: clientId },
      data: {
        businessName: discoveryData.businessName || client.businessName,
        businessDescription: discoveryData.businessDescription || client.businessDescription,
        industry: discoveryData.industry || client.industry,
        targetAudience: discoveryData.targetAudience || client.targetAudience,
        competitorWebsites: discoveryData.competitors || client.competitorWebsites,
        marketingGoals: discoveryData.goals || client.marketingGoals,
        budget: discoveryData.budget ? { monthly: discoveryData.budget } : client.budget,
      }
    });

    return NextResponse.json(updatedClient, { status: 200 });
  } catch (error) {
    console.error('Discovery save error:', error);
    return NextResponse.json(
      { error: 'Failed to save discovery data' },
      { status: 500 }
    );
  }
}
