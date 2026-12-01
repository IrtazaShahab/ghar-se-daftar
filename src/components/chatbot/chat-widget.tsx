"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { BotMessageSquare, Sparkles, X } from "lucide-react";
import { useCartDrawer } from "@/components/providers/cart-drawer-provider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const loadWindow = () => import("./chat-window");
// The panel's code loads on first use (or when the button is hovered/focused), not with the page.
const ChatWindow = dynamic(loadWindow, { ssr: false });

const PANEL_ID = "gsd-assistant";
/** Staff areas that still render the site providers. */
const HIDDEN_ON = ["/rider"];

/**
 * Floating AI assistant button, placed just left of the WhatsApp button
 * (bottom-6/right-6, md: bottom-8/right-8, 56px), plus its panel.
 */
export function ChatWidget() {
  const pathname = usePathname();
  const { activeOverlay, closeOverlay } = useCartDrawer();
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const launcherRef = useRef<HTMLButtonElement>(null);

  if (HIDDEN_ON.some((path) => pathname.startsWith(path))) return null;

  // Step aside while the cart drawer or mobile menu is open; reappear afterwards.
  const covered = activeOverlay === "cart" || activeOverlay === "mobile-menu";
  const visible = open && !covered;

  const close = () => {
    setOpen(false);
    launcherRef.current?.focus();
  };

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            ref={launcherRef}
            type="button"
            onClick={() => {
              if (covered) closeOverlay();
              setLoaded(true);
              setOpen(!visible);
            }}
            onPointerEnter={() => void loadWindow()}
            onFocus={() => void loadWindow()}
            aria-expanded={visible}
            aria-controls={loaded ? PANEL_ID : undefined}
            aria-label={visible ? "Close the AI assistant" : "Ask our AI assistant"}
            className={cn(
              "focus-ring fixed bottom-6 right-[5.75rem] z-40 grid size-14 place-items-center rounded-full text-white shadow-lg shadow-primary/30 transition md:bottom-8 md:right-[6.25rem]",
              "motion-safe:hover:scale-110",
              visible ? "bg-primary-deep" : "bg-primary hover:bg-primary-deep"
            )}
          >
            {visible ? <X className="size-6" aria-hidden="true" /> : <BotMessageSquare className="size-6" aria-hidden="true" />}
            {visible ? null : (
              <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-accent text-[#18231b] ring-2 ring-background">
                <Sparkles className="size-3" />
              </span>
            )}
          </button>
        </TooltipTrigger>
        {visible ? null : (
          <TooltipContent side="top" sideOffset={8}>
            Ask our AI assistant
          </TooltipContent>
        )}
      </Tooltip>

      {loaded ? <ChatWindow id={PANEL_ID} open={visible} onClose={close} /> : null}
    </>
  );
}
