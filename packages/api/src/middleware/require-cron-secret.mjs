// Middleware: only the external scheduler may start a job. It has no staff account, so it sends the
// shared secret (CRON_SECRET, 32 characters or more) in the x-cron-secret header.

import { createHash, timingSafeEqual } from "node:crypto";
import { HttpError } from "../shared/http-error.mjs";

// Compare without revealing, through timing, how much of a guess was right. Hashing first makes both
// sides the same length, which timingSafeEqual needs.
const hash = (value) => createHash("sha256").update(String(value)).digest();
const same = (a, b) => timingSafeEqual(hash(a), hash(b));

export function requireCronSecret(req, res, next) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32) throw new HttpError("Scheduled jobs are not configured.", 503);
  if (!same(req.get("x-cron-secret") ?? "", secret)) throw new HttpError("Unauthorised.", 401);
  next();
}
