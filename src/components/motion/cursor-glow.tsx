"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Soft gold/green glow that trails the mouse behind the page content, plus
 * the cursor-following spotlight on `.spotlight` cards (CSS in globals.css).
 *
 * - Mounted once in the root layout. To remove it, delete that one line.
 * - Mouse only: skipped on touch/pen devices and for prefers-reduced-motion.
 * - Off on operational panels, auth and form-heavy pages so it never
 *   distracts from data entry or dense tables.
 * - rAF + transform only; pointer-events none; sits at z-index -1 so it can
 *   never cover text or block clicks/selection.
 */

/** Tuning knobs. */
const EASE = 0.12; // 0..1 — lower = more lag
const DISABLED_ON = ["/admin", "/chef", "/rider", "/dashboard", "/checkout", "/orders", "/order", "/login", "/signup", "/forgot-password", "/reset-password", "/subscribe", "/corporate-order", "/unauthorized"];

export function CursorGlow() {
  const pathname = usePathname() ?? "/";
  const disabled = DISABLED_ON.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (disabled) return;
    const glow = glowRef.current;
    if (!glow) return;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!finePointer.matches || reducedMotion.matches) return;

    let targetX = 0;
    let targetY = 0;
    let x = 0;
    let y = 0;
    let frame = 0;
    let running = false;
    let visible = false;
    let spot: HTMLElement | null = null;

    const tick = () => {
      x += (targetX - x) * EASE;
      y += (targetY - y) * EASE;
      glow.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      if (spot) {
        const rect = spot.getBoundingClientRect();
        spot.style.setProperty("--spot-x", `${targetX - rect.left}px`);
        spot.style.setProperty("--spot-y", `${targetY - rect.top}px`);
      }
      if (Math.abs(targetX - x) > 0.4 || Math.abs(targetY - y) > 0.4) {
        frame = requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      targetX = event.clientX;
      targetY = event.clientY;
      if (!visible) {
        x = targetX;
        y = targetY;
        visible = true;
        glow.dataset.visible = "true";
      }
      const target = event.target instanceof Element ? event.target : null;
      spot = target?.closest<HTMLElement>(".spotlight") ?? null;
      if (!running) {
        running = true;
        frame = requestAnimationFrame(tick);
      }
    };

    const hide = () => {
      visible = false;
      glow.dataset.visible = "false";
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", hide);
    window.addEventListener("blur", hide);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", hide);
      window.removeEventListener("blur", hide);
    };
  }, [disabled]);

  if (disabled) return null;
  return <div ref={glowRef} aria-hidden="true" className="cursor-glow" data-visible="false" />;
}
