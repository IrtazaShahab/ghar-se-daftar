import { z } from "zod";

/**
 * Request rules for POST /api/chat. Pure, so the route and its tests share them.
 * The browser sends the visible conversation; only the latest turns are
 * forwarded to the model, and every turn is length-checked.
 */

export const CHAT_LIMITS = {
  /** Characters in one customer message. */
  userMessageChars: 1000,
  /** Earlier assistant replies are clipped to this when sent back. */
  assistantMessageChars: 3000,
  /** Turns forwarded to the model (the latest message included). */
  historyTurns: 12,
  /** Turns accepted in one request body before it is rejected outright. */
  maxTurnsAccepted: 60,
  /** Request body size. */
  maxBodyBytes: 64 * 1024
} as const;

export type ChatTurn = { role: "user" | "assistant"; content: string };

const requestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(20_000)
      })
    )
    .min(1)
    .max(CHAT_LIMITS.maxTurnsAccepted)
});

export type ParsedChatRequest = { ok: true; turns: ChatTurn[] } | { ok: false; error: string };

export function parseChatRequest(body: unknown): ParsedChatRequest {
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return { ok: false, error: "Invalid request." };

  const messages = parsed.data.messages.map((message) => ({ role: message.role, content: message.content.trim() }));
  const latest = messages[messages.length - 1];
  if (latest.role !== "user") return { ok: false, error: "Invalid request." };
  if (!latest.content) return { ok: false, error: "Please type a message." };
  if (latest.content.length > CHAT_LIMITS.userMessageChars) {
    return { ok: false, error: `Please keep your message under ${CHAT_LIMITS.userMessageChars} characters.` };
  }

  const history = messages
    .slice(0, -1)
    .filter((message) => message.content)
    .map((message) => ({
      role: message.role,
      content: message.content.slice(0, message.role === "user" ? CHAT_LIMITS.userMessageChars : CHAT_LIMITS.assistantMessageChars)
    }));

  return { ok: true, turns: normalizeTurns([...history, latest].slice(-CHAT_LIMITS.historyTurns)) };
}

/**
 * Gemini expects the conversation to start with the user and alternate roles:
 * drop leading assistant turns and merge back-to-back turns from the same side.
 */
export function normalizeTurns(turns: ChatTurn[]): ChatTurn[] {
  const result: ChatTurn[] = [];
  for (const turn of turns) {
    if (result.length === 0 && turn.role !== "user") continue;
    const previous = result[result.length - 1];
    if (previous && previous.role === turn.role) previous.content = `${previous.content}\n\n${turn.content}`;
    else result.push({ ...turn });
  }
  return result;
}
