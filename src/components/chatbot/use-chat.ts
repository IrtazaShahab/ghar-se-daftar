"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { NAV_SESSION_CHANGED } from "@/lib/auth/nav-session";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** A failed reply: shown with "Try again", never sent back to the model. */
  error?: boolean;
  /** A session-scoped reply, excluded from requests sent back to Gemini. */
  private?: boolean;
};

/** Turns sent with each request; the server keeps the last 12 of them. */
const MAX_SENT = 12;
const CLIENT_TIMEOUT_MS = 35_000;
export const MAX_MESSAGE_CHARS = 1000;

let counter = 0;
function nextId() {
  counter += 1;
  return `${Date.now().toString(36)}-${counter}`;
}

/** Conversation state stays in memory for the lifetime of the widget. */
export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      window.sessionStorage.removeItem("gsd-assistant-chat-v1");
    } catch {
      // Storage may be disabled.
    }
  }, []);
  useEffect(() => () => controllerRef.current?.abort(), []);

  const request = useCallback(async (history: ChatMessage[]) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const timer = window.setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
    setPending(true);

    let reply: ChatMessage;
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history
            .filter((message) => !message.error && !message.private)
            .slice(-MAX_SENT)
            .map(({ role, content }) => ({ role, content: role === "assistant" ? content.slice(0, 3000) : content }))
        }),
        signal: controller.signal
      });
      const data = (await response.json().catch(() => ({}))) as { reply?: unknown; error?: unknown; private?: unknown };
      reply =
        response.ok && typeof data.reply === "string"
          ? { id: nextId(), role: "assistant", content: data.reply, private: data.private === true }
          : { id: nextId(), role: "assistant", content: typeof data.error === "string" ? data.error : "Something went wrong. Please try again.", error: true };
    } catch {
      if (controllerRef.current !== controller) return; // replaced by a newer request or a reset
      const content = controller.signal.aborted ? "That took too long. Please try again." : "We couldn't reach the assistant. Check your connection and try again.";
      reply = { id: nextId(), role: "assistant", content, error: true };
    } finally {
      window.clearTimeout(timer);
    }

    if (controllerRef.current !== controller) return;
    controllerRef.current = null;
    setPending(false);
    setMessages((current) => [...current, reply]);
  }, []);

  const send = useCallback(
    (text: string) => {
      const content = text.trim().slice(0, MAX_MESSAGE_CHARS);
      if (!content || pending) return false;
      const next = [...messages.filter((message) => !message.error), { id: nextId(), role: "user" as const, content }];
      setMessages(next);
      void request(next);
      return true;
    },
    [messages, pending, request]
  );

  /** Re-asks the last question after a failed reply. */
  const retry = useCallback(() => {
    if (pending) return;
    const next = messages.filter((message) => !message.error);
    if (next.length === 0 || next[next.length - 1].role !== "user") return;
    setMessages(next);
    void request(next);
  }, [messages, pending, request]);

  const reset = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setPending(false);
    setMessages([]);
  }, []);

  useEffect(() => {
    window.addEventListener(NAV_SESSION_CHANGED, reset);
    return () => window.removeEventListener(NAV_SESSION_CHANGED, reset);
  }, [reset]);

  return { messages, pending, send, retry, reset };
}
