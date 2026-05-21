/**
 * Unified AI client that wraps Anthropic, OpenAI, and Google Gemini SDKs.
 * Provides an Anthropic-compatible interface so all existing route code
 * works without changes — just swap `new Anthropic({ apiKey })` with
 * `createAiClient(apiKey, provider)`.
 */
import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { normalizeGeminiModelId } from "@sabuji/shared";

export interface AiMessage {
  role: string;
  content: string;
}

export interface AiCreateParams {
  model: string;
  max_tokens: number;
  messages: AiMessage[];
  system?: string;
  temperature?: number;
}

export interface AiContentBlock {
  type: string;
  text?: string;
}

export interface AiResponse {
  content: AiContentBlock[];
}

export interface AiMessagesClient {
  create(params: AiCreateParams): Promise<AiResponse>;
}

export interface UnifiedAiClient {
  messages: AiMessagesClient;
}

const OPENAI_MODEL_MAP: Record<string, string> = {
  "claude-sonnet-4-6": "gpt-4o",
  "claude-sonnet-4-20250514": "gpt-4o",
  "claude-3-5-sonnet-20241022": "gpt-4o",
  "claude-3-haiku-20240307": "gpt-4o-mini",
  "claude-3-opus-20240229": "gpt-4o",
};

function mapModelToOpenAI(anthropicModel: string): string {
  return OPENAI_MODEL_MAP[anthropicModel] || "gpt-4o";
}

/** OpenAI chat completions may return string or structured content parts. */
function openAiMessageContentToString(content: unknown): string {
  if (typeof content === "string") return content;
  if (content == null) return "";
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object") {
          const p = part as { type?: string; text?: string };
          if (typeof p.text === "string") return p.text;
        }
        return "";
      })
      .join("");
  }
  return "";
}

const GEMINI_MODEL_MAP: Record<string, string> = {
  "claude-sonnet-4-6": "gemini-1.5-flash",
  "claude-sonnet-4-20250514": "gemini-1.5-flash",
  "claude-3-5-sonnet-20241022": "gemini-1.5-flash",
  "claude-3-haiku-20240307": "gemini-1.5-flash",
  "claude-3-opus-20240229": "gemini-1.5-pro",
  "gpt-4o": "gemini-1.5-flash",
  "gpt-4o-mini": "gemini-1.5-flash",
};

function mapModelToGemini(model: string): string {
  const mapped = GEMINI_MODEL_MAP[model] ?? model;
  return normalizeGeminiModelId(mapped);
}

class OpenAICompatClient implements UnifiedAiClient {
  private openai: OpenAI;
  private mapModel: (model: string) => string;

  constructor(
    apiKey: string,
    opts?: {
      baseURL?: string;
      mapModel?: (model: string) => string;
    }
  ) {
    this.openai = new OpenAI({
      apiKey,
      ...(opts?.baseURL ? { baseURL: opts.baseURL } : {}),
    });
    this.mapModel = opts?.mapModel ?? mapModelToOpenAI;
  }

  messages: AiMessagesClient = {
    create: async (params: AiCreateParams): Promise<AiResponse> => {
      const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [];

      if (params.system) {
        messages.push({ role: "system", content: params.system });
      }

      for (const msg of params.messages) {
        if (msg.role === "user") {
          messages.push({ role: "user", content: msg.content });
        } else if (msg.role === "assistant") {
          messages.push({ role: "assistant", content: msg.content });
        } else if (msg.role === "system") {
          messages.push({ role: "system", content: msg.content });
        }
      }

      const model = this.mapModel(params.model);

      const response = await this.openai.chat.completions.create({
        model,
        max_tokens: params.max_tokens,
        temperature: params.temperature ?? 0.7,
        messages,
      });

      const choice = response.choices[0];
      const text = openAiMessageContentToString(choice?.message?.content);

      return {
        content: [{ type: "text", text }],
      };
    },
  };
}

class GeminiCompatClient implements UnifiedAiClient {
  private genAI: GoogleGenerativeAI;

  constructor(apiKey: string) {
    this.genAI = new GoogleGenerativeAI(apiKey);
  }

  messages: AiMessagesClient = {
    create: async (params: AiCreateParams): Promise<AiResponse> => {
      const modelName = mapModelToGemini(params.model);
      const model = this.genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          maxOutputTokens: params.max_tokens,
          temperature: params.temperature ?? 0.7,
        },
        ...(params.system ? { systemInstruction: params.system } : {}),
      });

      const contents: { role: string; parts: { text: string }[] }[] = [];
      for (const msg of params.messages) {
        contents.push({
          role: msg.role === "assistant" ? "model" : "user",
          parts: [{ text: msg.content }],
        });
      }

      const result = await model.generateContent({ contents });
      const response = result.response;
      const text = response.text();

      return {
        content: [{ type: "text", text }],
      };
    },
  };
}

/**
 * Creates a unified AI client for any supported provider.
 * Supports: "anthropic" (default), "openai", "google"/"gemini", "groq", "deepseek".
 */
export function createAiClient(
  apiKey: string,
  provider?: string
): UnifiedAiClient {
  const p = provider?.toLowerCase();
  if (p === "openai") {
    return new OpenAICompatClient(apiKey);
  }
  if (p === "deepseek") {
    return new OpenAICompatClient(apiKey, {
      baseURL: "https://api.deepseek.com/v1",
      mapModel: (model) => model,
    });
  }
  if (p === "groq") {
    return new OpenAICompatClient(apiKey, {
      baseURL: "https://api.groq.com/openai/v1",
      // Groq models are already configured in API settings; don't remap.
      mapModel: (model) => model,
    });
  }
  if (p === "google" || p === "gemini") {
    return new GeminiCompatClient(apiKey);
  }
  return new Anthropic({ apiKey, timeout: 90_000 }) as unknown as UnifiedAiClient;
}
