"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { requireAdminActor } from "@/lib/auth/guards";
import { actionError, type ActionResult } from "@/lib/action-result";
import { MENU_TAG } from "@/lib/menu/queries";
import { setMenuWeekActive, updateMenuOption } from "@/lib/menu/operations";
import { readMenuOptionForm } from "@/lib/validations/menu";

const id = z.string().min(1).max(64);

/** The website menu pages and the AI assistant read the menu through MENU_TAG; drop it now. */
function refresh() {
  updateTag(MENU_TAG);
  revalidatePath("/");
  revalidatePath("/menu");
  revalidatePath("/weekly-menu");
  revalidatePath("/admin/menu");
}

export async function saveMenuOption(optionId: string, formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAdminActor();
    if (!id.safeParse(optionId).success) return { ok: false, error: "Invalid request." };
    const parsed = readMenuOptionForm(formData);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

    const result = await updateMenuOption(optionId, parsed.data, actor.userId);
    if (!result.ok) return result;
    refresh();
    return { ok: true, message: `${result.name} saved. The website and assistant use it now.` };
  } catch (error) {
    return actionError(error, "Save menu option");
  }
}

export async function toggleMenuWeek(weekId: string, isActive: boolean): Promise<ActionResult> {
  try {
    const actor = await requireAdminActor();
    if (!id.safeParse(weekId).success) return { ok: false, error: "Invalid request." };

    const result = await setMenuWeekActive(weekId, isActive, actor.userId);
    if (!result.ok) return result;
    refresh();
    return { ok: true, message: isActive ? `${result.title} is now the live menu.` : `${result.title} is offline. Customers can't order from it.` };
  } catch (error) {
    return actionError(error, "Toggle menu week");
  }
}
