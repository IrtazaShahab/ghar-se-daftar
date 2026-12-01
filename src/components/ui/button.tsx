import Link from "next/link";
import { forwardRef, memo } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * shadcn/ui-compatible button themed for Ghar Se Daftar.
 *
 * Brand variants: `primary` (deep green), `accent` (gold), `secondary`
 * (white/cream outline), `ghost`, `glass` (for dark photo/green sections).
 * shadcn aliases (`default`, `outline`, `destructive`, `link`) are kept so
 * generated shadcn components (Pagination, Dialog…) work unchanged.
 */
export const buttonVariants = cva(
  "focus-ring inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-extrabold outline-none transition-[color,background-color,border-color,box-shadow,transform] duration-200 ease-out focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60 motion-safe:hover:-translate-y-px active:translate-y-px [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary: "bg-primary text-white shadow-lg shadow-primary/15 hover:bg-[#183f28] hover:shadow-xl hover:shadow-primary/20",
        default: "bg-primary text-white shadow-lg shadow-primary/15 hover:bg-[#183f28] hover:shadow-xl hover:shadow-primary/20",
        accent: "bg-accent text-foreground shadow-lg shadow-accent/20 hover:bg-[#e1b66f] hover:shadow-xl hover:shadow-accent/30",
        secondary: "border border-border bg-white text-primary hover:border-primary/25 hover:bg-card",
        outline: "border border-border bg-white/70 text-primary hover:border-primary/25 hover:bg-card",
        ghost: "text-primary hover:bg-primary/10 motion-safe:hover:translate-y-0",
        glass: "border border-white/25 bg-white/10 text-white backdrop-blur-sm hover:border-white/40 hover:bg-white/20",
        destructive: "bg-danger text-white shadow-lg shadow-danger/15 hover:bg-danger/90",
        link: "h-auto px-0 text-primary underline-offset-4 hover:underline motion-safe:hover:translate-y-0"
      },
      size: {
        default: "h-[52px] px-6",
        sm: "h-10 px-4 text-xs",
        lg: "h-14 px-8 text-base",
        icon: "size-11",
        "icon-sm": "size-9",
        "icon-lg": "size-12"
      }
    },
    defaultVariants: {
      variant: "primary",
      size: "default"
    }
  }
);

type Variants = VariantProps<typeof buttonVariants>;

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  Variants & {
    /** Render the child element (e.g. a Link) with button styling. */
    asChild?: boolean;
  };

const ButtonComponent = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp ref={ref} data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />;
  }
);

ButtonComponent.displayName = "Button";

type ButtonLinkProps = React.ComponentProps<typeof Link> &
  Variants & {
    className?: string;
    children: React.ReactNode;
  };

const ButtonLinkComponent = ({ className, variant, size, children, ...props }: ButtonLinkProps) => (
  <Link className={cn(buttonVariants({ variant, size }), className)} {...props}>
    {children}
  </Link>
);

export const Button = memo(ButtonComponent);
export const ButtonLink = memo(ButtonLinkComponent);
