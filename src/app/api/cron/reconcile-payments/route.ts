import { NextResponse } from "next/server";
import { reconcileUnsettledPayments } from "@/lib/payments/reconcile";
import { isAuthorizedCronRequest, readCronSecret } from "@/lib/security/cron-auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/cron/reconcile-payments — scheduled safety net for online payments.
 * Re-checks card payments still waiting for confirmation (older than 5 minutes,
 * so customers still on the checkout page are left alone) with the provider, in
 * case both the browser return and the webhook were missed. Requires
 * `Authorization: Bearer <CRON_SECRET>`; returns counts only.
 */
export async function GET(request: Request) {
  const secret = readCronSecret();
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  if (!isAuthorizedCronRequest(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const summary = await reconcileUnsettledPayments({ minIdleMs: 5 * 60_000, limit: 20, timeBudgetMs: 45_000 });
  if (summary.checked > 0) console.info("[payments] reconciliation:", JSON.stringify(summary));
  return NextResponse.json(summary);
}
