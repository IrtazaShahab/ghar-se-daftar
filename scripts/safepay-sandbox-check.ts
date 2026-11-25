/**
 * Safepay sandbox check. Not a web endpoint; run it from a terminal:
 *
 *   npm run safepay:check                        # config + a Rs 100 test session + its checkout URL
 *   npm run safepay:check -- --amount 450        # same, for Rs 450
 *   npm run safepay:check -- --tracker track_…   # what Safepay says about an existing tracker
 *
 * Uses the app's own Safepay provider (same SDK calls, response validation and
 * environment checks). Sandbox only, and it doesn't touch the database. Reads
 * .env.local the same way Next.js does.
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");

function argument(name: string) {
  const index = process.argv.indexOf(name);
  return index > -1 ? process.argv[index + 1] : undefined;
}

async function main() {
  // Imported after env loading so the provider sees .env.local.
  const { readSafepayConfig } = await import("../src/lib/payments/providers/safepay/config");
  const { safepayProvider } = await import("../src/lib/payments/providers/safepay/provider");
  const { getAppUrl } = await import("../src/lib/app-url");

  const result = readSafepayConfig();
  if (!result.ok) {
    if (result.missingEnv.length > 0) console.error(`✗ Missing: ${result.missingEnv.join(", ")}`);
    for (const problem of result.problems) console.error(`✗ ${problem}`);
    process.exit(1);
  }
  const { config } = result;
  console.log(`✓ Config valid: SAFEPAY_ENVIRONMENT=${config.environment}  SAFEPAY_HOST=${config.host}`);
  console.log(config.webhookSecret ? "✓ SAFEPAY_WEBHOOK_SECRET is set" : "! SAFEPAY_WEBHOOK_SECRET is not set (webhooks will be rejected; fine for local sandbox tests)");
  if (config.environment !== "sandbox") {
    console.error("✗ This check only runs against the sandbox. It never creates production sessions.");
    process.exit(1);
  }

  const tracker = argument("--tracker");
  if (tracker) {
    const verified = await safepayProvider.verifyPayment({ paymentId: "check", providerReference: tracker, providerTransactionId: null });
    console.log(`✓ Tracker ${tracker}: verdict "${verified.status}", amount ${verified.currency} ${verified.amount}`);
    console.log(JSON.stringify(verified.raw, null, 2));
    return;
  }

  const rupees = Number(argument("--amount") ?? 100);
  const orderNumber = `GSD-CHECK-${Date.now().toString(36).toUpperCase()}`;
  const appUrl = getAppUrl();
  const init = await safepayProvider.initializePayment({
    paymentId: "check",
    orderNumber,
    amount: rupees,
    currency: "PKR",
    customer: { name: "Sandbox Check", email: "sandbox-check@example.test", phone: "03000000000" },
    returnUrl: `${appUrl}/api/payments/return/safepay?payment=check`,
    cancelUrl: `${appUrl}/api/payments/return/safepay?payment=check&outcome=cancelled`,
    webhookUrl: `${appUrl}/api/webhooks/payments/safepay`
  });
  if (init.kind !== "redirect") throw new Error(`Unexpected initialisation: ${init.kind}`);

  const verified = await safepayProvider.verifyPayment({ paymentId: "check", providerReference: init.providerReference, providerTransactionId: null });
  const amountOk = verified.amount === rupees && verified.currency === "PKR";
  console.log(`✓ Session created for ${orderNumber}: ${init.providerReference} (verdict "${verified.status}")`);
  console.log(`${amountOk ? "✓" : "✗"} Safepay holds ${verified.currency} ${verified.amount} for an order of PKR ${rupees}`);
  console.log(`\nOpen this sandbox checkout (valid ~1 hour). It should say "Pay Rs.${rupees.toFixed(2)}":\n${init.redirectUrl}\n`);
  console.log("The return/cancel links point at the app, but payment=check matches no real payment, so you'll land on your orders list.");
  if (!amountOk) process.exit(1);
}

main().catch((error: unknown) => {
  console.error(`✗ ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
