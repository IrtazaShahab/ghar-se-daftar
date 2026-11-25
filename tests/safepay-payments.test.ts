import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readSafepayConfig } from "../src/lib/payments/providers/safepay/config";
import { paisaToRupees, rupeesToPaisa, toVerifiedPayment, trackerStateToStatus, verifySafepayWebhookSignature } from "../src/lib/payments/providers/safepay/helpers";
import {
  parseSafepayResponse,
  passportResponseSchema,
  reporterPaymentResponseSchema,
  sessionSetupResponseSchema,
  webhookEnvelopeSchema
} from "../src/lib/payments/providers/safepay/schemas";
import { safepayProvider } from "../src/lib/payments/providers/safepay/provider";
import { WebhookVerificationError } from "../src/lib/payments/errors";
import { decideSettlement, REFUND_REQUIRED_REASON } from "../src/lib/payments/settlement";
import { readPaymentReturnParams } from "../src/lib/payments/return-params";
import { getPaymentMethodOptions, requiresVerifiedPaymentToConfirm } from "../src/lib/payments/policy";
import { getProviderForMethod } from "../src/lib/payments/registry";
import type { VerifiedPayment } from "../src/lib/payments/types";

const TRACKER = "track_1de2f186-7038-4a8d-a720-098434446d13";
const SANDBOX_ENV = {
  SAFEPAY_ENVIRONMENT: "sandbox",
  SAFEPAY_HOST: "https://sandbox.api.getsafepay.com",
  SAFEPAY_PUBLIC_KEY: "sec_test_public",
  SAFEPAY_SECRET_KEY: "test_secret"
};

/** Runs `fn` with process.env temporarily extended, then restores it. */
async function withEnv(values: Record<string, string | undefined>, fn: () => unknown | Promise<unknown>) {
  const saved = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    await fn();
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

describe("safepay amounts", () => {
  it("sends paisa (sandbox shows 10000 as Rs.100.00) and reads paisa back", () => {
    assert.equal(rupeesToPaisa(100), 10000);
    assert.equal(rupeesToPaisa(1250), 125000);
    assert.equal(paisaToRupees(10000), 100);
    assert.equal(paisaToRupees(35050), 350.5, "a fraction surfaces as a mismatch, never rounds into a match");
  });

  it("refuses amounts that aren't positive whole rupees", () => {
    for (const bad of [0, -5, 10.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) {
      assert.throws(() => rupeesToPaisa(bad));
    }
  });
});

describe("safepay tracker states", () => {
  it("only TRACKER_ENDED is paid", () => {
    assert.equal(trackerStateToStatus("TRACKER_ENDED"), "paid");
    for (const state of ["TRACKER_STARTED", "TRACKER_AUTHORIZED", "TRACKER_ENROLLED", "TRACKER_REFUNDED", "TRACKER_PARTIAL_REFUND", "TRACKER_DISPUTED", "SOMETHING_NEW"]) {
      assert.equal(trackerStateToStatus(state), "pending", state);
    }
    for (const state of ["TRACKER_CANCELLED", "TRACKER_EXPIRED", "TRACKER_VOIDED", "TRACKER_REVERSED"]) {
      assert.equal(trackerStateToStatus(state), "failed", state);
    }
  });
});

describe("safepay configuration", () => {
  it("accepts a consistent sandbox setup without a webhook secret", () => {
    const result = readSafepayConfig(SANDBOX_ENV);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.config.host, "https://sandbox.api.getsafepay.com");
      assert.equal(result.config.webhookSecret, null);
    }
  });

  it("reports missing variables by name", () => {
    const result = readSafepayConfig({});
    assert.equal(result.ok, false);
    if (!result.ok) assert.deepEqual(result.missingEnv, ["SAFEPAY_PUBLIC_KEY", "SAFEPAY_SECRET_KEY", "SAFEPAY_HOST", "SAFEPAY_ENVIRONMENT"]);
  });

  it("never mixes sandbox and production", () => {
    const mismatched = [
      { ...SANDBOX_ENV, SAFEPAY_HOST: "https://api.getsafepay.com" },
      { ...SANDBOX_ENV, SAFEPAY_ENVIRONMENT: "production", SAFEPAY_WEBHOOK_SECRET: "whsec" },
      { ...SANDBOX_ENV, SAFEPAY_HOST: "http://sandbox.api.getsafepay.com" },
      { ...SANDBOX_ENV, SAFEPAY_HOST: "https://sandbox.api.getsafepay.com/order" },
      { ...SANDBOX_ENV, SAFEPAY_ENVIRONMENT: "development" },
      { ...SANDBOX_ENV, VERCEL_ENV: "production" }
    ];
    for (const env of mismatched) assert.equal(readSafepayConfig(env).ok, false, JSON.stringify(env));
  });

  it("requires the webhook secret in production", () => {
    const production = { ...SANDBOX_ENV, SAFEPAY_ENVIRONMENT: "production", SAFEPAY_HOST: "https://api.getsafepay.com" };
    const without = readSafepayConfig(production);
    assert.equal(without.ok, false);
    if (!without.ok) assert.deepEqual(without.missingEnv, ["SAFEPAY_WEBHOOK_SECRET"]);
    assert.equal(readSafepayConfig({ ...production, SAFEPAY_WEBHOOK_SECRET: "whsec", VERCEL_ENV: "production" }).ok, true);
  });

  it("never echoes key values in its messages", () => {
    const result = readSafepayConfig({ ...SANDBOX_ENV, SAFEPAY_SECRET_KEY: SANDBOX_ENV.SAFEPAY_PUBLIC_KEY, SAFEPAY_HOST: "https://evil.example" });
    assert.equal(result.ok, false);
    if (!result.ok) assert.doesNotMatch(result.problems.join(" "), /sec_test_public|evil\.example/);
  });
});

