import { createHmac, timingSafeEqual } from "crypto";
import { WebhookVerificationError } from "./errors";

type HmacCheck = {
  rawBody: string;
  signature: string | null;
  secret: string;
  encoding?: "hex" | "base64";
  algorithm?: "sha256" | "sha512";
};

/**
 * Constant-time HMAC check for provider webhooks that sign the raw body.
 * Providers differ in algorithm, encoding (hex/base64) and header name, so adapters pass them.
 */
export function isValidHmacSignature({ rawBody, signature, secret, encoding = "hex", algorithm = "sha256" }: HmacCheck) {
  if (!signature || !secret) return false;

  const expected = createHmac(algorithm, secret).update(rawBody, "utf8").digest(encoding);
  let received = signature.trim().replace(/^sha(256|512)=/i, "");
  if (encoding === "hex") received = received.toLowerCase();
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(received, "utf8");

  return a.length === b.length && timingSafeEqual(a, b);
}

export function assertValidHmacSignature(check: HmacCheck) {
  if (!isValidHmacSignature(check)) throw new WebhookVerificationError();
}
