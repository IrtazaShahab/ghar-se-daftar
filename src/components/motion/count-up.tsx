"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Counts from 0 to `value` the first time it scrolls into view.
 * Server HTML and reduced-motion users get the final number; screen readers
 * always read the final number (the animated digits are aria-hidden).
 * Digits are written straight to the DOM, so counting causes no re-renders.
 */
export function CountUp({ value, suffix = "", duration = 1400, className }: { value: number; suffix?: string; duration?: number; className?: string }) {
  const digitsRef = useRef<HTMLSpanElement>(null);

  useIsomorphicLayoutEffect(() => {
    const digits = digitsRef.current;
    if (!digits || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Reset before first paint so the count starts from 0 without a flash.
    digits.textContent = "0";
    let frame = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        const start = performance.now();
        const step = (now: number) => {
          const progress = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - progress, 3);
          digits.textContent = String(Math.round(eased * value));
          if (progress < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
      },
      { threshold: 0.6 }
    );
    observer.observe(digits);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      digits.textContent = String(value);
    };
  }, [value, duration]);

  return (
    <span className={className}>
      <span aria-hidden="true" className="tabular-nums">
        <span ref={digitsRef}>{value}</span>
        {suffix}
      </span>
      <span className="sr-only">
        {value}
        {suffix}
      </span>
    </span>
  );
}
