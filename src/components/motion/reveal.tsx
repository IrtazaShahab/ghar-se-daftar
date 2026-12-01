"use client";

import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes } from "react";

/**
 * Fade-up on scroll. All instances share one IntersectionObserver, and the
 * animation itself is pure CSS (`[data-reveal]` in globals.css: opacity +
 * transform only). Content is visible without JS and with reduced motion.
 *
 * Reveal is a wrapper: put hover transforms on its child, so they aren't
 * slowed by the reveal delay. Use `delay` (ms) to stagger siblings.
 */

type Listener = () => void;
const listeners = new WeakMap<Element, Listener>();
let observer: IntersectionObserver | null = null;

function getObserver() {
  if (!observer) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) listeners.get(entry.target)?.();
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0 }
    );
  }
  return observer;
}

type RevealProps = HTMLAttributes<HTMLDivElement> & {
  /** Stagger delay in ms. */
  delay?: number;
  /** Start offset in px (default 22). */
  y?: number;
};

export function Reveal({ delay = 0, y, style, children, ...rest }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const io = getObserver();
    listeners.set(element, () => {
      setShown(true);
      io.unobserve(element);
      listeners.delete(element);
    });
    io.observe(element);
    return () => {
      io.unobserve(element);
      listeners.delete(element);
    };
  }, []);

  const vars = {
    ...style,
    "--reveal-delay": `${delay}ms`,
    ...(y === undefined ? {} : { "--reveal-y": `${y}px` })
  } as CSSProperties;

  return (
    <div ref={ref} data-reveal={shown ? "in" : ""} style={vars} {...rest}>
      {children}
    </div>
  );
}
