import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { PaymentProvider, VerifiedPayment } from "./types";
import { WebhookVerificationError } from "./errors";
import { decideSettlement } from "./settlement";
import { notifyRefundRequired, notifyVerifiedPayment } from "@/lib/notifications/orders";

/**
 * Applies a provider-verified result to a payment. This is the only code path
 * that marks an online payment PAID, and it is idempotent: re-applying the same
 * result (duplicate webhook, return URL after webhook) changes nothing. The
 * rules themselves live in settlement.ts.
 */
export async function applyVerifiedPayment(paymentId: string, verified: VerifiedPayment) {
  const { payment: updated, refundRequired } = await applyVerifiedPaymentToDatabase(paymentId, verified);
  // Emails run only after the database commit and never throw. A payment for a
  // cancelled order alerts admins instead of thanking the customer.
  if (updated.orderId) {
    if (refundRequired) await notifyRefundRequired(updated.orderId, updated.id);
    else if (updated.status === "PAID") await notifyVerifiedPayment(updated.orderId);
  }
  return updated;
}

/** A payment's metadata as a plain object (it is always written as one). */
export function metadataObject(value: Prisma.JsonValue | null): Prisma.JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
}

async function applyVerifiedPaymentToDatabase(paymentId: string, verified: VerifiedPayment) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: { order: { select: { id: true, status: true } } }
    });
    if (!payment) throw new Error(`Payment ${paymentId} not found`);

    // A result for an earlier attempt (the customer has since started a new one)
    // must not overwrite the current attempt.
    if (verified.providerReference && payment.providerReference && verified.providerReference !== payment.providerReference) {
      return { payment, refundRequired: false };
    }

    const settlement = decideSettlement(
      { paymentStatus: payment.status, amount: payment.amount, currency: payment.currency, orderStatus: payment.order?.status ?? null },
      verified
    );
    if (settlement.kind === "unchanged") return { payment, refundRequired: settlement.refundRequired };

    // Compare-and-set on the status we just read: when the webhook and the return
    // URL verify at the same moment, only one of them applies the result.
    // Compare-and-set also on the reference, so a new attempt started meanwhile is left alone.
    const claimed = await tx.payment.updateMany({
      where: { id: payment.id, status: payment.status, providerReference: payment.providerReference },
      data: {
        status: settlement.status,
        failureReason: settlement.failureReason,
        providerTransactionId: verified.providerTransactionId ?? payment.providerTransactionId,
        providerReference: verified.providerReference ?? payment.providerReference,
        paidAt: settlement.status === "PAID" ? new Date() : null,
        // Merged so earlier notes (refund flag, previous attempts) survive re-checks.
        metadata: {
          ...metadataObject(payment.metadata),
          lastVerification: verified.raw as Prisma.InputJsonValue,
          ...(settlement.refundRequired ? { refundRequired: true } : {})
        }
      }
    });
    if (claimed.count !== 1) {
      const current = await tx.payment.findUniqueOrThrow({ where: { id: payment.id } });
      return { payment: current, refundRequired: false };
    }

    if (payment.order) {
      // Cancelled orders keep PAID here so the refund stays visible in /admin/payments.
      await tx.order.update({ where: { id: payment.order.id }, data: { paymentStatus: settlement.status } });

      // A verified online payment confirms a pending order automatically (once).
      if (settlement.confirmOrder) {
        const confirmed = await tx.order.updateMany({
          where: { id: payment.order.id, status: "PENDING" },
          data: { status: "CONFIRMED", confirmedAt: new Date() }
        });
        if (confirmed.count === 1) {
          await tx.orderStatusHistory.create({
            data: { orderId: payment.order.id, fromStatus: "PENDING", toStatus: "CONFIRMED", note: `Payment verified by ${payment.provider}` }
          });
        }
      }
    }

    const updated = await tx.payment.findUniqueOrThrow({ where: { id: payment.id } });
    return { payment: updated, refundRequired: settlement.refundRequired };
  });
}

export type WebhookOutcome =
  | { ok: true; duplicate: boolean }
  | { ok: false; status: 400 | 401 | 404; error: string };

/**
 * Verifies, de-duplicates and applies one provider webhook delivery.
 * Each (provider, eventId) is stored once; retries return `duplicate: true`.
 */
export async function processPaymentWebhook(provider: PaymentProvider, request: { headers: Headers; rawBody: string }): Promise<WebhookOutcome> {
  let result;
  try {
    result = await provider.handleWebhook(request);
  } catch (error) {
    if (error instanceof WebhookVerificationError) return { ok: false, status: 401, error: "Invalid signature" };
    console.error(`Payment webhook (${provider.id}) rejected:`, error instanceof Error ? error.message : error);
    return { ok: false, status: 400, error: "Webhook could not be processed" };
  }

  const payment = result.paymentId
    ? await prisma.payment.findUnique({ where: { id: result.paymentId }, select: { id: true, provider: true } })
    : result.providerReference
      ? await prisma.payment.findFirst({ where: { provider: provider.id, providerReference: result.providerReference }, select: { id: true, provider: true } })
      : null;

  if (!payment || payment.provider !== provider.id) {
    return { ok: false, status: 404, error: "Unknown payment" };
  }

  try {
    await prisma.paymentEvent.create({
      data: {
        provider: provider.id,
        eventId: result.eventId,
        eventType: result.eventType,
        paymentId: payment.id,
        payload: result.verified.raw as Prisma.InputJsonValue
      }
    });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;

    // Seen before: skip if it was fully applied, otherwise retry applying it.
    const existing = await prisma.paymentEvent.findUnique({
      where: { provider_eventId: { provider: provider.id, eventId: result.eventId } },
      select: { processedAt: true }
    });
    if (existing?.processedAt) return { ok: true, duplicate: true };
  }

  await applyVerifiedPayment(payment.id, result.verified);
  await prisma.paymentEvent.update({
    where: { provider_eventId: { provider: provider.id, eventId: result.eventId } },
    data: { processedAt: new Date() }
  });

  return { ok: true, duplicate: false };
}