describe("safepay response validation", () => {
  // Trimmed from real sandbox responses (keys and checkout secrets removed).
  const sessionResponse = {
    data: {
      tracker: {
        token: TRACKER,
        environment: "sandbox",
        state: "TRACKER_STARTED",
        purchase_totals: { quote_amount: { currency: "PKR", amount: 10000 }, base_amount: { currency: "PKR", amount: 10000 } }
      },
      capabilities: { CYBERSOURCE: true }
    },
    status: { errors: [], message: "success" }
  };
  const reporterFlat = {
    ok: true,
    data: { token: TRACKER, environment: "sandbox", state: "TRACKER_ENDED", purchase_totals: { quote_amount: { currency: "PKR", amount: 45000 } } }
  };

  it("parses the session, token and lookup responses", () => {
    assert.equal(parseSafepayResponse(sessionSetupResponseSchema, sessionResponse, "session").data.tracker.token, TRACKER);
    assert.equal(parseSafepayResponse(passportResponseSchema, { data: "x".repeat(76) }, "token").data.length, 76);
    assert.equal(parseSafepayResponse(reporterPaymentResponseSchema, reporterFlat, "lookup").data.state, "TRACKER_ENDED");
    // The documented shape (fields under data.tracker) is accepted too.
    const nested = { data: { tracker: reporterFlat.data, action: { token: "act_1" } } };
    assert.equal(parseSafepayResponse(reporterPaymentResponseSchema, nested, "lookup").data.token, TRACKER);
  });

  it("rejects malformed responses without echoing their contents", () => {
    assert.throws(() => parseSafepayResponse(passportResponseSchema, { data: "" }, "token"), /Unexpected Safepay token response \(data\)/);
    assert.throws(
      () => parseSafepayResponse(sessionSetupResponseSchema, { data: { tracker: { ...sessionResponse.data.tracker, token: "cks_secret_value" } } }, "session"),
      (error: Error) => error.message.includes("data.tracker.token") && !error.message.includes("cks_secret_value")
    );
    assert.throws(() => parseSafepayResponse(reporterPaymentResponseSchema, { data: { ...reporterFlat.data, purchase_totals: { quote_amount: { currency: "PKR", amount: 1.5 } } } }, "lookup"));
  });

  it("turns a paid tracker into a verified payment in rupees", () => {
    const tracker = parseSafepayResponse(reporterPaymentResponseSchema, reporterFlat, "lookup").data;
    const verified = toVerifiedPayment(tracker, { tracker: TRACKER, environment: "sandbox" });
    assert.equal(verified.status, "paid");
    assert.equal(verified.amount, 450);
    assert.equal(verified.currency, "PKR");
    assert.equal(verified.providerReference, TRACKER);
  });

  it("refuses another tracker, the other environment, or a paid tracker without an amount", () => {
    const tracker = parseSafepayResponse(reporterPaymentResponseSchema, reporterFlat, "lookup").data;
    assert.throws(() => toVerifiedPayment(tracker, { tracker: "track_other", environment: "sandbox" }), /different tracker/);
    assert.throws(() => toVerifiedPayment(tracker, { tracker: TRACKER, environment: "production" }), /belongs to sandbox/);
    assert.throws(() => toVerifiedPayment({ ...tracker, purchase_totals: undefined }, { tracker: TRACKER, environment: "sandbox" }), /without an amount/);
  });
});

