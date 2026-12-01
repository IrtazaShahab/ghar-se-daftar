import { z } from "zod";
import { deliverySlotLabel, formatDay, PAYMENT_STATUS_LABELS } from "@/lib/orders/format";
import { getCustomerOrderSummary } from "@/lib/orders/queries";
import { ORDER_STATUS_LABELS } from "@/lib/orders/status";
import type { ChatTurn } from "./chat-request";
import { AssistantError } from "./gemini";

const lookupSchema = z.object({
  language: z.enum(["en", "roman-urdu", "ur"]),
  orderNumber: z.string().trim().toUpperCase().regex(/^GSD-[A-Z0-9]{6}$/).optional()
}).strict();

export async function resolveOrderLookup(args: unknown, turns: ChatTurn[]) {
  const parsed = lookupSchema.safeParse(args);
  if (!parsed.success) throw new AssistantError("upstream");
  const { language, orderNumber } = parsed.data;
  const references = turns.flatMap((turn) =>
    turn.role === "user" ? [...turn.content.toUpperCase().matchAll(/\bGSD-[A-Z0-9-]+\b/g)].map(([ref]) => ref) : []
  );
  const reply = (en: string, romanUrdu: string, ur: string) => ({ en, "roman-urdu": romanUrdu, ur })[language];
  if (orderNumber ? !references.includes(orderNumber) : references.length > 0) {
    return reply("Which order do you mean? Please share its GSD order number.", "Kis order ka status chahiye? Us ka GSD order number bhejein.", "آپ کس آرڈر کا اسٹیٹس جاننا چاہتے ہیں؟ اس کا GSD آرڈر نمبر بتائیں۔");
  }

  const { getCurrentUser } = await import("@/lib/auth/get-user");
  const customer = await getCurrentUser();
  if (customer?.role !== "CUSTOMER") {
    return reply("Sign in at /login to check your order.", "Apna order check karne ke liye /login par sign in karein.", "اپنا آرڈر دیکھنے کے لیے /login پر سائن اِن کریں۔");
  }

  const order = await getCustomerOrderSummary(customer.id, orderNumber);
  if (!order) {
    return reply("I couldn't find that order in your account. Check /dashboard/customer/orders.", "Aap ke account mein yeh order nahi mila. /dashboard/customer/orders dekhein.", "یہ آرڈر آپ کے اکاؤنٹ میں نہیں ملا۔ /dashboard/customer/orders دیکھیں۔");
  }

  const orderLabel = ORDER_STATUS_LABELS[order.status];
  const paymentLabel = PAYMENT_STATUS_LABELS[order.paymentStatus];
  const slot = order.deliverySlot ? deliverySlotLabel(order.deliverySlot) : null;
  const scheduled = [formatDay(order.deliveryDate), slot].filter(Boolean).join(", ");
  const showSchedule = order.status !== "CANCELLED" && order.status !== "DELIVERED";
  const path = `/orders/${order.orderNumber}`;
  return reply(
    `Order ${order.orderNumber} is **${orderLabel}**. Payment: **${paymentLabel}**.${showSchedule ? ` Scheduled delivery: ${scheduled} (Pakistan time).` : ""} View details at ${path}.`,
    `Order ${order.orderNumber} ka status **${orderLabel}** hai. Payment status **${paymentLabel}** hai.${showSchedule ? ` Delivery ${scheduled} (Pakistan time) ke liye schedule hai.` : ""} Tafseel ke liye ${path} dekhein.`,
    `آرڈر ${order.orderNumber} کا اسٹیٹس **${orderLabel}** ہے۔ ادائیگی کا اسٹیٹس **${paymentLabel}** ہے۔${showSchedule ? ` ڈیلیوری کا مقررہ وقت: ${scheduled} (پاکستانی وقت)۔` : ""} تفصیل کے لیے ${path} دیکھیں۔`
  );
}
