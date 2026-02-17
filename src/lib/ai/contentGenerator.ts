import Anthropic from '@anthropic-ai/sdk';

function getAnthropicClient(): Anthropic {
  const key = process.env.CLAUDE_API_KEY;
  if (!key) throw new Error('CLAUDE_API_KEY environment variable is not set');
  return new Anthropic({ apiKey: key });
}

function getAiModel(): string {
  return process.env.AI_MODEL || 'claude-sonnet-4-20250514';
}

export interface ContentRequest {
  platform: 'instagram' | 'facebook' | 'tiktok' | 'twitter' | 'linkedin';
  contentType: 'post' | 'carousel' | 'reel' | 'story' | 'article';
  contentTheme: string;
  businessDescription: string;
  targetAudience: string;
  tone: string;
  goal: 'engagement' | 'leads' | 'sales' | 'awareness';
  keyMessages?: string[];
}

export interface GeneratedContent {
  caption: string;
  hashtags: string[];
  cta: string;
  suggestedImagePrompt?: string;
  explanation: string;
  estimatedEngagement: number;
}

export async function generateContent(
  request: ContentRequest
): Promise<GeneratedContent> {
  const prompt = buildContentPrompt(request);

  try {
    const anthropic = getAnthropicClient();
    const response = await anthropic.messages.create({
      model: getAiModel(),
      max_tokens: 1500,
      messages: [{ role: 'user', content: prompt }],
    });

    if (!response.content || response.content.length === 0) {
      throw new Error('Empty response from AI service');
    }
    const responseText = response.content[0].type === 'text' ? response.content[0].text : '';
    
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Failed to parse content response');
    }

    let content: GeneratedContent;
    try {
      content = JSON.parse(jsonMatch[0]);
    } catch {
      throw new Error('AI response was not valid JSON');
    }
    return content;
  } catch (error) {
    console.error('Content generation error:', error);
    throw error;
  }
}

function buildContentPrompt(request: ContentRequest): string {
  const platformGuidelines = getPlatformGuidelines(request.platform);
  const captionLength = getRecommendedCaptionLength(request.platform);

  return `You are an expert ${request.platform} content creator.

BUSINESS:
${request.businessDescription}

AUDIENCE:
${request.targetAudience}

CONTENT:
- Theme: ${request.contentTheme}
- Type: ${request.contentType}
- Tone: ${request.tone}
- Goal: ${request.goal}
- Key Messages: ${request.keyMessages?.join(', ') || 'N/A'}

PLATFORM GUIDELINES:
${platformGuidelines}

Create ${request.contentType} for ${request.platform}. Return ONLY valid JSON:

{
  "caption": "Engaging caption (${captionLength})",
  "hashtags": ["tag1", "tag2", "tag3", "tag4", "tag5"],
  "cta": "Clear call-to-action",
  "suggestedImagePrompt": "Image description (if needed)",
  "explanation": "Why this works",
  "estimatedEngagement": 85
}

Return ONLY JSON.`;
}

function getPlatformGuidelines(platform: string): string {
  const guidelines: Record<string, string> = {
    instagram: `
- Short, punchy captions (100-150 chars optimal)
- Use 5-8 relevant hashtags
- Emojis work well (2-4 strategically placed)
- Best times: Tue-Thu, 9-11 AM or 6-9 PM
- Reels get 67% more engagement
- Stories for daily engagement`,

    facebook: `
- Longer-form content (200-500 chars)
- 3-5 hashtags maximum
- Video content gets highest engagement
- Best times: Wed-Fri, 1-3 PM
- Encourage shares and comments
- Include clear CTA`,

    tiktok: `
- Hook in first 3 seconds
- Use trending sounds and effects
- 5-15 second optimal length
- 8-12 hashtags (mix trending + niche)
- Behind-the-scenes content performs well
- Consistency > perfection`,

    twitter: `
- Concise and punchy (280 chars limit)
- Use threads for longer content
- 2-3 hashtags max
- Engagement through replies matters
- Trends and current events work well`,

    linkedin: `
- Professional tone
- 200-400 character sweet spot
- Share insights and knowledge
- Personal stories connect better
- 2-3 hashtags OK
- Focus on value and thought leadership`
  };

  return guidelines[platform] || guidelines.instagram;
}

function getRecommendedCaptionLength(platform: string): string {
  const lengths: Record<string, string> = {
    instagram: '100-150 chars',
    facebook: '200-500 chars',
    tiktok: '50-100 chars max',
    twitter: '280 chars max',
    linkedin: '200-400 chars'
  };

  return lengths[platform] || '100-150 chars';
}

export async function generateContentBatch(
  requests: ContentRequest[]
): Promise<GeneratedContent[]> {
  const results: GeneratedContent[] = [];

  for (const request of requests) {
    try {
      const content = await generateContent(request);
      results.push(content);
      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (error) {
      console.error(`Failed to generate content:`, error);
    }
  }

  return results;
}
