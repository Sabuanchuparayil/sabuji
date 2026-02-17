import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(
  request: NextRequest,
  { params }: { params: { clientId: string } }
) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const client = await prisma.client.findFirst({
      where: {
        id: params.clientId,
        user: { email: session.user.email }
      }
    });

    if (!client) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    const discoveryData = await request.json();

    // Update client with discovery data
    const updatedClient = await prisma.client.update({
      where: { id: params.clientId },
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