describe("safepay webhook signatures", () => {
  const secret = "whsec_test";
  const body = JSON.stringify({ token: "evt_1", type: "payment.succeeded", data: { tracker: TRACKER, state: "TRACKER_ENDED" } });
  const sign = (value: string, key = secret, algorithm = "sha512") => createHmac(algorithm, key).update(value).digest("hex");

  it("accepts HMAC-SHA512 hex of the raw body (any case) or of the data object", () => {
    assert.equal(verifySafepayWebhookSignature({ rawBody: body, signature: sign(body), secret }), true);
    assert.equal(verifySafepayWebhookSignature({ rawBody: body, signature: sign(body).toUpperCase(), secret }), true);
    const pretty = JSON.stringify(JSON.parse(body), null, 2);
    assert.equal(verifySafepayWebhookSignature({ rawBody: pretty, signature: sign(body), secret }), true, "re-serialised JSON");
    assert.equal(verifySafepayWebhookSignature({ rawBody: body, signature: sign(JSON.stringify(JSON.parse(body).data)), secret }), true);
  });

  it("rejects tampering, the wrong secret or algorithm, and missing signatures", () => {
    const tampered = body.replace("TRACKER_ENDED", "TRACKER_ENDED ");
    assert.equal(verifySafepayWebhookSignature({ rawBody: body.replace(TRACKER, "track_0000"), signature: sign(body), secret }), false);
    assert.equal(verifySafepayWebhookSignature({ rawBody: tampered, signature: sign(body), secret }), false);
    assert.equal(verifySafepayWebhookSignature({ rawBody: body, signature: sign(body, "other"), secret }), false);
    assert.equal(verifySafepayWebhookSignature({ rawBody: body, signature: sign(body, secret, "sha256"), secret }), false);
    assert.equal(verifySafepayWebhookSignature({ rawBody: body, signature: null, secret }), false);
    assert.equal(verifySafepayWebhookSignature({ rawBody: body, signature: sign(body), secret: "" }), false);
  });

  it("parses only the identifiers it needs from a delivery", () => {
    assert.equal(webhookEnvelopeSchema.safeParse(JSON.parse(body)).success, true);
    assert.equal(webhookEnvelopeSchema.safeParse({ token: "evt_1", type: "payment.succeeded", data: { tracker: "not-a-tracker" } }).success, false);
  });

  it("the provider rejects unsigned or badly signed webhooks before calling Safepay", async () => {
    const request = (signature: string | null) => ({ headers: new Headers(signature ? { "X-SFPY-SIGNATURE": signature } : {}), rawBody: body });
    await withEnv({ ...SANDBOX_ENV, VERCEL_ENV: undefined, SAFEPAY_WEBHOOK_SECRET: secret }, async () => {
      await assert.rejects(safepayProvider.handleWebhook(request(null)), WebhookVerificationError);
      await assert.rejects(safepayProvider.handleWebhook(request(sign(body, "forged"))), WebhookVerificationError);
    });
    await withEnv({ ...SANDBOX_ENV, VERCEL_ENV: undefined, SAFEPAY_WEBHOOK_SECRET: undefined }, async () => {
      await assert.rejects(safepayProvider.handleWebhook(request(sign(body))), WebhookVerificationError);
    });
  });
});

