import Link from "next/link";
import { Fragment, memo, type ReactNode } from "react";
import { RotateCcw, Sparkles } from "lucide-react";
import { cn, whatsappUrl } from "@/lib/utils";
import type { ChatMessage as Message } from "./use-chat";

/** Site pages the assistant may mention; these become links. */
const INTERNAL_PATHS = ["/menu", "/weekly-menu", "/checkout", "/corporate", "/login", "/signup", "/forgot-password", "/dashboard/customer/orders", "/dashboard/customer/profile", "/dashboard/customer"];
const TOKEN = /(\*\*[^*\n]+\*\*|https:\/\/wa\.me\/\d+|\/[a-z][a-zA-Z0-9/-]*)/g;

/** **bold**, wa.me links and known site paths; everything else stays plain text (no HTML is ever injected). */
function inline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN)) {
    const token = match[0];
    const start = match.index ?? 0;
    const before = start > 0 ? text[start - 1] : " ";
    let node: ReactNode = null;
    if (token.startsWith("**")) {
      node = <strong key={`${keyPrefix}-${start}`} className="font-bold">{token.slice(2, -2)}</strong>;
    } else if (token === whatsappUrl("").replace(/\?text=$/, "")) {
      node = (
        <a key={`${keyPrefix}-${start}`} href={token} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline underline-offset-2">
          WhatsApp
        </a>
      );
    } else {
      const path = token.replace(/[/-]+$/, "");
      // Only standalone paths ("go to /menu"), not parts of other words or URLs.
      if (/[\s(]/.test(before) && (INTERNAL_PATHS.includes(path) || /^\/orders\/GSD-[A-Z0-9]{6}$/.test(path))) {
        node = (
          <Fragment key={`${keyPrefix}-${start}`}>
            <Link href={path} className="font-semibold text-primary underline underline-offset-2">{path}</Link>
            {token.slice(path.length)}
          </Fragment>
        );
      }
    }
    if (!node) continue;
    if (start > last) nodes.push(text.slice(last, start));
    nodes.push(node);
    last = start + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

const BULLET = /^\s*(?:[-*•]|\d+[.)])\s+/;

/** Paragraphs and simple lists, the only formatting the assistant is asked to use. */
function FormattedText({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flush = () => {
    if (!list) return;
    const Tag = list.ordered ? "ol" : "ul";
    const key = `list-${blocks.length}`;
    blocks.push(
      <Tag key={key} className={cn("space-y-1 pl-5", list.ordered ? "list-decimal" : "list-disc marker:text-accent")}>
        {list.items.map((item, index) => (
          <li key={index}>{inline(item, `${key}-${index}`)}</li>
        ))}
      </Tag>
    );
    list = null;
  };

  text.split("\n").forEach((rawLine, index) => {
    const line = rawLine.trimEnd();
    if (BULLET.test(line)) {
      const ordered = /^\s*\d/.test(line);
      if (list && list.ordered !== ordered) flush();
      list ??= { ordered, items: [] };
      list.items.push(line.replace(BULLET, ""));
      return;
    }
    flush();
    if (line.trim()) blocks.push(<p key={`p-${index}`}>{inline(line.replace(/^#+\s*/, ""), `p-${index}`)}</p>);
  });
  flush();

  return <div className="space-y-2 break-words">{blocks}</div>;
}

function ChatMessageComponent({ message, onRetry }: { message: Message; onRetry?: () => void }) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-[20px] rounded-br-md bg-primary px-4 py-2.5 text-[15px] leading-6 text-white shadow-sm">
          {message.content}
        </p>
      </div>
    );
  }

  return (
    <div className="flex items-end gap-2">
      <span aria-hidden="true" className={cn("mb-0.5 grid size-7 shrink-0 place-items-center rounded-full", message.error ? "bg-danger/10 text-danger" : "bg-primary/10 text-primary")}>
        <Sparkles className="size-3.5" />
      </span>
      <div
        role={message.error ? "alert" : undefined}
        className={cn(
          "max-w-[85%] rounded-[20px] rounded-bl-md border px-4 py-2.5 text-[15px] leading-6 shadow-sm",
          message.error ? "border-danger/20 bg-danger/5 text-foreground" : "border-border/80 bg-white text-foreground"
        )}
      >
        {message.error ? <p>{message.content}</p> : <FormattedText text={message.content} />}
        {message.error ? (
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold">
            {onRetry ? (
              <button type="button" onClick={onRetry} className="focus-ring inline-flex items-center gap-1 rounded-full text-primary underline-offset-2 hover:underline">
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Try again
              </button>
            ) : null}
            <a href={whatsappUrl("Hi, I have a question about Ghar Se Daftar.")} target="_blank" rel="noopener noreferrer" className="focus-ring rounded-full text-primary underline-offset-2 hover:underline">
              Ask on WhatsApp
            </a>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export const ChatMessage = memo(ChatMessageComponent);
