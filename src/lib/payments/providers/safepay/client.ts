import Safepay from "@sfpy/node-core";
import type { SafepayConfig } from "./config";

/** Fail fast inside checkout instead of the SDK's 80 s default. */
const REQUEST_TIMEOUT_MS = 15_000;

/**
 * Server-side Safepay client (@sfpy/node-core 0.3.7). With authType "secret" the
 * SDK sends the secret key in the X-SFPY-MERCHANT-SECRET header. The host always
 * comes from the validated config and includes https:// (the SDK joins host and
 * path as-is). Only import this from server code.
 */
export function createSafepayClient(config: SafepayConfig) {
  return new Safepay(config.secretKey, { authType: "secret", host: config.host, timeout: REQUEST_TIMEOUT_MS });
}
