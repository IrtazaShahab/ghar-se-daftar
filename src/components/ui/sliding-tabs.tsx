"use client";

import { useEffect, useLayoutEffect, useRef, type ComponentProps } from "react";
import { Tabs as TabsPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * shadcn/Radix TabsList with ONE shared indicator pill that glides to the
 * active trigger (transform + width, ~380ms ease-out; see `.tab-pill`).
 *
 * - Position is measured from the active trigger (offsetLeft/offsetWidth) and
 *   written straight to the pill's style — no re-render per move.
 * - Re-measured on value change and whenever the list resizes (window resize,
 *   font load). Keyboard navigation (arrows/Home/End) comes from Radix.
 * - Before measurement (SSR / no JS) the active trigger paints its own
 *   background, so the selected day is always visible.
 */
export function SlidingTabsList({
  value,
  className,
  pillClassName,
  children,
  ...props
}: ComponentProps<typeof TabsPrimitive.List> & { value: string; pillClassName?: string }) {
  const listRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const measured = useRef(false);
  const lastValue = useRef(value);

  useIsomorphicLayoutEffect(() => {
    const list = listRef.current;
    const pill = pillRef.current;
    if (!list || !pill) return;

    const place = () => {
      const active = list.querySelector<HTMLElement>('[role="tab"][data-state="active"]');
      if (!active) return;
      const first = !measured.current;
      if (first) pill.style.transition = "none";
      pill.style.width = `${active.offsetWidth}px`;
      pill.style.transform = `translateX(${active.offsetLeft}px)`;
      pill.style.opacity = "1";
      if (first) {
        measured.current = true;
        list.dataset.pillReady = "true";
        // Re-enable the glide after the first placement has painted.
        requestAnimationFrame(() => requestAnimationFrame(() => pill.style.removeProperty("transition")));
      }
    };

    place();

    // Keep the newly active tab in view when the bar scrolls (mobile).
    if (lastValue.current !== value) {
      lastValue.current = value;
      const active = list.querySelector<HTMLElement>('[role="tab"][data-state="active"]');
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      active?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest", inline: "center" });
    }

    const observer = new ResizeObserver(place);
    observer.observe(list);
    return () => observer.disconnect();
  }, [value]);

  return (
    <TabsPrimitive.List
      ref={listRef}
      data-slot="tabs-list"
      className={cn("group/sliding relative isolate flex items-center", className)}
      {...props}
    >
      <span
        ref={pillRef}
        aria-hidden="true"
        className={cn(
          "tab-pill pointer-events-none absolute left-0 top-1.5 bottom-1.5 -z-10 rounded-full bg-primary opacity-0 shadow-lg shadow-primary/20",
          pillClassName
        )}
      />
      {children}
    </TabsPrimitive.List>
  );
}

export function SlidingTabsTrigger({ className, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "relative inline-flex min-h-12 flex-none items-center justify-center rounded-full px-4 py-3 text-sm font-extrabold leading-none text-primary/70 outline-none transition-[color,background-color] duration-300 ease-out hover:text-primary focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 data-[state=active]:bg-primary data-[state=active]:text-white group-data-[pill-ready=true]/sliding:data-[state=active]:bg-transparent motion-reduce:transition-none md:text-base",
        className
      )}
      {...props}
    />
  );
}
