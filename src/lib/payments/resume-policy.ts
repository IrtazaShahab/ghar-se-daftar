import type { OrderStatus, PaymentStatus } from "@prisma/client";
import { startOfPktDay } from "@/lib/orders/schedule";
import type { VerifiedPaymentStatus } from "./types";

/**
 * Pure rules behind "Complete payment" (see resume.ts), kept free of database
 * and framework imports so they are unit tested.
 */

export const RESUMABLE_PAYMENT_STATUSES: readonly PaymentStatus[] = ["PENDING", "PROCESSING", "FAILED"];

export type ResumeEligibility = { ok: true } | { ok: false; alreadyPaid: boolean; message: string };

/** Whether the customer may (re)start an online payment for this order. */
export function checkResumeEligibility(
  input: {
    orderStatus: OrderStatus;
    orderPaymentStatus: PaymentStatus;
    deliveryDate: Date;
    paymentStatus: PaymentStatus | null;
    provider: { offline: boolean; ready: boolean; canResume: boolean } | null;
  },
  now: Date = new Date()
): ResumeEligibility {
  if (input.orderPaymentStatus === "PAID" || input.paymentStatus === "PAID") {
    return { ok: false, alreadyPaid: true, message: "This order is already paid." };
  }
  if (!input.paymentStatus || !input.provider || input.provider.offline || !input.provider.canResume) {
    return { ok: false, alreadyPaid: false, message: "This order isn't paid online." };
  }
  if (input.orderStatus !== "PENDING" || !RESUMABLE_PAYMENT_STATUSES.includes(input.paymentStatus)) {
    return { ok: false, alreadyPaid: false, message: "This order can no longer be paid online. Please contact us on WhatsApp." };
  }
  if (input.deliveryDate.getTime() < startOfPktDay(now).getTime()) {
    return { ok: false, alreadyPaid: false, message: "This order's delivery date has passed. Please place a new order." };
  }
  if (!input.provider.ready) {
    return { ok: false, alreadyPaid: false, message: "Card payments are unavailable right now. Please try again shortly or message us on WhatsApp." };
  }
  return { ok: true };
}

export type NextAttempt = "paid" | "reuse" | "new" | "needs_review";

/**
 * After verifying the current attempt with the provider: what to do next.
 * - paid and accepted → nothing to pay;
 * - paid but NOT accepted (amount mismatch, cancelled order) → an admin must
 *   look; opening another checkout could charge the customer twice;
 * - still open → send the customer back to the same attempt;
 * - dead (cancelled/expired) or never started → a new attempt.
 */
export function decideNextAttempt(current: { hasReference: boolean; appliedStatus: PaymentStatus | null; verified: VerifiedPaymentStatus | null }): NextAttempt {
  if (!current.hasReference) return "new";
  if (current.appliedStatus === "PAID") return "paid";
  if (current.verified === "paid") return "needs_review";
  if (current.verified === "pending") return "reuse";
  return "new";
}
