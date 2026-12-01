import { cn } from "@/lib/utils";
import { memo } from "react";

/**
 * Brand card (cream glass surface, rounded-card) with the shadcn/ui Card
 * sub-components. `<Card>` keeps its original look and padding, so existing
 * usages are unchanged; compose CardHeader/CardContent/CardFooter with
 * `className="p-0"` on the Card when you want shadcn-style sections.
 */
function CardComponent({
  className,
  variant = "glass",
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  /**
   * `glass` (default): cream glass surface with hover lift.
   * `plain`: radius + padding only, for cards that set their own background
   * (the unlayered .glass-card background would otherwise win over utilities).
   */
  variant?: "glass" | "plain";
}) {
  return (
    <div
      data-slot="card"
      className={cn(
        variant === "glass" && "glass-card premium-lift",
        "rounded-[26px] p-6 text-card-foreground",
        className
      )}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-header" className={cn("grid auto-rows-min items-start gap-1.5", className)} {...props} />;
}

function CardTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return <h3 data-slot="card-title" className={cn("text-xl font-extrabold leading-tight tracking-[-0.02em]", className)} {...props} />;
}

function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="card-description" className={cn("text-sm leading-6 text-muted-foreground", className)} {...props} />;
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn(className)} {...props} />;
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-footer" className={cn("flex items-center", className)} {...props} />;
}

function SectionLabelComponent({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-4 inline-flex rounded-full border border-primary/10 bg-white/70 px-4 py-2 text-xs font-extrabold uppercase tracking-[0.18em] text-primary">
      {children}
    </div>
  );
}

function SectionHeaderComponent({ eyebrow, title, description }: { eyebrow?: string; title: string; description?: string }) {
  return (
    <div className="section-reveal mx-auto mb-12 max-w-3xl text-center">
      {eyebrow ? <SectionLabel>{eyebrow}</SectionLabel> : null}
      <h2 className="text-balance text-3xl font-extrabold leading-[1.08] tracking-[-0.03em] text-foreground md:text-5xl">
        {title}
      </h2>
      {description ? <p className="mt-5 text-base leading-8 text-muted md:text-lg">{description}</p> : null}
    </div>
  );
}

export const Card = memo(CardComponent);
export const SectionLabel = memo(SectionLabelComponent);
export const SectionHeader = memo(SectionHeaderComponent);
export { CardHeader, CardTitle, CardDescription, CardContent, CardFooter };
