import { z } from "zod";

/**
 * Shapes of the Safepay responses we rely on. The SDK types every call as `any`,
 * so nothing from Safepay is used until it passes one of these. Unknown extra
 * fields are ignored. Shapes checked against the sandbox on 2026-11-24.
 */

export const TRACKER_TOKEN = /^track_[A-Za-z0-9-]{1,100}$/;

const money = z.object({
  currency: z.string().length(3),
  /** Lowest denomination: paisa for PKR (10000 is shown as "Rs.100.00"). */
  amount: z.number().int().nonnegative()
});

const purchaseTotals = z.object({ quote_amount: money });

const tracker = z.object({
  token: z.string().regex(TRACKER_TOKEN),
  environment: z.string(),
  state: z.string().min(1),
  purchase_totals: purchaseTotals.optional()
});

export type SafepayTracker = z.infer<typeof tracker>;

/** POST /order/payments/v3/ (payments.session.setup) */
export const sessionSetupResponseSchema = z.object({
  data: z.object({ tracker: tracker.extend({ purchase_totals: purchaseTotals }) })
});

/** POST /client/passport/v1/token (client.passport.create): a short-lived checkout token. */
export const passportResponseSchema = z.object({ data: z.string().min(16).max(2048) });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * GET /reporter/api/v1/payments/{tracker} (reporter.payments.fetch). The sandbox
 * returns the tracker's fields directly on `data`; the docs show them under
 * `data.tracker`. Both are accepted.
 */
export const reporterPaymentResponseSchema = z.object({
  data: z.preprocess((value) => (isRecord(value) && isRecord(value.tracker) ? value.tracker : value), tracker)
});

/** Webhook delivery. Only identifiers are taken from it; the state is re-fetched from Safepay. */
export const webhookEnvelopeSchema = z.object({
  /** Event id ("evt_…"); used to ignore retried deliveries. */
  token: z.string().min(1).max(200),
  type: z.string().min(1).max(100),
  data: z.object({ tracker: z.string().regex(TRACKER_TOKEN), state: z.string().max(64).optional() })
});

/**
 * Parses a Safepay response, throwing an error that names the failing fields but
 * never echoes values (responses can carry tokens and customer details).
 */
export function parseSafepayResponse<T extends z.ZodTypeAny>(schema: T, value: unknown, label: string): z.output<T> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join(".") || "(root)").join(", ");
    throw new Error(`Unexpected Safepay ${label} response (${fields})`);
  }
  return result.data;
}