describe("payment settlement", () => {
  const paid = (amount = 450, currency = "PKR"): VerifiedPayment => ({ status: "paid", amount, currency, providerTransactionId: null, providerReference: TRACKER, raw: {} });
  const verdict = (status: "failed" | "pending"): VerifiedPayment => ({ ...paid(), status });
  const open = { paymentStatus: "PROCESSING" as const, amount: 450, currency: "PKR", orderStatus: "PENDING" as const };

  it("pays and confirms a pending order once", () => {
    assert.deepEqual(decideSettlement(open, paid()), { kind: "update", status: "PAID", failureReason: null, refundRequired: false, confirmOrder: true });
    assert.deepEqual(decideSettlement({ ...open, paymentStatus: "PAID" }, paid()), { kind: "unchanged", refundRequired: false }, "duplicate is a no-op");
  });

  it("never treats a different amount or currency as paid", () => {
    for (const result of [decideSettlement(open, paid(4.5)), decideSettlement(open, paid(450, "USD"))]) {
      assert.equal(result.kind === "update" && result.status, "FAILED");
      assert.equal(result.kind === "update" && result.confirmOrder, false);
    }
  });

  it("records failed and pending verdicts without confirming", () => {
    assert.deepEqual(decideSettlement(open, verdict("failed")), { kind: "update", status: "FAILED", failureReason: null, refundRequired: false, confirmOrder: false });
    assert.deepEqual(decideSettlement(open, verdict("pending")), { kind: "update", status: "PROCESSING", failureReason: null, refundRequired: false, confirmOrder: false });
  });

  it("flags money captured for a cancelled order for a manual refund", () => {
    const cancelled = { ...open, paymentStatus: "CANCELLED" as const, orderStatus: "CANCELLED" as const };
    assert.deepEqual(decideSettlement(cancelled, paid()), { kind: "update", status: "PAID", failureReason: REFUND_REQUIRED_REASON, refundRequired: true, confirmOrder: false });
    const mismatch = decideSettlement(cancelled, paid(1));
    assert.equal(mismatch.kind === "update" && mismatch.refundRequired, true);
    assert.equal(mismatch.kind === "update" && mismatch.status, "FAILED");
    // Already recorded: duplicates keep the flag so the (deduplicated) admin alert is idempotent.
    assert.deepEqual(decideSettlement({ ...cancelled, paymentStatus: "PAID" }, paid()), { kind: "unchanged", refundRequired: true });
  });

  it("leaves a cancelled order alone when nothing was paid", () => {
    const cancelled = { ...open, paymentStatus: "CANCELLED" as const, orderStatus: "CANCELLED" as const };
    assert.deepEqual(decideSettlement(cancelled, verdict("pending")), { kind: "unchanged", refundRequired: false });
    assert.deepEqual(decideSettlement(cancelled, verdict("failed")), { kind: "unchanged", refundRequired: false });
  });

  it("never revisits a refunded payment and never re-confirms a confirmed order", () => {
    assert.deepEqual(decideSettlement({ ...open, paymentStatus: "REFUNDED", orderStatus: "CANCELLED" }, paid()), { kind: "unchanged", refundRequired: false });
    const confirmed = decideSettlement({ ...open, orderStatus: "CONFIRMED" }, paid());
    assert.equal(confirmed.kind === "update" && confirmed.confirmOrder, false);
  });
});

describe("payment return parameters", () => {
  const read = (query: string) => readPaymentReturnParams(new URL(`http://localhost:3000/api/payments/return/safepay${query}`));

  it("reads our payment id and cancel flag next to Safepay's tracker", () => {
    assert.deepEqual(read(`?payment=cm123&tracker=${TRACKER}`), { paymentId: "cm123", cancelled: false });
    assert.deepEqual(read(`?payment=cm123&outcome=cancelled&tracker=${TRACKER}`), { paymentId: "cm123", cancelled: true });
  });

  it("survives a tracker glued on with a second '?'", () => {
    assert.deepEqual(read(`?payment=cm123?tracker=${TRACKER}`), { paymentId: "cm123", cancelled: false });
    assert.deepEqual(read(`?payment=cm123&outcome=cancelled?tracker=${TRACKER}`), { paymentId: "cm123", cancelled: true });
  });

  it("ignores missing or malformed ids", () => {
    assert.equal(read("").paymentId, null);
    assert.equal(read("?payment=../../admin").paymentId, null);
    assert.equal(read(`?payment=${"a".repeat(65)}`).paymentId, null);
  });
});

describe("payment policy with Safepay", () => {
  it("routes card payments to Safepay and keeps cash on delivery offline", () => {
    assert.equal(getProviderForMethod("CARD").id, "safepay");
    assert.equal(getProviderForMethod("COD").id, "cod");
    assert.equal(getProviderForMethod("COD").offline, true);
  });

  it("requires a verified payment before confirming online orders only", async () => {
    await withEnv({ PREPAYMENT_REQUIRED_ABOVE_PKR: undefined }, () => {
      assert.equal(requiresVerifiedPaymentToConfirm({ orderType: "STANDARD", total: 450, paymentMethod: "CARD" }), true);
      assert.equal(requiresVerifiedPaymentToConfirm({ orderType: "STANDARD", total: 450, paymentMethod: "COD" }), false, "COD unchanged");
      assert.equal(requiresVerifiedPaymentToConfirm({ orderType: "CORPORATE", total: 450, paymentMethod: "BANK_TRANSFER" }), true, "corporate unchanged");
    });
  });

  it("offers the card only when Safepay is configured; COD always, wallets still coming soon", async () => {
    const methods = () => Object.fromEntries(getPaymentMethodOptions({ orderType: "STANDARD", total: 450 }).map((option) => [option.method, option.available]));
    await withEnv({ ...SANDBOX_ENV, VERCEL_ENV: undefined, PREPAYMENT_REQUIRED_ABOVE_PKR: undefined }, () => {
      assert.deepEqual(methods(), { EASYPAISA: false, COD: true, CARD: true });
    });
    await withEnv({ SAFEPAY_SECRET_KEY: undefined, PREPAYMENT_REQUIRED_ABOVE_PKR: undefined }, () => {
      assert.deepEqual(methods(), { EASYPAISA: false, COD: true, CARD: false });
    });
  });
});
