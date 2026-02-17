import { getTenantContext, canAccessClient, checkAgencyCredits, deductAgencyCredits } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import Anthropic from '@anthropic-ai/sdk';
import { NextRequest, NextResponse } from 'next/server';

function getAnthropicClient(): Anthropic {
  const key = process.env.CLAUDE_API_KEY;
  if (!key) throw new Error('CLAUDE_API_KEY environment variable is not set');
  return new Anthropic({ apiKey: key });
}

function getAiModel(): string {
  return process.env.AI_MODEL || 'claude-sonnet-4-20250514';
}

interface StrategyRequest {
  businessName: string;
  businessDescription: string;
  industry: string;
  targetAudience: string;
  competitors: string[];
  goals: string[];
  budget: number;
  platforms: string[];
  tone: string;
  painPoints: string[];
}

interface StrategyResponse {
  strategyTitle: string;
  executiveSummary: string;
  competitorAnalysis: string;
  targetAudienceProfile: string;
  contentThemes: string[];
  keyMessages: string[];
  platformStrategies: Record<string, unknown>;
  budgetAllocation: Record<string, unknown>;
  expectedResults: Record<string, unknown>;
  implementationTimeline: string;
  keyMilestones: string[];
}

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

    const creditCheck = await checkAgencyCredits(ctx, 1);
    if (!creditCheck.allowed) {
      return NextResponse.json({ error: creditCheck.reason ?? "Insufficient credits" }, { status: 402 });
    }

    const body = await request.json().catch(() => ({})) as Partial<StrategyRequest>;
    const budgetObj = client.budget && typeof client.budget === 'object' ? (client.budget as { monthly?: number }) : {};
    const strategyData: StrategyRequest = {
      businessName: body.businessName ?? client.businessName,
      businessDescription: body.businessDescription ?? client.businessDescription,
      industry: body.industry ?? client.industry,
      targetAudience: body.targetAudience ?? client.targetAudience,
      competitors: body.competitors ?? client.competitorWebsites ?? [],
      goals: body.goals ?? client.marketingGoals ?? [],
      budget: body.budget ?? budgetObj.monthly ?? 0,
      platforms: body.platforms ?? [],
      tone: body.tone ?? 'professional',
      painPoints: body.painPoints ?? [],
    };

    const prompt = buildStrategyPrompt(strategyData);

    const anthropic = getAnthropicClient();
    const response = await anthropic.messages.create({
      model: getAiModel(),
      max_tokens: 4000,
      messages: [{ role: 'user', content: prompt }],
    });

    if (!response.content || response.content.length === 0) {
      throw new Error('Empty response from AI service');
    }
    const responseText = response.content[0].type === 'text' ? response.content[0].text : '';

    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Failed to parse strategy response');
    }

    let strategy: StrategyResponse;
    try {
      strategy = JSON.parse(jsonMatch[0]);
    } catch {
      throw new Error('AI response was not valid JSON');
    }

    const savedStrategy = await prisma.marketingStrategy.upsert({
      where: { clientId },
      update: {
        strategyTitle: strategy.strategyTitle,
        executiveSummary: strategy.executiveSummary,
        competitorAnalysis: strategy.competitorAnalysis,
        targetAudienceProfile: strategy.targetAudienceProfile,
        contentThemes: strategy.contentThemes,
        keyMessages: strategy.keyMessages,
        platformStrategies: strategy.platformStrategies,
        budgetAllocation: strategy.budgetAllocation,
        expectedResults: strategy.expectedResults,
        implementationTimeline: strategy.implementationTimeline,
        keyMilestones: strategy.keyMilestones,
      },
      create: {
        clientId,
        strategyTitle: strategy.strategyTitle,
        executiveSummary: strategy.executiveSummary,
        competitorAnalysis: strategy.competitorAnalysis,
        targetAudienceProfile: strategy.targetAudienceProfile,
        contentThemes: strategy.contentThemes,
        keyMessages: strategy.keyMessages,
        platformStrategies: strategy.platformStrategies,
        budgetAllocation: strategy.budgetAllocation,
        expectedResults: strategy.expectedResults,
        implementationTimeline: strategy.implementationTimeline,
        keyMilestones: strategy.keyMilestones,
      },
    });

    await generatePredictions(clientId, savedStrategy.id, strategyData);
    if (ctx.agencyId) await deductAgencyCredits(ctx.agencyId, 1);

    return NextResponse.json(savedStrategy, { status: 201 });
  } catch (error) {
    console.error('Strategy generation error:', error);
    return NextResponse.json(
      { error: 'Failed to generate strategy' },
      { status: 500 }
    );
  }
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  try {
    const ctx = await getTenantContext();
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { clientId } = await params;
    if (!(await canAccessClient(clientId, ctx))) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }

    const strategy = await prisma.marketingStrategy.findUnique({
      where: { clientId },
      include: { predictions: true },
    });

    if (!strategy) {
      return NextResponse.json({ error: 'Strategy not found' }, { status: 404 });
    }

    return NextResponse.json(strategy);
  } catch (error) {
    console.error('Error fetching strategy:', error);
    return NextResponse.json(
      { error: 'Failed to fetch strategy' },
      { status: 500 }
    );
  }
}

