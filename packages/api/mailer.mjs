// Sends one email. Same contract as packages/api/src/shared/mailer.mjs on frontend/admin-pages: once that branch
// or Harry's shared sender is merged, import that one instead and delete this file.
//  - RESEND_API_KEY set: Resend. It remembers a key for 24 hours and does not send the same email twice in that time.
//  - local development: a .mail file in the local store, like the verification codes.
// It throws when the email was not accepted.
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { live, localDir } from "./store.mjs";

// Emails start at least 200 ms apart, to stay under Resend's limit on requests per second.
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
  await writeFile(path.join(localDir, key + ".mail"), `To: ${to}\nSubject: ${subject}\n\n${text}`, { mode: 0o600 });
}
