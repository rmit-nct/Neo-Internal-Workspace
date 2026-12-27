// The scheduled job that sends the result emails of a round. Every applicant gets each round's email
// once, also when something fails halfway. For each applicant:
//
//  1. Claim: in a short transaction, lock the application, read its decisions again and save a row
//     in result_delivery. From then on its decisions of this round can no longer change.
//  2. Send the email, with no transaction open, because a slow provider must not block the database.
//  3. Save the time it was sent.
//
// If step 2 fails, the claim is removed and the next run tries again.
// If step 3 fails, or the server stops after step 1, the email may already be out. The claim stays and
// nothing is sent again by itself. Every run reports it as `unconfirmed`, until a person has looked in
// the email provider's log and either filled in sent_at (it was sent) or deleted the row (it was not).

import { send as sendMail } from "../../shared/mailer.mjs";
import { findCurrentSemester } from "../semesters/semesters.repository.mjs";
import { lockChoices } from "./applicants.repository.mjs";
import { listDecisions } from "./decisions.repository.mjs";
import { composeResultEmail } from "./results.emails.mjs";
import { freeClaim, insertClaim, listDeliveries, markSent } from "./results.repository.mjs";
import { chosenDepartments, standing } from "./rounds.mjs";
import { holdReason, loadStandings, missingLinks, participantsOf } from "./standings.service.mjs";

// The job may open every application.
const EVERY_APPLICATION = { all: true, choices: [] };

/**
 * Releases one round if it is ready. `now` and `send` can be replaced in a test. The counts:
 *  - sent, skipped (sent by an earlier run), failed (not sent, the next run tries again)
 *  - unconfirmed (claimed but not confirmed as sent, see above) and deferred (a decision changed while
 *    the job was running, the next run looks again). These two are left out when they are 0.
 */
export async function releaseRound(context, round, now = new Date()) {
  const { sql, depts } = context;
  const semester = await findCurrentSemester(sql);
  if (!semester) return { round, state: "notScheduled" };
  const standings = await loadStandings(sql, depts, semester.id);
  const hold = holdReason(round, standings, semester, now);
  if (hold) return { round, ...hold };

  const count = { sent: 0, skipped: 0, failed: 0, unconfirmed: 0, deferred: 0 };
  for (const applicant of participantsOf(round, standings)) {
    const result = applicant.sent.has(round) ? "skipped" : await releaseOne(context, round, applicant, semester);
    count[result]++;
  }
  const { sent, skipped, failed, unconfirmed, deferred } = count;
  return {
    round,
    state: failed || unconfirmed || deferred ? "partial" : "sent",
    sent, skipped, failed,
    ...(unconfirmed && { unconfirmed }),
    ...(deferred && { deferred }),
  };
}

/** Claims, sends and records one email. Returns the name of the count it belongs to. */
async function releaseOne(context, round, applicant, semester) {
  const { sql, send = sendMail } = context;
  const claim = await claimEmail(context, round, applicant.id, semester);
  if (!claim.email) return claim.result;

  try {
    await send({
      to: applicant.email,
      key: `result-${round}-${applicant.id}`,
      ...composeResultEmail({
        round, fullName: applicant.fullName ?? "", bookingLinks: semester.bookingLinks, ...claim.email,
      }),
    });
  } catch {
    // Not accepted by the provider. If the claim cannot be removed either, it stays and is reported.
    return freeClaim(sql, applicant.id, round).then(() => "failed", () => "unconfirmed");
  }
  return markSent(sql, applicant.id, round).then(() => "sent", () => "unconfirmed");
}

/** Step 1. Returns {email} with what to write, or {result} when this email must not be sent now. */
function claimEmail({ withTransaction, depts }, round, applicationId, semester) {
  return withTransaction(async (sql) => {
    const application = await lockChoices(sql, applicationId, EVERY_APPLICATION);
    if (!application) return { result: "skipped" }; // deleted since the job started

    const delivery = (await listDeliveries(sql, [applicationId])).find((d) => d.round === round);
    if (delivery) return { result: delivery.sentAt ? "skipped" : "unconfirmed" };

    // The decisions may have changed since the job read them, so use what is true now.
    const stand = standing(chosenDepartments(application, depts), await listDecisions(sql, [applicationId]));
    const decided = ["passed", "rejected"].includes(stand[round].state);
    if (!decided || (round === "cv" && missingLinks([{ stand }], semester.bookingLinks).length))
      return { result: "deferred" };

    const passed = stand[round].state === "passed";
    const outcome = !passed ? "reject" : round === "cv" ? "pass" : "accept";
    const accepted = round === "interview" ? stand.acceptedDepartment : null;
    await insertClaim(sql, { applicationId, round, outcome, department: accepted });
    return { email: { outcome, accepted, departments: round === "cv" ? stand.cv.approved : [] } };
  });
}

/** Releases the rounds one after the other, because the interview round waits for the CV round. */
export async function releaseRounds(context, rounds) {
  const results = [];
  for (const round of rounds) results.push(await releaseRound(context, round));
  return results;
}
