import { ApiError, GoogleGenAI, Type } from "@google/genai";
import type { ChatTurn } from "./chat-request";

/**
 * Server-side Gemini access through Google's official SDK. Server code only:
 * GEMINI_API_KEY must never get a NEXT_PUBLIC_ prefix or reach the browser.
 *
 * Environment:
 *   GEMINI_API_KEY       required (Google AI Studio key)
 *   GEMINI_MODEL         optional, defaults to DEFAULT_GEMINI_MODEL
 *   GEMINI_API_BASE_URL  optional, e.g. an API gateway; leave unset normally
 */

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

/** Whole request budget, so a slow model can't hold a chat request open. */
const REQUEST_TIMEOUT_MS = 20_000;

export type AssistantErrorCode =
  | "not_configured" // no key, or the key was rejected
  | "timeout"
  | "rate_limited" // Gemini quota / 429
  | "model_unavailable" // GEMINI_MODEL is wrong or retired
  | "blocked" // safety filters stopped the prompt or answer
  | "empty" // the model returned no text
  | "upstream"; // any other Gemini or network failure

export class AssistantError extends Error {
  constructor(
    readonly code: AssistantErrorCode,
    readonly status?: number
  ) {
    super(`Assistant error: ${code}${status ? ` (${status})` : ""}`);
    this.name = "AssistantError";
  }
}

export function getGeminiSettings() {
  return {
    apiKey: process.env.GEMINI_API_KEY?.trim() || null,
    model: process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
    baseUrl: process.env.GEMINI_API_BASE_URL?.trim() || undefined
  };
}

let cachedClient: { key: string; baseUrl?: string; client: GoogleGenAI } | null = null;

function getClient(apiKey: string, baseUrl?: string) {
  if (!cachedClient || cachedClient.key !== apiKey || cachedClient.baseUrl !== baseUrl) {
    cachedClient = {
      key: apiKey,
      baseUrl,
      // No retryOptions: the SDK then makes a single attempt, and the chat UI offers "Try again".
      client: new GoogleGenAI({ apiKey, httpOptions: { timeout: REQUEST_TIMEOUT_MS, ...(baseUrl ? { baseUrl } : {}) } })
    };
  }
  return cachedClient.client;
}

const BLOCKED_FINISH_REASONS = new Set(["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION", "IMAGE_SAFETY"]);

/** Maps SDK, HTTP and abort errors to a small set of codes the route turns into friendly messages. */
export function toAssistantError(error: unknown, timedOut = false): AssistantError {
  if (error instanceof AssistantError) return error;
  if (timedOut) return new AssistantError("timeout");
  if (error instanceof ApiError) {
    const message = error.message ?? "";
    if (error.status === 429) return new AssistantError("rate_limited", 429);
    if (error.status === 401 || error.status === 403) return new AssistantError("not_configured", error.status);
    if (error.status === 400 && /api[ _-]?key/i.test(message)) return new AssistantError("not_configured", 400);
    if (error.status === 404 || (error.status === 400 && /model/i.test(message))) return new AssistantError("model_unavailable", error.status);
    if (error.status === 504 || error.status === 408) return new AssistantError("timeout", error.status);
    return new AssistantError("upstream", error.status);
  }
  if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) return new AssistantError("timeout");
  return new AssistantError("upstream");
}

/**
 * One assistant reply for the conversation. `turns` must start with the user
 * and alternate (see normalizeTurns). Throws AssistantError.
 */
export async function generateAssistantReply({
  systemInstruction,
  turns,
  signal
}: {
  systemInstruction: string;
  turns: ChatTurn[];
  /** Aborts the Gemini call when the customer goes away. */
  signal?: AbortSignal;
}): Promise<{ reply: string } | { orderLookup: unknown }> {
  const { apiKey, model, baseUrl } = getGeminiSettings();
  if (!apiKey) throw new AssistantError("not_configured");

  const deadline = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const abortSignal = signal ? AbortSignal.any([signal, deadline]) : deadline;

  let response;
  try {
    response = await getClient(apiKey, baseUrl).models.generateContent({
      model,
      contents: turns.map((turn) => ({ role: turn.role === "assistant" ? "model" : "user", parts: [{ text: turn.content }] })),
      config: {
        systemInstruction,
        tools: [{
          functionDeclarations: [{
            name: "track_customer_order",
            description: "Use for the customer's own order status, acceptance, preparation, delivery or payment status. Omit orderNumber only if the customer means their latest order and gave no reference.",
            parameters: {
              type: Type.OBJECT,
              properties: {
                orderNumber: { type: Type.STRING, description: "Exact order reference explicitly supplied by the customer." },
                language: { type: Type.STRING, enum: ["en", "roman-urdu", "ur"], description: "Language and script of the latest customer message." }
              },
              required: ["language"]
            }
          }]
        }],
        // Generous ceiling (models that "think" spend part of it); the prompt keeps answers short.
        maxOutputTokens: 2048,
        abortSignal
      }
    });
  } catch (error) {
    throw toAssistantError(error, deadline.aborted);
  }

  const finishReason = response.candidates?.[0]?.finishReason;
  const blocked = Boolean(response.promptFeedback?.blockReason) || (finishReason ? BLOCKED_FINISH_REASONS.has(finishReason) : false);
  if (blocked) throw new AssistantError("blocked");

  const calls = response.functionCalls ?? [];
  if (calls.length) {
    if (calls.length !== 1 || calls[0].name !== "track_customer_order") throw new AssistantError("upstream");
    return { orderLookup: calls[0].args };
  }

  const text = response.text?.trim();
  if (!text) throw new AssistantError("empty");
  return { reply: text };
}
