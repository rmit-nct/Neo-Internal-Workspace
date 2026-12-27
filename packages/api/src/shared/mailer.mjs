// Sends one email. The caller does not care where it goes:
//  - RESEND_API_KEY set: Resend, with an Idempotency-Key. Resend remembers a key for 24 hours: the same
//    email with the same key is not sent twice in that time, a different email with it is refused.
//  - local development (no key): a .mail file in the local store, like the verification codes.
// Resend accepts 10 requests per second for the whole team (its documentation, December 2026), so emails
// from here start at least 200 ms apart. That leaves room for the verification codes.
// It throws when the email was not accepted. Harry's contract names a shared sender for all modules;
// this is the one this branch uses until that exists.

import { writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { live, localDir } from "../config/database.mjs";

const GAP = 200;
let nextTurn = 0;

async function waitForTurn() {
  const turn = Math.max(Date.now(), nextTurn);
  nextTurn = turn + GAP;
  await wait(turn - Date.now());
}

export async function send({ to, subject, text, key }) {
  if (process.env.RESEND_API_KEY) {
    await waitForTurn();
    const sent = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + process.env.RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": key,
      },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to, subject, text }),
      signal: AbortSignal.timeout(10000),
    });
    if (!sent.ok) throw Error("Mail rejected");
    return;
  }
  if (live) throw Error("Email unavailable");
  await writeFile(path.join(localDir, key + ".mail"), subject + "\n\n" + text, { mode: 0o600 });
}
