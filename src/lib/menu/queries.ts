import { unstable_cache } from "next/cache";
import { describeDbError, prisma } from "@/lib/db/prisma";
import { pickCurrentWeek, sortMenuDays, type PublicMenu, type PublicMenuResult } from "./public-menu";

export type { PublicMenuResult };

/** Cache tag for every menu read. Admin → Menu drops it on each change. */
export const MENU_TAG = "menu";

const optionSelect = { id: true, name: true, description: true, items: true, price: true, isAvailable: true } as const;

const daySelect = {
  id: true,
  dayName: true,
  date: true,
  isAddon: true,
  // Seeded ids are stable ("menu-monday-a", "menu-monday-b"), so this keeps each day's order.
  options: { select: optionSelect, orderBy: { id: "asc" } }
} as const;

/**
 * Reads the current week from the database (uncached, one query). Scripts and
 * tests call this; app code uses getPublicMenu. Null when no week is active.
 */
export async function loadPublicMenu(now: Date = new Date()): Promise<PublicMenu | null> {
  const weeks = await prisma.menuWeek.findMany({
    where: { isActive: true },
    select: { id: true, title: true, isActive: true, startsOn: true, endsOn: true, days: { select: daySelect } }
  });
  const week = pickCurrentWeek(weeks, now);
  if (!week) return null;

  return {
    weekId: week.id,
    title: week.title,
    days: sortMenuDays(week.days).map(({ id, dayName, isAddon, options }) => ({ id, dayName, isAddon, options }))
  };
}

/**
 * The menu shown on the website and given to the AI assistant. Cached across
 * requests and dropped by tag when an admin edits the menu, so most page views
 * and chat messages need no menu query. The 5-minute revalidate is only a
 * safety net (e.g. a week starting or ending).
 */
export const getPublicMenu = unstable_cache(() => loadPublicMenu(), ["public-menu-v1"], {
  revalidate: 300,
  tags: [MENU_TAG]
});

/**
 * getPublicMenu for pages and the assistant: never throws. "none" means no week
 * is active; "error" means the database could not be read (logged without details).
 */
export async function readPublicMenu(): Promise<PublicMenuResult> {
  try {
    const menu = await getPublicMenu();
    return menu ? { status: "ok", menu } : { status: "none" };
  } catch (error) {
    console.error(`Public menu: could not load (${describeDbError(error)})`);
    return { status: "error" };
  }
}

/** Every week with all its days and dishes (including switched-off ones), for Admin → Menu. */
export async function listMenuWeeksForAdmin() {
  const weeks = await prisma.menuWeek.findMany({
    orderBy: [{ isActive: "desc" }, { startsOn: "desc" }],
    select: { id: true, title: true, isActive: true, startsOn: true, endsOn: true, days: { select: daySelect } }
  });
  return weeks.map((week) => ({ ...week, days: sortMenuDays(week.days) }));
}

export type AdminMenuWeek = Awaited<ReturnType<typeof listMenuWeeksForAdmin>>[number];
