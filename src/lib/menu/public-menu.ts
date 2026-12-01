import type { Prisma } from "@prisma/client";

/**
 * The customer-facing menu: shapes and availability rules shared by the website
 * menu, the AI assistant and checkout. Pure (no Next.js or database imports) so
 * order pricing and tests can use it directly.
 *
 * Rules:
 * - A dish can be ordered only while it is switched on (MenuOption.isAvailable)
 *   AND its week is active (MenuWeek.isActive). Checkout enforces this.
 * - The website and the assistant show the current week: the active week whose
 *   dates include today (Pakistan time), else the latest active week.
 * - Switched-off dishes stay in the data, flagged as unavailable, so the
 *   website can grey them out and the assistant can say they are unavailable.
 */

export type PublicMenuOption = {
  /** MenuOption row id: the cart and checkout use this id. */
  id: string;
  name: string;
  description: string | null;
  /** What comes with the dish, e.g. "2 Roti + Salad". */
  items: string;
  /** Whole PKR. */
  price: number;
  isAvailable: boolean;
};

export type PublicMenuDay = {
  id: string;
  dayName: string;
  isAddon: boolean;
  options: PublicMenuOption[];
};

/** JSON-safe (no Dates) so it can live in Next's data cache. */
export type PublicMenu = {
  weekId: string;
  title: string;
  days: PublicMenuDay[];
};

/** Result of reading the menu for display: "none" = no live week, "error" = database unreachable. */
export type PublicMenuResult = { status: "ok"; menu: PublicMenu } | { status: "none" } | { status: "error" };

/** Options a customer may order. Checkout prices carts with this filter. */
export const ORDERABLE_OPTION_WHERE = {
  isAvailable: true,
  menuDay: { menuWeek: { isActive: true } }
} satisfies Prisma.MenuOptionWhereInput;

const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

/** Monday-first position of a day name; unknown names sort last. */
export function weekdayIndex(dayName: string) {
  const index = WEEKDAYS.indexOf(dayName.trim().toLowerCase());
  return index === -1 ? WEEKDAYS.length : index;
}

export function sortMenuDays<T extends { dayName: string; date?: Date | null }>(days: T[]): T[] {
  return [...days].sort((a, b) => {
    const byWeekday = weekdayIndex(a.dayName) - weekdayIndex(b.dayName);
    if (byWeekday !== 0) return byWeekday;
    return (a.date?.getTime() ?? 0) - (b.date?.getTime() ?? 0);
  });
}

const PKT_OFFSET_MS = 5 * 60 * 60 * 1000; // Asia/Karachi, UTC+5, no daylight saving.

/** Pakistan calendar date as YYYY-MM-DD. */
export function pktDateKey(date: Date) {
  return new Date(date.getTime() + PKT_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * The week customers see: among active weeks, the one covering today (latest
 * start wins if several do), otherwise the active week that started last.
 */
export function pickCurrentWeek<T extends { isActive: boolean; startsOn: Date; endsOn: Date }>(weeks: T[], now: Date = new Date()): T | null {
  const active = weeks.filter((week) => week.isActive).sort((a, b) => b.startsOn.getTime() - a.startsOn.getTime());
  if (active.length === 0) return null;
  const today = pktDateKey(now);
  const covering = active.find((week) => pktDateKey(week.startsOn) <= today && today <= pktDateKey(week.endsOn));
  return covering ?? active[0];
}

export function availableOptions(day: PublicMenuDay) {
  return day.options.filter((option) => option.isAvailable);
}
