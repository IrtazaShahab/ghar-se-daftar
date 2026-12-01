"use server";

import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/get-user";
import { PaymentProviderNotReadyError } from "@/lib/payments/errors";
import { resumeOrderPayment, type ResumeResult } from "@/lib/payments/resume";
import { devRateLimit } from "@/lib/security/rate-limit";

const orderNumberSchema = z.string().trim().min(3).max(40).regex(/^[A-Za-z0-9-]+$/);

/**
 * "Complete payment" on an unpaid card order. Owner-scoped: the order is looked
 * up by number AND the signed-in customer. See resumeOrderPayment for how a
 * second charge is prevented.
 */
export async function resumeOrderPaymentAction(orderNumber: string): Promise<ResumeResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please log in to pay for your order." };

  const parsed = orderNumberSchema.safeParse(orderNumber);
  if (!parsed.success) return { ok: false, error: "We couldn't find that order on your account." };

  if (!devRateLimit(`resume-payment:${user.id}`, 5, 60_000).ok) {
    return { ok: false, error: "Too many attempts. Please wait a minute and try again." };
  }

  try {
    return await resumeOrderPayment(user.id, parsed.data);
  } catch (error) {
    if (error instanceof PaymentProviderNotReadyError) {
      return { ok: false, error: "Card payments are unavailable right now. Please try again shortly or message us on WhatsApp." };
    }
    console.error("Resume payment error:", error instanceof Error ? error.message : error);
    return { ok: false, error: "We couldn't open the payment page. Please try again, or message us on WhatsApp." };
  }
}
