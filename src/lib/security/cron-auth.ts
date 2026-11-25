import { createHash, timingSafeEqual } from "crypto";

/** Shorter secrets are treated as not configured. */
export const MIN_CRON_SECRET_LENGTH = 16;

export function readCronSecret(env: Record<string, string | undefined> = process.env) {
  const secret = env.CRON_SECRET?.trim() ?? "";
  return secret.length >= MIN_CRON_SECRET_LENGTH ? secret : null;
}

/**
 * Scheduled jobs authenticate with `Authorization: Bearer <CRON_SECRET>` (the
 * header Vercel Cron sends when CRON_SECRET is set). Compared in constant time.
 */
export function isAuthorizedCronRequest(authorization: string | null, secret: string) {
  if (!authorization) return false;
  const digest = (value: string) => createHash("sha256").update(value, "utf8").digest();
  return timingSafeEqual(digest(authorization.trim()), digest(`Bearer ${secret}`));
}
