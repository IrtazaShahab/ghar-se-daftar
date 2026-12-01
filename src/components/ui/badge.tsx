import { memo } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** shadcn/ui-style Badge. `default` keeps the original cream pill look. */
export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold [&>svg]:pointer-events-none [&>svg:not([class*='size-'])]:size-3.5",
  {
    variants: {
      variant: {
        default: "border-border bg-white/70 text-secondary",
        primary: "border-transparent bg-primary text-white",
        gold: "border-accent/40 bg-gradient-to-r from-[#e8c487] to-accent text-foreground shadow-sm shadow-accent/30",
        glass: "border-white/20 bg-white/10 text-white backdrop-blur-sm",
        outline: "border-primary/15 bg-transparent text-primary"
      }
    },
    defaultVariants: { variant: "default" }
  }
);

function BadgeComponent({ className, variant, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export const Badge = memo(BadgeComponent);
