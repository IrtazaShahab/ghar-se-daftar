import type { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getProviderById, listProviders } from "./registry";
import { applyVerifiedPayment } from "./service";

/**
 * Re-asking the provider about online payments that aren't settled yet. This is
 * the safety net behind the browser return and the webhook: if both are missed
 * (tab closed, network drop, webhook not configured locally), a paid card
 * payment is still found and the order confirmed. Every path here settles only
 * from the provider's own record, through applyVerifiedPayment.
 */

const UNSETTLED: PaymentStatus[] = ["PENDING", "PROCESSING"];
/** Anything not settled may be re-checked by an admin. CANCELLED is included so money captured after a cancellation is found. */
const RECHECKABLE = new Set<PaymentStatus>(["PENDING", "PROCESSING", "FAILED", "CANCELLED"]);
const DAY_MS = 24 * 60 * 60 * 1000;

function onlineProviderIds() {
  return listProviders()
    .filter((provider) => !provider.offline)
    .map((provider) => provider.id);
}

export type RecheckResult =
  | { ok: true; status: PaymentStatus; previousStatus: PaymentStatus; changed: boolean }
  | { ok: false; error: string };

/** One payment, verified with its provider now. Provider/network errors are thrown to the caller. */
export async function recheckOnlinePayment(paymentId: string): Promise<RecheckResult> {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: { id: true, provider: true, status: true, providerReference: true, providerTransactionId: true }
  });
  if (!payment) return { ok: false, error: "Payment not found." };

  const provider = getProviderById(payment.provider);
  if (!provider || provider.offline) return { ok: false, error: "Only online payments can be re-checked with the provider." };
  if (!RECHECKABLE.has(payment.status)) return { ok: true, status: payment.status, previousStatus: payment.status, changed: false };
  if (!payment.providerReference) {
    return { ok: false, error: "This payment never reached the provider (checkout didn't start), so there is nothing to re-check." };
  }

  const verified = await provider.verifyPayment({
    paymentId: payment.id,
    providerReference: payment.providerReference,
    providerTransactionId: payment.providerTransactionId
  });
  const updated = await applyVerifiedPayment(payment.id, verified);
  return { ok: true, status: updated.status, previousStatus: payment.status, changed: updated.status !== payment.status };
}

export type ReconcileSummary = { checked: number; paid: number; failed: number; stillPending: number; errors: number };

/**
 * Re-checks unsettled online payments, oldest-checked first. Each check that
 * finds the payment still open records the verification, which moves it to the
 * back of the queue, so a batch limit never starves later payments.
 */
export async function reconcileUnsettledPayments({
  minIdleMs,
  maxAgeMs = 7 * DAY_MS,
  limit = 20,
  timeBudgetMs = 45_000
}: {
  /** Skip payments touched more recently than this (the customer may still be on the checkout page). */
  minIdleMs: number;
  /** Stop looking at attempts older than this; an admin can still re-check them one by one. */
  maxAgeMs?: number;
  limit?: number;
  /** Don't start another provider call after this long (keeps cron runs inside their time limit). */
  timeBudgetMs?: number;
}): Promise<ReconcileSummary> {
  const startedAt = Date.now();
  const candidates = await prisma.payment.findMany({
    where: {
      provider: { in: onlineProviderIds() },
      status: { in: UNSETTLED },
      providerReference: { not: null },
      createdAt: { gte: new Date(startedAt - maxAgeMs) },
      updatedAt: { lte: new Date(startedAt - minIdleMs) }
    },
    orderBy: { updatedAt: "asc" },
    take: limit,
    select: { id: true }
  });

  const summary: ReconcileSummary = { checked: 0, paid: 0, failed: 0, stillPending: 0, errors: 0 };
  for (const { id } of candidates) {
    if (Date.now() - startedAt > timeBudgetMs) break;
    summary.checked += 1;
    try {
      const result = await recheckOnlinePayment(id);
      if (!result.ok) summary.errors += 1;
      else if (result.status === "PAID") summary.paid += 1;
      else if (result.status === "FAILED") summary.failed += 1;
      else summary.stillPending += 1;
    } catch (error) {
      summary.errors += 1;
      console.error(`Payment reconciliation (${id}) failed:`, error instanceof Error ? error.message : error);
    }
  }
  return summary;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Customer order page: if this customer's order has an online payment still
 * waiting for confirmation, ask the provider again (at most every `minIdleMs`
 * per payment). Never throws and never holds the page longer than `waitMs`; a
 * slower check finishes in the background and shows on the next refresh.
 */
export async function recheckCustomerOrderPayment(
  orderNumber: string,
  userId: string,
  { minIdleMs = 20_000, waitMs = 6_000 }: { minIdleMs?: number; waitMs?: number } = {}
) {
  try {
    const payment = await prisma.payment.findFirst({
      where: {
        order: { orderNumber: orderNumber.toUpperCase(), userId },
        provider: { in: onlineProviderIds() },
        status: { in: UNSETTLED },
        providerReference: { not: null },
        updatedAt: { lte: new Date(Date.now() - minIdleMs) }
      },
      orderBy: { createdAt: "desc" },
      select: { id: true }
    });
    if (!payment) return;

    const check = recheckOnlinePayment(payment.id).catch((error: unknown) => {
      console.error(`Order page payment re-check (${payment.id}) failed:`, error instanceof Error ? error.message : error);
    });
    await Promise.race([check, sleep(waitMs)]);
  } catch (error) {
    console.error("Order page payment re-check failed:", error instanceof Error ? error.message : error);
  }
}
