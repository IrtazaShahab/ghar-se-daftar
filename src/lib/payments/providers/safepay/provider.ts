import type {
  InitializePaymentResult,
  PaymentProvider,
  ProviderStatus,
  ResumePaymentInput,
  VerifiedPayment,
  VerifyPaymentInput,
  WebhookResult
} from "../../types";
import { PaymentProviderNotReadyError, WebhookVerificationError } from "../../errors";
import { readSafepayConfig, type SafepayConfig } from "./config";
import { createSafepayClient } from "./client";
import { rupeesToPaisa, toVerifiedPayment, verifySafepayWebhookSignature } from "./helpers";
import {
  TRACKER_TOKEN,
  parseSafepayResponse,
  passportResponseSchema,
  reporterPaymentResponseSchema,
  sessionSetupResponseSchema,
  webhookEnvelopeSchema
} from "./schemas";

/**
 * Safepay Hosted Checkout for card payments, using only calls that exist in
 * @sfpy/node-core 0.3.7 (its docs show other method names that the SDK doesn't have):
 *
 *   payments.session.setup     POST /order/payments/v3/              → tracker
 *   client.passport.create     POST /client/passport/v1/token        → short-lived checkout token
 *   checkout.createCheckoutUrl (local, no request)                   → hosted page URL
 *   reporter.payments.fetch    GET  /reporter/api/v1/payments/{tracker} → authoritative state
 *
 * A payment is only ever settled from reporter.payments.fetch. The browser
 * redirect and the webhook just tell us when to ask.
 */
const DISPLAY_NAME = "Safepay (card)";

function getStatus(): ProviderStatus {
  const result = readSafepayConfig();
  if (!result.ok) {
    return {
      state: "configuration_required",
      missingEnv: result.missingEnv,
      note: result.problems.join(" ") || "Safepay needs its API keys before it can accept card payments."
    };
  }
  return {
    state: "ready",
    note: result.config.environment === "sandbox"
      ? "Sandbox: test cards only, no real money moves."
      : "Production: real card payments into the Ghar Se Daftar merchant account."
  };
}

function requireConfig(): SafepayConfig {
  const result = readSafepayConfig();
  if (!result.ok) {
    throw new PaymentProviderNotReadyError(DISPLAY_NAME, [...result.missingEnv.map((name) => `missing ${name}`), ...result.problems].join("; "));
  }
  return result.config;
}

async function initializePayment(input: Parameters<PaymentProvider["initializePayment"]>[0]): Promise<InitializePaymentResult> {
  const config = requireConfig();
  const safepay = createSafepayClient(config);
  const amount = rupeesToPaisa(input.amount);

  const session = parseSafepayResponse(
    sessionSetupResponseSchema,
    await safepay.payments.session.setup({
      merchant_api_key: config.publicKey,
      intent: "CYBERSOURCE",
      mode: "payment",
      entry_mode: "raw",
      currency: input.currency,
      amount,
      // Safepay accepts only known metadata keys; "order_id" is one of them.
      metadata: { order_id: input.orderNumber }
    }),
    "payment session"
  );
  const tracker = session.data.tracker;
  if (tracker.environment !== config.environment) {
    throw new Error(`Safepay created a ${tracker.environment} tracker, expected ${config.environment}`);
  }
  const quote = tracker.purchase_totals.quote_amount;
  if (quote.amount !== amount || quote.currency !== input.currency) {
    throw new Error("Safepay session amount does not match the order total");
  }

  const redirectUrl = await hostedCheckoutUrl(config, safepay, {
    tracker: tracker.token,
    orderNumber: input.orderNumber,
    returnUrl: input.returnUrl,
    cancelUrl: input.cancelUrl ?? input.returnUrl
  });

  return { kind: "redirect", redirectUrl, providerReference: tracker.token };
}

/** Hosted checkout page for a tracker, with a fresh short-lived checkout token. */
async function hostedCheckoutUrl(
  config: SafepayConfig,
  safepay: ReturnType<typeof createSafepayClient>,
  input: { tracker: string; orderNumber: string; returnUrl: string; cancelUrl: string }
): Promise<string> {
  const passport = parseSafepayResponse(passportResponseSchema, await safepay.client.passport.create(), "checkout token");
  return safepay.checkout.createCheckoutUrl({
    env: config.environment,
    tbt: passport.data,
    tracker: input.tracker,
    source: "hosted",
    order_id: input.orderNumber,
    redirect_url: input.returnUrl,
    cancel_url: input.cancelUrl
  });
}

/**
 * Re-opens checkout for a tracker that Safepay still reports as open (the
 * caller verifies that first). Same tracker, so the order can't be paid twice.
 */
async function resumePayment(input: ResumePaymentInput): Promise<InitializePaymentResult> {
  const config = requireConfig();
  if (!TRACKER_TOKEN.test(input.providerReference)) throw new Error("This payment has no Safepay tracker to resume");
  const redirectUrl = await hostedCheckoutUrl(config, createSafepayClient(config), {
    tracker: input.providerReference,
    orderNumber: input.orderNumber,
    returnUrl: input.returnUrl,
    cancelUrl: input.cancelUrl
  });
  return { kind: "redirect", redirectUrl, providerReference: input.providerReference };
}

async function fetchVerifiedPayment(config: SafepayConfig, trackerToken: string): Promise<VerifiedPayment> {
  const response = parseSafepayResponse(
    reporterPaymentResponseSchema,
    await createSafepayClient(config).reporter.payments.fetch(trackerToken),
    "payment lookup"
  );
  return toVerifiedPayment(response.data, { tracker: trackerToken, environment: config.environment });
}

async function verifyPayment({ providerReference }: VerifyPaymentInput): Promise<VerifiedPayment> {
  const config = requireConfig();
  if (!providerReference || !TRACKER_TOKEN.test(providerReference)) {
    throw new Error("This payment has no Safepay tracker to verify");
  }
  return fetchVerifiedPayment(config, providerReference);
}

async function handleWebhook({ headers, rawBody }: { headers: Headers; rawBody: string }): Promise<WebhookResult> {
  const config = requireConfig();
  if (!config.webhookSecret) throw new WebhookVerificationError("SAFEPAY_WEBHOOK_SECRET is not set");
  if (!verifySafepayWebhookSignature({ rawBody, signature: headers.get("x-sfpy-signature"), secret: config.webhookSecret })) {
    throw new WebhookVerificationError();
  }

  const event = parseSafepayResponse(webhookEnvelopeSchema, JSON.parse(rawBody), "webhook");
  // The payload is a notification only: settle from Safepay's own record.
  const verified = await fetchVerifiedPayment(config, event.data.tracker);

  return {
    eventId: event.token,
    eventType: event.type,
    paymentId: null,
    providerReference: event.data.tracker,
    verified: {
      ...verified,
      raw: { webhook: { id: event.token, type: event.type, tracker: event.data.tracker, state: event.data.state ?? null }, verification: verified.raw }
    }
  };
}

export const safepayProvider: PaymentProvider = {
  id: "safepay",
  displayName: DISPLAY_NAME,
  methods: ["CARD"],
  offline: false,
  getStatus,
  initializePayment,
  resumePayment,
  verifyPayment,
  handleWebhook,
  refundPayment: async () => {
    throw new PaymentProviderNotReadyError(DISPLAY_NAME, "refunds are issued manually from the Safepay dashboard");
  }
};
