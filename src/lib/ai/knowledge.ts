import { unstable_cache } from "next/cache";
import { plans } from "@/data/menu";
import { readPublicMenu } from "@/lib/menu/queries";
import { getServiceWindows } from "@/lib/orders/service-windows-db";
import { FREE_DELIVERY_THRESHOLD, STANDARD_DELIVERY_FEE } from "@/lib/orders/pricing";
import { getPaymentMethodOptions } from "@/lib/payments/policy";
import { whatsappUrl } from "@/lib/utils";
import { describeDbError, prisma } from "@/lib/db/prisma";
import type { AssistantKnowledge } from "./prompts";

const getConfiguredDeliveryAreas = unstable_cache(() => prisma.deliveryZone.findMany({
  where: { isActive: true },
  select: { area: true, city: true },
  orderBy: [{ city: "asc" }, { area: "asc" }],
  take: 100
}), ["chat-delivery-areas"], { revalidate: 300 });

/**
 * Collects the PUBLIC facts the assistant may use. Everything here is already
 * visible on the website; menu and delivery windows come from cross-request
 * caches, so a chat message normally costs no database query.
 *
 * Customer order lookups are handled separately and never enter this prompt.
 */
export async function getAssistantKnowledge(now: Date = new Date()): Promise<AssistantKnowledge> {
  const [menu, windows, deliveryAreas] = await Promise.all([
    readPublicMenu(),
    getServiceWindows().catch((error: unknown) => {
      console.error(`Assistant: delivery windows unavailable (${describeDbError(error)})`);
      return null;
    }),
    getConfiguredDeliveryAreas().catch(() => null)
  ]);

  return {
    now,
    menu,
    windows,
    delivery: { fee: STANDARD_DELIVERY_FEE, freeFrom: FREE_DELIVERY_THRESHOLD },
    deliveryAreas,
    paymentMethods: getPaymentMethodOptions({ orderType: "STANDARD", total: 0 }).map(({ label, available }) => ({ label, available })),
    plans: plans.map(({ name, price, cadence, features }) => ({ name, price, cadence, features })),
    whatsappLink: whatsappUrl("").replace(/\?text=$/, "")
  };
}
