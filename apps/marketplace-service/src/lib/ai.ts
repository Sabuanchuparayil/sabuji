export async function getAiConfig(): Promise<{ apiKey: string; model: string }> {
  const apiKey = process.env.CLAUDE_API_KEY?.trim();
  if (!apiKey) throw new Error("CLAUDE_API_KEY not configured");
  return { apiKey, model: process.env.AI_MODEL ?? "claude-haiku-4-5-20250401" };
}
