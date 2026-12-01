"use client";

import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { SendHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { MAX_MESSAGE_CHARS } from "./use-chat";

type ChatInputProps = {
  /** Returns false when the message was not sent (e.g. a reply is still loading), so the text is kept. */
  onSend: (text: string) => boolean;
  pending: boolean;
};

/** Auto-growing message box: Enter sends, Shift+Enter adds a line. */
export const ChatInput = forwardRef<HTMLTextAreaElement, ChatInputProps>(function ChatInput({ onSend, pending }, forwardedRef) {
  const [value, setValue] = useState("");
  const innerRef = useRef<HTMLTextAreaElement | null>(null);
  useImperativeHandle(forwardedRef, () => innerRef.current as HTMLTextAreaElement, []);
  const remaining = MAX_MESSAGE_CHARS - value.length;
  const canSend = value.trim().length > 0 && !pending;

  // Grow with the text up to ~5 lines, then scroll inside.
  useLayoutEffect(() => {
    const element = innerRef.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 132)}px`;
  }, [value]);

  const submit = () => {
    if (!canSend) return;
    if (onSend(value)) setValue("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="border-t border-border/80 bg-card/90 px-3 pb-3 pt-2.5"
    >
      <div className="flex items-end gap-2 rounded-[22px] border border-border bg-white px-2 py-1.5 shadow-inner shadow-primary/5 transition focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/15">
        <label htmlFor="gsd-chat-input" className="sr-only">
          Message the Ghar Se Daftar assistant
        </label>
        <textarea
          id="gsd-chat-input"
          ref={innerRef}
          value={value}
          onChange={(event) => setValue(event.target.value.slice(0, MAX_MESSAGE_CHARS))}
          onKeyDown={onKeyDown}
          rows={1}
          maxLength={MAX_MESSAGE_CHARS}
          enterKeyHint="send"
          placeholder="Ask about the menu, prices, delivery…"
          className="max-h-[132px] min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-[15px] leading-6 text-foreground outline-none placeholder:text-muted/80"
        />
        <button
          type="submit"
          disabled={!canSend}
          aria-label="Send message"
          className={cn(
            "focus-ring mb-0.5 grid size-10 shrink-0 place-items-center rounded-full bg-primary text-white transition",
            "hover:bg-primary-deep active:translate-y-px disabled:cursor-not-allowed disabled:bg-primary/35"
          )}
        >
          <SendHorizontal className="size-[18px]" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-3 px-1 text-[11px] leading-4 text-muted">
        <span>AI answers can be wrong. Prices are confirmed at checkout.</span>
        {remaining <= 150 ? <span className={cn("shrink-0 tabular-nums", remaining <= 20 && "font-bold text-danger")}>{remaining}</span> : null}
      </div>
    </form>
  );
});
