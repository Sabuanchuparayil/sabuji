import { DEFAULT_GEMINI_API_MODEL, normalizeGeminiModelId } from "@sabuji/shared";

/**
 * Test an AI provider connection with a minimal API ping.
 * Shared between admin and agency routes.
 */
export async function testProviderConnection(
  provider: string,
  apiKey: string,
  model: string
): Promise<{ status: "ok" } | { status: "error"; message: string }> {
  const p = provider.toLowerCase();
  const modelHint = (model ?? "").toLowerCase();
  try {
    if (p === "unsplash" || (p === "custom" && modelHint.includes("unsplash"))) {
      const res = await fetch(`https://api.unsplash.com/photos/random?client_id=${encodeURIComponent(apiKey)}`, {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) {
        const t = await res.text();
        const msg = t.length > 200 ? t.slice(0, 200) + "…" : t;
        return { status: "error", message: `${res.status} ${res.statusText}: ${msg}` };
      }
      return { status: "ok" };
    }
    if (p === "google" || p === "gemini") {
      const modelId = normalizeGeminiModelId(model?.trim() ? model : DEFAULT_GEMINI_API_MODEL);
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: "Reply with exactly: OK" }] }],
          generationConfig: { maxOutputTokens: 10 },
        }),
      });
      if (!res.ok) {
        const t = await res.text();
        const msg = t.length > 200 ? t.slice(0, 200) + "…" : t;
        return { status: "error", message: `${res.status} ${res.statusText}: ${msg}` };
      }
      return { status: "ok" };
    }
    if (p === "groq") {
      const modelId = model && model.length > 0 ? model : "llama-3.3-70b-versatile";
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: modelId,
          messages: [{ role: "user", content: "Reply with exactly: OK" }],
          max_tokens: 5,
        }),
      });
      if (!res.ok) {
        const t = await res.text();
        const msg = t.length > 200 ? t.slice(0, 200) + "…" : t;
        return { status: "error", message: `${res.status} ${res.statusText}: ${msg}` };
      }
      return { status: "ok" };
    }
    if (p === "anthropic") {
      const modelId = model && model.length > 0 ? model : "claude-sonnet-4-6";
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: modelId,
          max_tokens: 5,
          messages: [{ role: "user", content: "Reply with exactly: OK" }],
        }),
      });
      if (!res.ok) {
        const t = await res.text();
        const msg = t.length > 200 ? t.slice(0, 200) + "…" : t;
        return { status: "error", message: `${res.status} ${res.statusText}: ${msg}` };
      }
      return { status: "ok" };
    }
    if (p === "openai") {
      const modelId = model && model.length > 0 ? model : "gpt-4o-mini";
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: modelId,
          messages: [{ role: "user", content: "Reply with exactly: OK" }],
          max_tokens: 5,
        }),
      });
      if (!res.ok) {
        const t = await res.text();
        const msg = t.length > 200 ? t.slice(0, 200) + "…" : t;
        return { status: "error", message: `${res.status} ${res.statusText}: ${msg}` };
      }
      return { status: "ok" };
    }
    if (p === "fal") {
      const res = await fetch("https://rest.alpha.fal.ai/models?limit=1", {
        headers: { Authorization: `Key ${apiKey}` },
      });
      if (!res.ok) {
        const t = await res.text();
        const msg = t.length > 200 ? t.slice(0, 200) + "…" : t;
        return { status: "error", message: `${res.status} ${res.statusText}: ${msg}` };
      }
      return { status: "ok" };
    }
    if (p === "meta") {
      const res = await fetch("https://api.meta.ai/v1/models", {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (!res.ok) {
        const t = await res.text();
        const msg = t.length > 200 ? t.slice(0, 200) + "…" : t;
        return { status: "error", message: `${res.status} ${res.statusText}: ${msg}` };
      }
      return { status: "ok" };
    }
    if (p === "deepseek") {
      const modelId = model && model.length > 0 ? model : "deepseek-chat";
      const res = await fetch("https://api.deepseek.com/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: modelId,
          messages: [{ role: "user", content: "Reply with exactly: OK" }],
          max_tokens: 5,
        }),
      });
      if (!res.ok) {
        const t = await res.text();
        const msg = t.length > 200 ? t.slice(0, 200) + "…" : t;
        return { status: "error", message: `${res.status} ${res.statusText}: ${msg}` };
      }
      return { status: "ok" };
    }
    return { status: "error", message: `Unknown provider: ${provider}` };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return { status: "error", message: message.length > 200 ? message.slice(0, 200) + "…" : message };
  }
}
