import { Badge } from "./badge";
import { Button } from "./button";
import { cn, formatCurrencyPKR } from "@/lib/utils";
import { FoodImage } from "./food-image";
import { memo } from "react";
import { Plus, Star } from "lucide-react";

export interface FoodCardProps {
  name: string;
  items: string;
  /** Optional longer text set in Admin → Menu. */
  description?: string | null;
  tags: string[];
  price?: number;
  imageSrc?: string;
  imageAlt?: string;
  onSelect?: () => void;
  selectLabel?: string;
  /** Switched off in Admin → Menu: shown greyed out and can't be added to the cart. */
  unavailable?: boolean;
}

function FoodCardComponent({
  name,
  items,
  description,
  tags,
  price,
  imageSrc,
  imageAlt,
  onSelect,
  selectLabel = "Add to Cart",
  unavailable = false
}: FoodCardProps) {
  return (
    <div className="spotlight group flex h-full flex-col overflow-hidden rounded-[30px] border border-border bg-card shadow-lg shadow-primary/5 premium-lift">
      {/* Image Container */}
      <div className="relative h-56 w-full overflow-hidden bg-[linear-gradient(135deg,#fffaf1,#efe1cb)] sm:h-60">
        <FoodImage
          src={imageSrc}
          alt={imageAlt ?? `${name} homemade lunch`}
          sizes="(max-width: 768px) 100vw, 50vw"
          className={cn(
            "transition duration-700 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100",
            unavailable && "opacity-70 grayscale"
          )}
        />
        {unavailable ? (
          <div className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1.5 text-xs font-extrabold text-muted shadow-lg">Not available</div>
        ) : (
          <div className="absolute left-4 top-4 flex items-center gap-1 rounded-full bg-white/90 px-3 py-1.5 text-xs font-extrabold text-primary shadow-lg">
            <Star className="size-3.5 fill-current text-accent" />
            Fresh today
          </div>
        )}
      </div>

      {/* Content Container */}
      <div className="flex flex-grow flex-col p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-2xl font-extrabold tracking-[-0.025em] text-foreground">{name}</h3>
            <p className="mt-1 text-sm font-medium text-muted">{items}</p>
            {description ? <p className="mt-2 text-sm leading-6 text-muted">{description}</p> : null}
          </div>
          {price ? (
            <span className="shrink-0 rounded-full bg-primary px-3 py-1.5 text-sm font-extrabold text-white">
              {formatCurrencyPKR(price).replace("PKR", "Rs.")}
            </span>
          ) : null}
        </div>

        {/* Tags */}
        <div className="mt-4 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <Badge key={tag}>{tag}</Badge>
          ))}
        </div>

        {/* Price and Button */}
        <div className="mt-auto flex items-center justify-end gap-3 pt-6">
          {unavailable ? (
            <Button disabled variant="secondary" className="h-11 px-5 text-xs">
              Unavailable
            </Button>
          ) : onSelect ? (
            <Button
              onClick={onSelect}
              variant="primary"
              className="h-11 gap-2 px-5 text-xs"
            >
              <Plus className="size-4" />
              {selectLabel}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export const FoodCard = memo(FoodCardComponent);
