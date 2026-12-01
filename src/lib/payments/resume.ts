import type { OrderStatus, PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getAppUrl } from "@/lib/app-url";
import { runAfter } from "@/lib/run-after";
import { getProviderById } from "./registry";
import { paymentCallbackUrls } from "./return-params";
import { applyVerifiedPayment, metadataObject } from "./service";
import type { VerifiedPaymentStatus } from "./types";
import { RESUMABLE_PAYMENT_STATUSES, checkResumeEligibility, decideNextAttempt } from "./resume-policy";

/**
 * "Complete payment" for an unpaid online order (card payment cancelled, declined
 * or never finished). Duplicate charges are prevented by keeping ONE open
 * provider attempt per order:
 * - the current attempt is verified with the provider first; if it was paid, the
 *   order is simply confirmed and no new checkout is opened;
 * - if it is still open, the customer goes back to that same attempt (a Safepay
 *   tracker can be paid only once);
 * - only an attempt the provider reports as dead (cancelled/expired) is replaced,
 *   with a compare-and-set so two clicks can't open two attempts.
 */

/** For pages: show "Complete payment" on this order? (The action re-checks everything.) */
export function canCompletePaymentOnline(order: {
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  deliveryDate: Date;
  payments: ReadonlyArray<{ provider: string; status: PaymentStatus }>;
}) {
  const payment = order.payments[0] ?? null;
  const provider = payment ? getProviderById(payment.provider) : null;
  return checkResumeEligibility({
    orderStatus: order.status,
    orderPaymentStatus: order.paymentStatus,
    deliveryDate: order.deliveryDate,
    paymentStatus: payment?.status ?? null,
    provider: provider ? { offline: provider.offline, ready: provider.getStatus().state === "ready", canResume: Boolean(provider.resumePayment) } : null
  }).ok;
}

export type ResumeResult = { ok: true; redirectTo: string } | { ok: false; error: string };

export async function resumeOrderPayment(userId: string, orderNumber: string): Promise<ResumeResult> {
  const order = await prisma.order.findFirst({
    where: { orderNumber: orderNumber.toUpperCase(), userId },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      paymentStatus: true,
      deliveryDate: true,
      customerName: true,
      customerEmail: true,
      customerPhone: true,
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { id: true, provider: true, status: true, amount: true, currency: true, providerReference: true, providerTransactionId: true, metadata: true }
      }
    }
  });
  if (!order) return { ok: false, error: "We couldn't find that order on your account." };

  const orderPage = `/orders/${order.orderNumber}`;
  const payment = order.payments[0] ?? null;
  const provider = payment ? getProviderById(payment.provider) : null;
  const eligibility = checkResumeEligibility({
    orderStatus: order.status,
    orderPaymentStatus: order.paymentStatus,
    deliveryDate: order.deliveryDate,
    paymentStatus: payment?.status ?? null,
    provider: provider ? { offline: provider.offline, ready: provider.getStatus().state === "ready", canResume: Boolean(provider.resumePayment) } : null
  });
  if (!eligibility.ok) return eligibility.alreadyPaid ? { ok: true, redirectTo: orderPage } : { ok: false, error: eligibility.message };
  if (!payment || !provider?.resumePayment) return { ok: false, error: "This order isn't paid online." };
  if (payment.currency !== "PKR") return { ok: false, error: "This order can't be paid online. Please contact us on WhatsApp." };

  // 1. Ask the provider about the current attempt before opening any checkout.
  let verifiedStatus: VerifiedPaymentStatus | null = null;
  let appliedStatus: PaymentStatus | null = null;
  if (payment.providerReference) {
    const verified = await provider.verifyPayment({
      paymentId: payment.id,
      providerReference: payment.providerReference,
      providerTransactionId: payment.providerTransactionId
    });
    verifiedStatus = verified.status;
    appliedStatus = (await applyVerifiedPayment(payment.id, verified)).status;
  }

  const next = decideNextAttempt({ hasReference: Boolean(payment.providerReference), appliedStatus, verified: verifiedStatus });
  if (next === "paid") return { ok: true, redirectTo: orderPage };
  if (next === "needs_review") {
    return { ok: false, error: "We received a payment for this order that our team needs to check. Please message us on WhatsApp; don't pay again." };
  }

  const urls = paymentCallbackUrls(getAppUrl(), provider.id, payment.id);

  // 2a. Still open: back to the same attempt.
  if (next === "reuse" && payment.providerReference) {
    const init = await provider.resumePayment({ providerReference: payment.providerReference, orderNumber: order.orderNumber, ...urls });
    if (init.kind !== "redirect") throw new Error(`Unsupported payment resume: ${init.kind}`);
    audit(userId, payment.id, { orderNumber: order.orderNumber, attempt: "resumed" });
    return { ok: true, redirectTo: init.redirectUrl };
  }

  // 2b. The attempt can't be paid any more (or never started): open a new one on the same payment record.
  const init = await provider.initializePayment({
    paymentId: payment.id,
    orderNumber: order.orderNumber,
    amount: payment.amount,
    currency: "PKR",
    customer: { name: order.customerName, email: order.customerEmail, phone: order.customerPhone },
    ...urls
  });
  if (init.kind !== "redirect") throw new Error(`Unsupported payment initialisation: ${init.kind}`);

  const metadata = metadataObject(payment.metadata);
  const previous = Array.isArray(metadata.previousReferences) ? metadata.previousReferences : [];
  const claimed = await prisma.payment.updateMany({
    where: { id: payment.id, providerReference: payment.providerReference, status: { in: [...RESUMABLE_PAYMENT_STATUSES] } },
    data: {
      providerReference: init.providerReference,
      status: "PROCESSING",
      failureReason: null,
      metadata: { ...metadata, previousReferences: payment.providerReference ? [...previous, payment.providerReference] : previous } as Prisma.InputJsonValue
    }
  });
  if (claimed.count !== 1) {
    // Another click or tab started an attempt first; never hand out a second one.
    return { ok: false, error: "A payment for this order was just started in another window. Please refresh this page." };
  }
  await prisma.order.updateMany({ where: { id: order.id, paymentStatus: { notIn: ["PAID", "REFUNDED"] } }, data: { paymentStatus: "PROCESSING" } });
  audit(userId, payment.id, { orderNumber: order.orderNumber, attempt: "new", replaced: payment.providerReference });
  return { ok: true, redirectTo: init.redirectUrl };
}

function audit(actorId: string, paymentId: string, metadata: Prisma.InputJsonValue) {
  runAfter(() =>
    prisma.auditLog.create({ data: { actorId, action: "PAYMENT_RETRY_STARTED", entity: "Payment", entityId: paymentId, metadata } }).catch(() => undefined)
  );
}
