import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { paymentCallbackUrls, readPaymentReturnParams } from "../src/lib/payments/return-params";
import { checkResumeEligibility, decideNextAttempt } from "../src/lib/payments/resume-policy";
import { isAuthorizedCronRequest, readCronSecret } from "../src/lib/security/cron-auth";
import { readSafepayConfig } from "../src/lib/payments/providers/safepay/config";

describe("payment callback URLs", () => {
  it("point return, cancel and webhook at the app origin", () => {
    const urls = paymentCallbackUrls("http://localhost:3000", "safepay", "pay_123");
    assert.equal(urls.returnUrl, "http://localhost:3000/api/payments/return/safepay?payment=pay_123");
    assert.equal(urls.cancelUrl, "http://localhost:3000/api/payments/return/safepay?payment=pay_123&outcome=cancelled");
    assert.equal(urls.webhookUrl, "http://localhost:3000/api/webhooks/payments/safepay");
  });

  it("round-trip through the return route's parser, even with Safepay's tracker appended", () => {
    const { returnUrl, cancelUrl } = paymentCallbackUrls("https://ghar-se-daftar.vercel.app", "safepay", "pay_123");
    assert.deepEqual(readPaymentReturnParams(new URL(`${returnUrl}&tracker=track_abc`)), { paymentId: "pay_123", cancelled: false });
    assert.deepEqual(readPaymentReturnParams(new URL(`${cancelUrl}?tracker=track_abc`)), { paymentId: "pay_123", cancelled: true });
  });
});

describe("cron authentication", () => {
  const secret = "s3cret-value-long-enough";

  it("needs a configured secret of at least 16 characters", () => {
    assert.equal(readCronSecret({}), null);
    assert.equal(readCronSecret({ CRON_SECRET: "short" }), null);
    assert.equal(readCronSecret({ CRON_SECRET: ` ${secret} ` }), secret);
  });

  it("accepts only the exact bearer token", () => {
    assert.equal(isAuthorizedCronRequest(`Bearer ${secret}`, secret), true);
    assert.equal(isAuthorizedCronRequest(null, secret), false);
    assert.equal(isAuthorizedCronRequest(secret, secret), false);
    assert.equal(isAuthorizedCronRequest(`Bearer ${secret}x`, secret), false);
    assert.equal(isAuthorizedCronRequest("Bearer ", secret), false);
  });
});

describe("complete payment: eligibility", () => {
  const now = new Date("2026-11-25T10:00:00Z"); // 15:00 in Pakistan
  const card = { offline: false, ready: true, canResume: true };
  const base = {
    orderStatus: "PENDING" as const,
    orderPaymentStatus: "PROCESSING" as const,
    deliveryDate: new Date("2026-11-25T19:00:00Z"),
    paymentStatus: "PROCESSING" as const,
    provider: card
  };

  it("allows an unpaid, pending card order (open, failed or never started)", () => {
    assert.deepEqual(checkResumeEligibility(base, now), { ok: true });
    assert.deepEqual(checkResumeEligibility({ ...base, paymentStatus: "FAILED", orderPaymentStatus: "FAILED" }, now), { ok: true });
    assert.deepEqual(checkResumeEligibility({ ...base, paymentStatus: "PENDING", orderPaymentStatus: "PENDING" }, now), { ok: true });
  });

  it("treats a paid order as done, never as payable again", () => {
    const result = checkResumeEligibility({ ...base, orderPaymentStatus: "PAID", paymentStatus: "PAID" }, now);
    assert.equal(result.ok, false);
    assert.equal(!result.ok && result.alreadyPaid, true);
  });

  it("refuses cash on delivery, cancelled or progressed orders, and settled payments", () => {
    const refused = [
      { ...base, provider: { offline: true, ready: true, canResume: false } },
      { ...base, provider: null },
      { ...base, orderStatus: "CANCELLED" as const },
      { ...base, orderStatus: "CONFIRMED" as const },
      { ...base, paymentStatus: "CANCELLED" as const },
      { ...base, paymentStatus: "REFUNDED" as const }
    ];
    for (const input of refused) {
      const result = checkResumeEligibility(input, now);
      assert.equal(result.ok, false);
      assert.equal(!result.ok && result.alreadyPaid, false);
    }
  });

  it("refuses an order whose delivery day has passed (Pakistan time)", () => {
    // 2026-11-24 in Pakistan ended at 2026-11-24T19:00Z.
    assert.equal(checkResumeEligibility({ ...base, deliveryDate: new Date("2026-11-23T19:00:00Z") }, now).ok, false);
    assert.equal(checkResumeEligibility({ ...base, deliveryDate: new Date("2026-11-24T19:00:00Z") }, now).ok, true);
  });

  it("refuses while the provider isn't configured", () => {
    assert.equal(checkResumeEligibility({ ...base, provider: { ...card, ready: false } }, now).ok, false);
  });
});

describe("complete payment: next attempt", () => {
  it("never opens a second checkout for money already paid", () => {
    assert.equal(decideNextAttempt({ hasReference: true, appliedStatus: "PAID", verified: "paid" }), "paid");
    // Paid but not accepted (e.g. amount mismatch): an admin must look.
    assert.equal(decideNextAttempt({ hasReference: true, appliedStatus: "FAILED", verified: "paid" }), "needs_review");
  });

  it("reuses an open attempt and replaces only a dead or missing one", () => {
    assert.equal(decideNextAttempt({ hasReference: true, appliedStatus: "PROCESSING", verified: "pending" }), "reuse");
    assert.equal(decideNextAttempt({ hasReference: true, appliedStatus: "FAILED", verified: "failed" }), "new");
    assert.equal(decideNextAttempt({ hasReference: false, appliedStatus: null, verified: null }), "new");
  });
});

describe("safepay production configuration", () => {
  const live = {
    SAFEPAY_ENVIRONMENT: "production",
    SAFEPAY_HOST: "https://api.getsafepay.com",
    SAFEPAY_PUBLIC_KEY: "sec_live_public",
    SAFEPAY_SECRET_KEY: "live-secret-hex",
    SAFEPAY_WEBHOOK_SECRET: "live-webhook-secret"
  };

  it("accepts a complete production setup on the production deployment", () => {
    const result = readSafepayConfig({ ...live, VERCEL_ENV: "production" });
    assert.equal(result.ok, true);
    assert.equal(result.ok && result.config.host, "https://api.getsafepay.com");
  });

  it("is not ready in production without the webhook secret or with the sandbox host", () => {
    assert.equal(readSafepayConfig({ ...live, SAFEPAY_WEBHOOK_SECRET: "" }).ok, false);
    assert.equal(readSafepayConfig({ ...live, SAFEPAY_HOST: "https://sandbox.api.getsafepay.com" }).ok, false);
  });
});
