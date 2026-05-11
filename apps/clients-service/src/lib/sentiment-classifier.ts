import type { AiAction } from "@sabuji/shared";
import { runWithAiFallback, AiConfigError } from "./ai";

const POSITIVE_WORDS = new Set([
  "great",
  "excellent",
  "love",
  "amazing",
  "best",
  "fantastic",
  "wonderful",
  "happy",
  "recommend",
  "impressed",
  "outstanding",
  "perfect",
]);

const NEGATIVE_WORDS = new Set([
  "terrible",
  "worst",
  "hate",
  "awful",
  "bad",
  "horrible",
  "disappointed",
  "scam",
  "fraud",
  "broken",
  "useless",
  "fail",
  "disaster",
  "crisis",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** Simple lexicon-based sentiment in [-1, 1]. */
export function classifySentimentKeywords(text: string): { sentiment: string; sentimentScore: number } {
  const tokens = tokenize(text);
  let pos = 0;
  let neg = 0;
  for (const t of tokens) {
    if (POSITIVE_WORDS.has(t)) pos++;
    if (NEGATIVE_WORDS.has(t)) neg++;
  }
  const total = pos + neg;
  if (total === 0) {
    return { sentiment: "neutral", sentimentScore: 0 };
  }
  const raw = (pos - neg) / total;
  const sentimentScore = Math.max(-1, Math.min(1, raw));
  const sentiment =
    sentimentScore > 0.15 ? "positive" : sentimentScore < -0.15 ? "negative" : "neutral";
  return { sentiment, sentimentScore };
}

function extractAiText(response: { content?: Array<{ type?: string; text?: string }> }): string {
  const block = response.content?.[0];
  return block?.type === "text" ? (block.text ?? "") : "";
}

type MentionIn = { title?: string; snippet: string };

/**
 * Batch AI sentiment (max 20 per call). Returns JSON array of { index, sentiment, score }.
 */
export async function classifySentimentAI(
  mentions: MentionIn[],
  agencyId: string | null
): Promise<Array<{ sentiment: string; sentimentScore: number }>> {
  const batch = mentions.slice(0, 20);
  if (batch.length === 0) return [];

  const lines = batch.map((m, i) => {
    const title = (m.title ?? "").slice(0, 500);
    const snippet = (m.snippet ?? "").slice(0, 1500);
    return `[${i}] title: ${title}\n    snippet: ${snippet}`;
  });

  const systemPrompt = `You classify social/news mention sentiment. For each item, respond with ONLY a JSON array (no markdown) of objects: {"index": number, "sentiment": "positive"|"neutral"|"negative", "score": number} where score is -1 (very negative) to 1 (very positive). One object per input line, same order as indices 0..${batch.length - 1}.`;

  const userPrompt = `Classify sentiment for each mention:\n${lines.join("\n\n")}`;

  const action: AiAction = "trend_analysis";

  type SentimentRow = { index?: number; sentiment?: string; score?: number };
  const parsed: SentimentRow[] = await runWithAiFallback(agencyId, action, async ({ client, model }) => {
    const response = await client.messages.create({
      model,
      max_tokens: 2000,
      messages: [{ role: "user", content: `${systemPrompt}\n\n${userPrompt}` }],
    });
    const text = extractAiText(response as { content?: Array<{ type?: string; text?: string }> });
    const m = text.match(/\[[\s\S]*\]/);
    if (!m) throw new Error("No JSON array in AI sentiment response");
    const arr = JSON.parse(m[0]) as SentimentRow[];
    return arr;
  });

  const out: Array<{ sentiment: string; sentimentScore: number }> = [];
  for (let i = 0; i < batch.length; i++) {
    const row = parsed.find((p: SentimentRow) => p.index === i) ?? parsed[i];
    let sentiment = String(row?.sentiment ?? "neutral").toLowerCase();
    if (sentiment !== "positive" && sentiment !== "negative" && sentiment !== "neutral") {
      sentiment = "neutral";
    }
    let score = typeof row?.score === "number" && Number.isFinite(row.score) ? row.score : 0;
    score = Math.max(-1, Math.min(1, score));
    out.push({ sentiment, sentimentScore: score });
  }
  return out;
}

/**
 * Classify mentions: tries AI in batches of 20, then falls back to keyword classifier per mention.
 */
export async function classifySentiment(
  mentions: Array<{ title?: string; snippet: string }>,
  agencyId: string | null = null
): Promise<Array<{ sentiment: string; sentimentScore: number }>> {
  if (mentions.length === 0) return [];

  const results: Array<{ sentiment: string; sentimentScore: number }> = [];

  for (let offset = 0; offset < mentions.length; offset += 20) {
    const slice = mentions.slice(offset, offset + 20);
    try {
      const ai = await classifySentimentAI(slice, agencyId);
      for (let j = 0; j < slice.length; j++) {
        const r = ai[j];
        if (r) {
          results.push(r);
        } else {
          const text = `${slice[j].title ?? ""} ${slice[j].snippet}`;
          results.push(classifySentimentKeywords(text));
        }
      }
    } catch (e) {
      if (!(e instanceof AiConfigError)) {
        console.warn("[classifySentiment] AI failed, using keyword fallback:", e instanceof Error ? e.message : e);
      }
      for (let j = 0; j < slice.length; j++) {
        const text = `${slice[j].title ?? ""} ${slice[j].snippet}`;
        results.push(classifySentimentKeywords(text));
      }
    }
  }

  return results;
}
