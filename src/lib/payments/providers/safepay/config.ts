/**
 * Safepay settings from server-only environment variables (never NEXT_PUBLIC_*).
 *
 * Sandbox and production can't be mixed by accident:
 * - SAFEPAY_HOST must be exactly the API host Safepay uses for SAFEPAY_ENVIRONMENT;
 * - every tracker Safepay returns is checked against SAFEPAY_ENVIRONMENT (see helpers.ts);
 * - the production Vercel deployment refuses sandbox, so real customers can't
 *   "pay" with test cards.
 */
export const SAFEPAY_API_HOSTS = {
  sandbox: "https://sandbox.api.getsafepay.com",
  production: "https://api.getsafepay.com"
} as const;

export type SafepayEnvironment = keyof typeof SAFEPAY_API_HOSTS;

export type SafepayConfig = {
  environment: SafepayEnvironment;
  host: string;
  /** Merchant API key ("sec_…"), sent as merchant_api_key. Not a secret despite the prefix. */
  publicKey: string;
  /** Sent by the SDK as the X-SFPY-MERCHANT-SECRET header. */
  secretKey: string;
  /** Shared secret of the webhook endpoint. Required in production. */
  webhookSecret: string | null;
};

export type SafepayConfigResult =
  | { ok: true; config: SafepayConfig }
  | { ok: false; missingEnv: string[]; problems: string[] };

type Env = Record<string, string | undefined>;

const REQUIRED_ENV = ["SAFEPAY_PUBLIC_KEY", "SAFEPAY_SECRET_KEY", "SAFEPAY_HOST", "SAFEPAY_ENVIRONMENT"] as const;

function isEnvironment(value: string): value is SafepayEnvironment {
  return value === "sandbox" || value === "production";
}

/** "https://host" or "https://host/" → origin; anything with a path, query or other scheme → null. */
function bareOrigin(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.pathname === "/" && !url.search && !url.hash ? url.origin : null;
  } catch {
    return null;
  }
}

/** Reports variable NAMES and fixed messages only, never values, so results are safe to log and display. */
export function readSafepayConfig(env: Env = process.env): SafepayConfigResult {
  const read = (name: string) => env[name]?.trim() ?? "";
  const environment = read("SAFEPAY_ENVIRONMENT");
  const host = read("SAFEPAY_HOST");
  const publicKey = read("SAFEPAY_PUBLIC_KEY");
  const secretKey = read("SAFEPAY_SECRET_KEY");
  const webhookSecret = read("SAFEPAY_WEBHOOK_SECRET");

  // Production must receive webhooks: a customer who closes the tab after paying
  // is only confirmed by the webhook.
  const required: string[] = [...REQUIRED_ENV, ...(environment === "production" ? ["SAFEPAY_WEBHOOK_SECRET"] : [])];
  const missingEnv = required.filter((name) => !read(name));
  const problems: string[] = [];

  if (environment && !isEnvironment(environment)) {
    problems.push('SAFEPAY_ENVIRONMENT must be "sandbox" or "production".');
  }
  if (host && isEnvironment(environment) && bareOrigin(host) !== SAFEPAY_API_HOSTS[environment]) {
    problems.push(`SAFEPAY_HOST must be ${SAFEPAY_API_HOSTS[environment]} when SAFEPAY_ENVIRONMENT is ${environment}.`);
  }
  if (environment === "sandbox" && env.VERCEL_ENV === "production") {
    problems.push("Sandbox Safepay keys can't be used on the production deployment.");
  }
  if (publicKey && publicKey === secretKey) {
    problems.push("SAFEPAY_PUBLIC_KEY and SAFEPAY_SECRET_KEY must be different keys.");
  }

  if (missingEnv.length > 0 || problems.length > 0 || !isEnvironment(environment)) {
    return { ok: false, missingEnv, problems };
  }

  return {
    ok: true,
    config: { environment, host: SAFEPAY_API_HOSTS[environment], publicKey, secretKey, webhookSecret: webhookSecret || null }
  };
}
