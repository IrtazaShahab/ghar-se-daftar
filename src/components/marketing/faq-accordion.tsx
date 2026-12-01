"use client";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Reveal } from "@/components/motion/reveal";

type FAQItem = {
  question: string;
  answer: string;
};

/**
 * Compact FAQ: one item open at a time (collapsible), smooth height animation
 * from Radix + tw-animate-css, answer fades in, + rotates to ×, and the open
 * item gets a highlighted border/background. Rows stagger in on scroll.
 */
export function FAQAccordion({ items }: { items: FAQItem[] }) {
  return (
    <Accordion type="single" collapsible defaultValue="faq-0" className="mx-auto grid max-w-3xl gap-2.5">
      {items.map((item, index) => (
        <Reveal key={item.question} delay={index * 70} y={14}>
          <AccordionItem
            value={`faq-${index}`}
            className="rounded-2xl border border-border bg-white/75 shadow-[0_10px_30px_rgba(53,47,34,0.05)] transition-[border-color,background-color,box-shadow] duration-300 last:border-b hover:border-accent/70 hover:bg-white data-[state=open]:border-primary/25 data-[state=open]:bg-white data-[state=open]:shadow-[0_16px_40px_rgba(33,79,50,0.08)]"
          >
            <AccordionTrigger indicator="plus" className="items-center px-4 py-3.5 text-base font-bold leading-snug text-foreground hover:no-underline md:px-5 md:text-lg">
              {item.question}
            </AccordionTrigger>
            <AccordionContent className="px-4 pb-4 md:px-5">
              <p className="faq-answer max-w-2xl text-[15px] leading-7 text-muted">{item.answer}</p>
            </AccordionContent>
          </AccordionItem>
        </Reveal>
      ))}
    </Accordion>
  );
}
