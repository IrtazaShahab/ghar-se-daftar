import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getProviderById } from "@/lib/payments/registry";
import { applyVerifiedPayment } from "@/lib/payments/service";
import { readPaymentReturnParams } from "@/lib/payments/return-params";

export const dynamic = "force-dynamic";

/**
 * Payment statuses no provider answer can change. CANCELLED is deliberately not
 * here: a customer can still pay after the order was cancelled, and that must be
 * detected and flagged for a refund.
 */
const SETTLED = new Set(["PAID", "REFUNDED"]);

/**
 * Where a provider sends the customer's browser after checkout:
 * GET /api/payments/return/<provider>?payment=<paymentId>[&outcome=cancelled]
 *
 * The query string is NOT treated as proof of payment. We ask the provider for
 * the transaction's real state server-side, apply that, then show the order.
 */
export async function GET(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider: providerId } = await params;
  const url = new URL(request.url);
  const { paymentId, cancelled } = readPaymentReturnParams(url);
  const provider = getProviderById(providerId);

  const payment = paymentId
    ? await prisma.payment.findUnique({
        where: { id: paymentId },
        select: { id: true, provider: true, status: true, providerReference: true, providerTransactionId: true, order: { select: { orderNumber: true } } }
      })
    : null;

  if (!provider || provider.offline || !payment || payment.provider !== provider.id || !payment.order) {
    return NextResponse.redirect(new URL("/dashboard/customer/orders", url.origin));
  }

  const destination = new URL(`/orders/${payment.order.orderNumber}`, url.origin);
  // Already settled (the webhook got there first, or a page reload): skip the provider call.
  if (SETTLED.has(payment.status)) return NextResponse.redirect(destination);

  try {
    const verified = await provider.verifyPayment({
      paymentId: payment.id,
      providerReference: payment.providerReference,
      providerTransactionId: payment.providerTransactionId
    });
    const updated = await applyVerifiedPayment(payment.id, verified);
    if (updated.status !== "PAID") {
      destination.searchParams.set("payment", cancelled ? "cancelled" : updated.status === "FAILED" ? "failed" : "verifying");
    }
  } catch (error) {
    // The webhook may still confirm the payment; the order page shows the live state.
    console.error(`Payment return verification (${provider.id}) failed:`, error instanceof Error ? error.message : error);
    destination.searchParams.set("payment", cancelled ? "cancelled" : "verifying");
  }

  return NextResponse.redirect(destination);
}
