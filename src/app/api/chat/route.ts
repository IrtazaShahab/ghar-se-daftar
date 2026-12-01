import { NextResponse } from "next/server";
import { CHAT_LIMITS, parseChatRequest } from "@/lib/ai/chat-request";
import { AssistantError, generateAssistantReply, getGeminiSettings, toAssistantError, type AssistantErrorCode } from "@/lib/ai/gemini";
import { getAssistantKnowledge } from "@/lib/ai/knowledge";
import { resolveOrderLookup } from "@/lib/ai/order-lookup";
import { buildSystemPrompt } from "@/lib/ai/prompts";
import { consumeRateLimits, createRateLimiter } from "@/lib/ai/rate-limit";

/**
 * Public menu and support, with session-scoped order tracking.
 *
 * Request:  { messages: [{ role: "user" | "assistant", content: string }, ...] }
 * Response: { reply: string } or { error: string, code?: string }
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Per warm instance; see lib/ai/rate-limit.ts.
const perMinute = createRateLimiter({ limit: 8, windowMs: 60_000 });
const perHour = createRateLimiter({ limit: 60, windowMs: 60 * 60_000 });
const instanceWide = createRateLimiter({ limit: 120, windowMs: 60_000, maxKeys: 1 });

const WHATSAPP_HINT = "You can also message us on WhatsApp.";

const ERRORS: Record<Exclude<AssistantErrorCode, "blocked" | "empty">, { status: number; message: string }> = {
  not_configured: { status: 503, message: `The assistant isn't available right now. ${WHATSAPP_HINT}` },
  timeout: { status: 504, message: "That took too long. Please try again." },
  rate_limited: { status: 503, message: `The assistant is busy right now. Please try again in a minute. ${WHATSAPP_HINT}` },
  model_unavailable: { status: 503, message: `The assistant isn't available right now. ${WHATSAPP_HINT}` },
  upstream: { status: 502, message: `The assistant ran into a problem. Please try again. ${WHATSAPP_HINT}` }
};

/** Shown as a normal reply: the model gave nothing usable. */
const SOFT_REPLIES = {
  blocked: "Sorry, I can't help with that. I can answer questions about our menu, prices, delivery and how to order.",
  empty: "Sorry, I couldn't find an answer to that. Could you ask in a different way? You can also message us on WhatsApp."
} as const;

function json(body: Record<string, unknown>, status = 200, headers: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

function clientIp(request: Request) {
  // Set by Vercel's edge (and most proxies); the first entry is the client.
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "unknown";
}

/** Browsers always send Origin on a cross-site POST; refuse other sites calling this endpoint. */
function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

let warnedNotConfigured = false;

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return json({ error: "Forbidden." }, 403);
  if (Number(request.headers.get("content-length") ?? 0) > CHAT_LIMITS.maxBodyBytes) return json({ error: "That message is too long." }, 413);

  let body: unknown;
  try {
    const reader = request.body?.getReader();
    if (!reader) return json({ error: "Invalid request." }, 400);
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let bytes = 0;
    let raw = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > CHAT_LIMITS.maxBodyBytes) {
        void reader.cancel().catch(() => {});
        return json({ error: "That message is too long." }, 413);
      }
      raw += decoder.decode(value, { stream: true });
    }
    body = JSON.parse(raw + decoder.decode());
  } catch {
    return json({ error: "Invalid request." }, 400);
  }

  const parsed = parseChatRequest(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);

  const ip = clientIp(request);
  const limit = consumeRateLimits([
    [perMinute, ip],
    [perHour, ip],
    [instanceWide, "all"]
  ]);
  if (!limit.ok) {
    return json({ error: "You're sending messages quickly. Please wait a moment and try again.", code: "too_many_requests" }, 429, {
      "Retry-After": String(limit.retryAfterSeconds)
    });
  }

  // Answer "not configured" before doing any database work.
  if (!getGeminiSettings().apiKey) {
    if (!warnedNotConfigured) {
      console.error("Chat assistant: GEMINI_API_KEY is not set");
      warnedNotConfigured = true;
    }
    return json({ error: ERRORS.not_configured.message, code: "not_configured" }, ERRORS.not_configured.status);
  }

  try {
    const knowledge = await getAssistantKnowledge();
    const result = await generateAssistantReply({ systemInstruction: buildSystemPrompt(knowledge), turns: parsed.turns, signal: request.signal });
    if ("orderLookup" in result) {
      const reply = await resolveOrderLookup(result.orderLookup, parsed.turns);
      return json({ reply, private: true });
    }
    return json({ reply: result.reply.slice(0, 4000) });
  } catch (error) {
    const failure = error instanceof AssistantError ? error : toAssistantError(error);
    // Codes only: never log the conversation.
    console.error(`Chat assistant: ${failure.code}${failure.status ? ` (HTTP ${failure.status})` : ""}${failure.code === "model_unavailable" ? "; check GEMINI_MODEL" : ""}`);
    if (failure.code === "blocked" || failure.code === "empty") return json({ reply: SOFT_REPLIES[failure.code] });
    const { status, message } = ERRORS[failure.code];
    return json({ error: message, code: failure.code }, status);
  }
}
