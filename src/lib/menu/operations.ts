import { prisma } from "@/lib/db/prisma";
import type { MenuOptionInput } from "@/lib/validations/menu";

/**
 * Menu writes used by Admin → Menu. The caller checks that the actor is an
 * admin and drops the menu cache afterwards (see app/actions/admin-menu.ts).
 * Every change is written to the audit log with the values before and after.
 */

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

export async function updateMenuOption(optionId: string, input: MenuOptionInput, actorId: string | null): Promise<Result<{ name: string }>> {
  const before = await prisma.menuOption.findUnique({
    where: { id: optionId },
    select: { name: true, items: true, description: true, price: true, isAvailable: true }
  });
  if (!before) return { ok: false, error: "That dish no longer exists. Refresh the page." };

  await prisma.$transaction([
    prisma.menuOption.update({ where: { id: optionId }, data: input }),
    prisma.auditLog.create({
      data: { actorId, action: "MENU_OPTION_UPDATED", entity: "MenuOption", entityId: optionId, metadata: { before, after: input } }
    })
  ]);
  return { ok: true, name: input.name };
}

/**
 * Activating a week makes it the only active one, so the website, the
 * assistant and checkout always agree on a single menu. Deactivating the last
 * active week takes the menu offline (nothing can be ordered).
 */
export async function setMenuWeekActive(weekId: string, isActive: boolean, actorId: string | null): Promise<Result<{ title: string }>> {
  const week = await prisma.menuWeek.findUnique({ where: { id: weekId }, select: { title: true } });
  if (!week) return { ok: false, error: "That menu week no longer exists. Refresh the page." };

  await prisma.$transaction([
    ...(isActive ? [prisma.menuWeek.updateMany({ where: { id: { not: weekId }, isActive: true }, data: { isActive: false } })] : []),
    prisma.menuWeek.update({ where: { id: weekId }, data: { isActive } }),
    prisma.auditLog.create({
      data: { actorId, action: isActive ? "MENU_WEEK_ACTIVATED" : "MENU_WEEK_DEACTIVATED", entity: "MenuWeek", entityId: weekId }
    })
  ]);
  return { ok: true, title: week.title };
}
