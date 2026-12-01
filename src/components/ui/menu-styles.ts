/**
 * One look for every floating list on the platform: Select, DropdownMenu,
 * Combobox (Popover + Command) and the address autocomplete. Change it here.
 */

/** Cream panel, soft border + shadow, rounded-xl. */
export const menuPanel =
  "z-50 rounded-xl border border-border/90 bg-card p-1.5 text-foreground shadow-[0_22px_50px_-14px_rgba(33,79,50,0.28),0_6px_16px_-6px_rgba(42,37,27,0.12)] outline-none";

/** Open/close motion (tw-animate-css): fade + slight zoom + slide from the trigger side. */
export const menuMotion =
  "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 motion-reduce:animate-none data-[state=open]:duration-150 data-[state=closed]:duration-100";

/** Row: comfortable touch target, light-green highlight for hover and keyboard focus. */
export const menuItem =
  "relative flex w-full cursor-pointer select-none items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-foreground outline-none transition-colors duration-150 data-[highlighted]:bg-highlight data-[highlighted]:text-primary data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-primary/70";

/** Small uppercase group heading. */
export const menuLabel = "px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground";

export const menuSeparator = "-mx-1.5 my-1.5 h-px bg-border/80";

/** The check shown on the selected row (gold disc, green tick). */
export const menuCheck = "grid size-5 place-items-center rounded-full bg-accent/25 text-primary";

/** Trigger that looks like our form fields (used by Select and Combobox). */
export const fieldTrigger =
  "focus-ring flex h-11 w-full min-w-0 items-center justify-between gap-2 rounded-[14px] border border-border bg-white/85 px-3 text-left text-sm text-foreground transition-[border-color,box-shadow,background-color] hover:border-primary/30 focus-visible:border-primary data-[state=open]:border-primary data-[state=open]:bg-white data-[state=open]:shadow-md data-[state=open]:shadow-primary/10 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-danger aria-invalid:bg-danger/5 data-[placeholder]:text-muted-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0";
