const PAYMENT_ID = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * Where a provider sends the customer back (success and cancel) and posts
 * webhooks, for one payment. `appUrl` is the app origin (getAppUrl()):
 * http://localhost:3000 locally, the HTTPS production origin when deployed.
 */
export function paymentCallbackUrls(appUrl: string, providerId: string, paymentId: string) {
  const returnUrl = `${appUrl}/api/payments/return/${providerId}?payment=${encodeURIComponent(paymentId)}`;
  return {
    returnUrl,
    cancelUrl: `${returnUrl}&outcome=cancelled`,
    webhookUrl: `${appUrl}/api/webhooks/payments/${providerId}`
  };
}

/**
 * Reads our own `payment=<id>` (and `outcome=cancelled` on the cancel URL) from
 * a provider's return redirect. Gateways add their own parameters (Safepay adds
 * `tracker`), and one that appends "?tracker=…" to a URL that already has a
 * query string glues it onto our last value, so anything after a stray "?" is
 * dropped. These values only pick which payment to re-check; they are never proof.
 */
export function readPaymentReturnParams(url: URL) {
  const value = (name: string) => url.searchParams.get(name)?.split("?")[0]?.trim() || null;
  const paymentId = value("payment");
  return {
    paymentId: paymentId && PAYMENT_ID.test(paymentId) ? paymentId : null,
    cancelled: value("outcome") === "cancelled"
  };
}
