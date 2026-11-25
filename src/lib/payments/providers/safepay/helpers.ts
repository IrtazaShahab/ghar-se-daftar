import type { VerifiedPayment, VerifiedPaymentStatus } from "../../types";
import { isValidHmacSignature } from "../../signature";
import type { SafepayEnvironment } from "./config";
import type { SafepayTracker } from "./schemas";

/**
 * Safepay amounts are in the lowest denomination. Checked in the sandbox: a
 * session for 10000 shows "Pay Rs.100.00". Orders store whole rupees.
 */
export function rupeesToPaisa(rupees: number) {
  if (!Number.isSafeInteger(rupees) || rupees <= 0) {
    throw new Error("Safepay amounts must be a positive whole number of rupees");
  }
  return rupees * 100;
}

/** May return a fraction (e.g. 350.5), which the amount check then rejects as a mismatch. */
export function paisaToRupees(paisa: number) {
  return paisa / 100;
}

const FAILED_STATES = new Set(["TRACKER_CANCELLED", "TRACKER_EXPIRED", "TRACKER_VOIDED", "TRACKER_REVERSED"]);

/**
 * Tracker state → our verdict. Only TRACKER_ENDED ("the tracker has been paid")
 * counts as paid. A declined card attempt leaves the tracker open (the customer
 * can try another card), so it stays pending. Refund and dispute states are
 * handled by an admin, never automatically.
 */
export function trackerStateToStatus(state: string): VerifiedPaymentStatus {
  if (state === "TRACKER_ENDED") return "paid";
  if (FAILED_STATES.has(state)) return "failed";
  return "pending";
}

/**
 * Turns a tracker fetched from Safepay into a verified result, refusing a tracker
 * that isn't the one we asked about or that belongs to the other environment.
 */
export function toVerifiedPayment(
  tracker: SafepayTracker,
  expected: { tracker: string; environment: SafepayEnvironment }
): VerifiedPayment {
  if (tracker.token !== expected.tracker) throw new Error("Safepay returned a different tracker than requested");
  if (tracker.environment !== expected.environment) {
    throw new Error(`Safepay tracker belongs to ${tracker.environment}, expected ${expected.environment}`);
  }

  const status = trackerStateToStatus(tracker.state);
  const quote = tracker.purchase_totals?.quote_amount;
  if (status === "paid" && !quote) throw new Error("Safepay reported a paid tracker without an amount");

  return {
    status,
    // Only compared when paid (see settlement.ts), where it is always present.
    amount: quote ? paisaToRupees(quote.amount) : 0,
    currency: quote?.currency ?? "PKR",
    providerTransactionId: null,
    providerReference: tracker.token,
    // A minimal record for reconciliation: no keys, tokens or customer details.
    raw: {
      source: "safepay.reporter",
      tracker: tracker.token,
      state: tracker.state,
      environment: tracker.environment,
      quoteAmount: quote ?? null,
      checkedAt: new Date().toISOString()
    }
  };
}

/**
 * Safepay signs webhooks with HMAC-SHA512 (hex) using the endpoint's shared
 * secret, in the X-SFPY-SIGNATURE header. Its docs say both "the raw request
 * data" and JSON.stringify(payload), and older SDKs signed only `data`, so each
 * of those forms is accepted. Every form still needs the secret. Webhooks only
 * trigger a server-side re-check of the tracker, so they can never mark a
 * payment paid on their own.
 */
export function verifySafepayWebhookSignature({ rawBody, signature, secret }: { rawBody: string; signature: string | null; secret: string }) {
  if (!signature || !secret) return false;

  const signedForms = [rawBody];
  try {
    const parsed: unknown = JSON.parse(rawBody);
    signedForms.push(JSON.stringify(parsed));
    if (typeof parsed === "object" && parsed !== null && "data" in parsed) {
      signedForms.push(JSON.stringify((parsed as { data: unknown }).data));
    }
  } catch {
    // Not JSON: only the raw body can match (and parsing will reject it later).
  }

  return signedForms.some((body) => isValidHmacSignature({ rawBody: body, signature, secret, algorithm: "sha512", encoding: "hex" }));
}