function buildStrategyPrompt(data: StrategyRequest): string {
  return `You are an expert digital marketing strategist with 15+ years of experience.

BUSINESS CONTEXT:
- Company: ${data.businessName}
- Description: ${data.businessDescription}
- Industry: ${data.industry}
- Tone: ${data.tone}

TARGET AUDIENCE:
${data.targetAudience}

PRIMARY GOALS:
${data.goals.join(', ')}

BUDGET:
Monthly marketing budget: $${data.budget}

PLATFORMS:
${data.platforms.join(', ')}

COMPETITORS:
${data.competitors.join(', ')}

PAIN POINTS:
${data.painPoints.join(', ')}

Your task is to generate a comprehensive, actionable marketing strategy. Return ONLY a valid JSON object with this exact structure:

{
  "strategyTitle": "A compelling title for this strategy",
  "executiveSummary": "A 150-200 word executive summary",
  "targetAudienceProfile": "Detailed persona breakdown (200+ words)",
  "competitorAnalysis": "How to differentiate (200+ words)",
  "contentThemes": ["theme1", "theme2", "theme3", "theme4", "theme5"],
  "keyMessages": ["message1", "message2", "message3"],
  "platformStrategies": {
    "instagram": {
      "tactics": ["tactic1", "tactic2", "tactic3"],
      "contentTypes": ["reels", "carousel", "stories"],
      "frequency": "5-7 posts per week",
      "bestTimes": "Tuesday-Thursday, 9-11 AM"
    },
    "facebook": {
      "tactics": ["tactic1", "tactic2"],
      "contentTypes": ["video", "engagement posts"],
      "frequency": "3-4 posts per week"
    },
    "tiktok": {
      "tactics": ["tactic1", "tactic2", "tactic3"],
      "contentTypes": ["trending sounds", "educational", "behind-the-scenes"],
      "frequency": "4-6 posts per week"
    }
  },
  "budgetAllocation": {
    "organic": { "percentage": 40 },
    "paid": {
      "percentage": 60,
      "facebook": 25,
      "instagram": 25,
      "google": 40,
      "tiktok": 10
    }
  },
  "expectedResults": {
    "month_1": {
      "reach": 50000,
      "engagement": 2500,
      "conversions": 50
    },
    "month_3": {
      "reach": 150000,
      "engagement": 9000,
      "conversions": 300
    }
  },
  "implementationTimeline": "Detailed 90-day plan",
  "keyMilestones": ["Milestone 1", "Milestone 2", "Milestone 3", "Milestone 4"]
}

Return ONLY valid JSON.`;
}

async function generatePredictions(
  clientId: string,
  strategyId: string,
  data: StrategyRequest
): Promise<void> {
  const prompt = `Based on this marketing strategy for a ${data.industry} business with a $${data.budget}/month budget on ${data.platforms.join(', ')}, generate realistic predictions.

Return JSON:
{
  "predictions": [
    {"type": "reach", "timeframe": "week_1", "value": 15000, "confidence": 80},
    {"type": "engagement", "timeframe": "week_1", "value": 750, "confidence": 75},
    {"type": "conversions", "timeframe": "month_1", "value": 50, "confidence": 70}
  ]
}`;

  try {
    const anthropic = getAnthropicClient();
    const response = await anthropic.messages.create({
      model: getAiModel(),
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }],
    });

    if (!response.content || response.content.length === 0) return;
    const responseText = response.content[0].type === 'text' ? response.content[0].text : '';
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);

    if (!jsonMatch) return;

    let predictionsData: { predictions?: Array<{ type: string; timeframe: string; value: number; confidence: number }> };
    try {
      predictionsData = JSON.parse(jsonMatch[0]);
    } catch {
      return;
    }

    if (predictionsData.predictions && Array.isArray(predictionsData.predictions)) {
      for (const pred of predictionsData.predictions) {
        await prisma.prediction.create({
          data: {
            strategyId,
            predictionType: pred.type,
            timeframe: pred.timeframe,
            predictedValue: pred.value,
            confidence: pred.confidence,
            methodology: 'AI-generated based on industry benchmarks',
          },
        });
      }
    }
  } catch (error) {
    console.error('Error generating predictions:', error);
  }
}
