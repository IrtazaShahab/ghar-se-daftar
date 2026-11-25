import type { OrderStatus, PaymentStatus } from "@prisma/client";
import type { VerifiedPayment } from "./types";

export const REFUND_REQUIRED_REASON = "Paid after the order was cancelled: refund required";

export type SettlementInput = {
  paymentStatus: PaymentStatus;
  amount: number;
  currency: string;
  orderStatus: OrderStatus | null;
};

export type Settlement =
  /** Nothing to write. `refundRequired` is true for money held against a cancelled order. */
  | { kind: "unchanged"; refundRequired: boolean }
  | { kind: "update"; status: PaymentStatus; failureReason: string | null; refundRequired: boolean; confirmOrder: boolean };

/**
 * What a provider-verified result does to a payment. Pure, so the rules are unit tested:
 * - a settled payment (PAID / REFUNDED) is never changed;
 * - a paid amount or currency that differs from the order is FAILED, never PAID;
 * - money captured for a cancelled order is recorded as PAID and flagged for a
 *   manual refund; the cancelled order is never revived or confirmed;
 * - a cancelled order whose payment didn't go through stays as it is;
 * - otherwise a verified payment confirms a PENDING order.
 */
export function decideSettlement(current: SettlementInput, verified: VerifiedPayment): Settlement {
  const orderCancelled = current.orderStatus === "CANCELLED" || current.paymentStatus === "CANCELLED";

  if (current.paymentStatus === "PAID" || current.paymentStatus === "REFUNDED") {
    return { kind: "unchanged", refundRequired: current.paymentStatus === "PAID" && orderCancelled };
  }

  let status: PaymentStatus = verified.status === "paid" ? "PAID" : verified.status === "failed" ? "FAILED" : "PROCESSING";
  if (orderCancelled && status !== "PAID") return { kind: "unchanged", refundRequired: false };

  let failureReason: string | null = null;
  if (status === "PAID" && (verified.amount !== current.amount || verified.currency !== current.currency)) {
    status = "FAILED";
    failureReason = `Amount mismatch: expected ${current.currency} ${current.amount}, provider reported ${verified.currency} ${verified.amount}`;
  }

  if (orderCancelled) {
    // The provider captured money (possibly even a wrong amount) for an order that no longer exists.
    return {
      kind: "update",
      status,
      failureReason: failureReason ? `${failureReason}. ${REFUND_REQUIRED_REASON}` : REFUND_REQUIRED_REASON,
      refundRequired: true,
      confirmOrder: false
    };
  }

  return { kind: "update", status, failureReason, refundRequired: false, confirmOrder: status === "PAID" && current.orderStatus === "PENDING" };
}
