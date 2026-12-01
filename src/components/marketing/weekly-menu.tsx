import { CalendarClock } from "lucide-react";
import { readPublicMenu } from "@/lib/menu/queries";
import { dishPresentation } from "@/lib/menu/presentation";
import { WhatsAppButton } from "@/components/ui/whatsapp-button";
import { MenuDayTabs, type MenuDayView } from "./menu-day-tabs";

/**
 * The live weekly menu (server component): reads the database menu that
 * Admin → Menu edits (cached; see lib/menu/queries.ts) and adds each dish's
 * photo. The AI assistant reads the same data.
 */
export async function WeeklyMenu() {
  const result = await readPublicMenu();

  if (result.status !== "ok" || result.menu.days.length === 0) {
    const failed = result.status === "error";
    return (
      <div role="status" className="glass-card mx-auto max-w-xl rounded-[28px] p-8 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10">
          <CalendarClock className="size-6 text-primary" aria-hidden="true" />
        </span>
        <p className="mt-5 text-xl font-extrabold tracking-[-0.02em]">{failed ? "We couldn't load the menu just now." : "This week's menu is being prepared."}</p>
        <p className="mt-2 text-muted">{failed ? "Please refresh in a moment, or ask us on WhatsApp." : "Check back soon, or ask us on WhatsApp what's cooking."}</p>
        <WhatsAppButton variant="inline" className="mt-6" />
      </div>
    );
  }

  const days: MenuDayView[] = result.menu.days.map((day) => ({
    ...day,
    options: day.options.map((option) => ({ ...option, ...dishPresentation(option.name, day.isAddon) }))
  }));

  return <MenuDayTabs days={days} />;
}
