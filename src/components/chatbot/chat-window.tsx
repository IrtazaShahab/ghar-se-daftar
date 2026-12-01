"use client";

import { useEffect, useRef } from "react";
import { RotateCcw, Sparkles, X } from "lucide-react";
import { LogoIcon } from "@/components/brand/logo";
import { cn } from "@/lib/utils";
import { ChatInput } from "./chat-input";
import { ChatMessage } from "./chat-message";
import { useChat, type ChatMessage as Message } from "./use-chat";

const WELCOME: Message = {
  id: "welcome",
  role: "assistant",
  content:
    "Assalam-o-Alaikum! I'm the Ghar Se Daftar AI assistant. Ask me about this week's menu, prices, delivery times or how to order, in English, Urdu or Roman Urdu."
};

const SUGGESTIONS = ["What's on the menu today?", "Rs. 500 mein kya mil sakta hai?", "How do I place an order?", "Track my order"];

function TypingIndicator() {
  return (
    <div className="flex items-end gap-2" role="status">
      <span aria-hidden="true" className="mb-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
        <Sparkles className="size-3.5" />
      </span>
      <div className="rounded-[20px] rounded-bl-md border border-border/80 bg-white px-4 py-3.5 shadow-sm">
        <span className="sr-only">The assistant is typing…</span>
        <span aria-hidden="true" className="flex items-center gap-1">
          {[0, 1, 2].map((dot) => (
            <span key={dot} className="size-2 rounded-full bg-primary/45 motion-safe:animate-bounce" style={{ animationDelay: `${dot * 140}ms` }} />
          ))}
        </span>
      </div>
    </div>
  );
}

/**
 * The chat panel. Loaded on first open (see chat-widget.tsx) and then kept
 * mounted, so a reply still arrives if the panel is closed while it loads.
 * Not modal: the page stays usable behind it.
 */
export default function ChatWindow({ id, open, onClose }: { id: string; open: boolean; onClose: () => void }) {
  const { messages, pending, send, retry, reset } = useChat();
  const panelRef = useRef<HTMLElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastMessage = messages[messages.length - 1];

  // Keep the newest message in view.
  useEffect(() => {
    const log = logRef.current;
    if (!open || !log) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    log.scrollTo({ top: log.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, [open, messages.length, pending]);

  // Focus the message box on open; on touch screens that would pop the keyboard up, so only with a mouse.
  useEffect(() => {
    if (open && window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
  }, [open]);

  // Phones: when the on-screen keyboard opens, keep the panel inside the visible area.
  useEffect(() => {
    const panel = panelRef.current;
    const viewport = window.visualViewport;
    if (!open || !panel || !viewport) return;
    const small = window.matchMedia("(max-width: 639px)");
    const clear = () => {
      panel.style.top = "";
      panel.style.bottom = "";
      panel.style.zIndex = "";
    };
    const update = () => {
      const covered = window.innerHeight - viewport.height;
      if (!small.matches || covered < 120) return clear();
      panel.style.top = `${viewport.offsetTop + 8}px`;
      panel.style.bottom = `${Math.max(8, window.innerHeight - viewport.offsetTop - viewport.height + 8)}px`;
      panel.style.zIndex = "60"; // above the sticky header while typing
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      clear();
    };
  }, [open]);

  return (
    <section
      ref={panelRef}
      id={id}
      role="dialog"
      aria-modal="false"
      aria-labelledby={`${id}-title`}
      hidden={!open}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onClose();
        }
      }}
      className={cn(
        "fixed z-[45] flex flex-col overflow-hidden rounded-[26px] border border-border/90 bg-background shadow-[0_24px_70px_rgba(22,58,36,0.24)]",
        "origin-bottom-right animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-3 duration-200 motion-reduce:animate-none",
        // Phones: between the sticky header and the floating buttons. Larger screens: a compact panel above the buttons.
        "left-3 right-3 top-[4.75rem] bottom-[5.5rem]",
        "sm:left-auto sm:right-6 sm:top-auto sm:h-[min(36rem,calc(100dvh-12rem))] sm:w-[23.5rem]",
        "md:right-8 md:bottom-[6.5rem]"
      )}
    >
      <header className="relative flex items-center gap-3 overflow-hidden bg-primary px-4 py-3 text-white">
        <div aria-hidden="true" className="pattern-jaali pointer-events-none absolute inset-0 opacity-80" />
        <span aria-hidden="true" className="relative grid size-10 shrink-0 place-items-center rounded-full bg-[#fffaf1] text-primary shadow-md">
          <LogoIcon size="sm" />
        </span>
        <div className="relative min-w-0 flex-1">
          <h2 id={`${id}-title`} className="truncate text-[15px] font-extrabold leading-5 tracking-[-0.01em]">
            Ghar Se Daftar
          </h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-white/80">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-1.5 py-0.5 text-[11px] text-accent">
              <Sparkles className="size-3" aria-hidden="true" />
              AI assistant
            </span>
            Menu, prices &amp; ordering
          </p>
        </div>
        {messages.length > 0 ? (
          <button
            type="button"
            onClick={reset}
            aria-label="Start a new chat"
            title="New chat"
            className="relative grid size-9 shrink-0 place-items-center rounded-full text-white/85 transition hover:bg-white/12 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
          </button>
        ) : null}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close the assistant"
          title="Close"
          className="relative grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <X className="size-[18px]" aria-hidden="true" />
        </button>
      </header>

      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-label="Conversation with the assistant"
        data-lenis-prevent
        className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-[radial-gradient(circle_at_100%_0%,rgba(217,168,95,0.12),transparent_45%)] px-3.5 py-4"
      >
        <ChatMessage message={WELCOME} />
        {messages.length === 0 ? (
          <div className="flex flex-wrap gap-2 pl-9">
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => send(suggestion)}
                className="focus-ring rounded-full border border-primary/20 bg-white px-3 py-1.5 text-left text-[13px] font-semibold text-primary transition hover:border-primary/35 hover:bg-highlight"
              >
                {suggestion}
              </button>
            ))}
          </div>
        ) : null}
        {messages.map((message) => (
          <ChatMessage key={message.id} message={message} onRetry={message.error && message === lastMessage ? retry : undefined} />
        ))}
        {pending ? <TypingIndicator /> : null}
      </div>

      <ChatInput ref={inputRef} onSend={send} pending={pending} />
    </section>
  );
}
