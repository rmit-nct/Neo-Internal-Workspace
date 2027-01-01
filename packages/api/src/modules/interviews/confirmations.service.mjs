// The emails that confirm the time and the room of an interview. Staff send them after the sign-up
// deadline. It works like release.service.mjs in the recruitment module: claim the booking in a short
// transaction, send with no transaction open, then save that it was sent.
//
//  - Refused by the provider: the claim is removed, and staff can press send again.
//  - Accepted but not saved: the claim stays. It is never sent again by itself. Admin looks in the
//    provider's log and says what happened (resolveConfirmation).
//
// Every change of time or room raises the version of the booking. The email belongs to one version, so
// after a change, also one made while the email is being sent, the person needs an update.

import { reject } from "../../shared/http-error.mjs";
import { send as sendMail } from "../../shared/mailer.mjs";
import { contentKey } from "../emails/emails.compose.mjs";
import { loadEmailSettings } from "../emails/emails.repository.mjs";
import { findCurrentSemester, lockCurrentSemester } from "../semesters/semesters.repository.mjs";
import * as confirmations from "./confirmations.repository.mjs";
import { composeConfirmation } from "./interviews.emails.mjs";
import { findNow } from "./interviews.repository.mjs";
import { loadPerson } from "./people.service.mjs";
import { getSlot } from "./schedule.service.mjs";

const NO_SEMESTER = "No current semester.";

/**
 * Sends to these people, or with `all` to every booking that has a room and was not emailed as it is now.
 * One after the other, and one problem does not stop the rest. The answer has one outcome per person:
 *  - sent, sentButMoved (they need an update), sentButRemoved (tell the person: they have no slot now)
 *  - failed (not sent, try again), unconfirmed (nobody knows, ask Admin), beingSent (by someone else)
 *  - alreadySent, noRoom, slotPassed, noSlot, unknown (nothing to send)
 */
export async function sendConfirmations(context, { all, applicationIds }) {
  const { sql } = context;
  const semester = (await findCurrentSemester(sql)) ?? reject(NO_SEMESTER, 404);
  await checkDeadline(sql, semester);

  const ids = all ? await confirmations.listUnsent(sql, semester.id) : [...new Set(applicationIds)];
  const settings = await loadEmailSettings(sql); // once, so everyone gets the same text
  const results = [];
  const counts = {};
  for (const applicationId of ids) {
    // An error here comes from the claim, so before anything was sent.
    const outcome = await confirmOne(context, settings, applicationId).catch(() => "failed");
    results.push({ applicationId, outcome });
    counts[outcome] = (counts[outcome] ?? 0) + 1;
  }
  return { counts, results };
}

async function checkDeadline(sql, { slotDeadlineAt }) {
  if (!slotDeadlineAt) reject("Set the slot sign-up deadline first (slotDeadlineAt).", 409);
  if (slotDeadlineAt > (await findNow(sql))) reject("Applicants can still change their slot. Send the confirmations after the sign-up deadline.", 409);
}

async function confirmOne(context, settings, applicationId) {
  const { sql, send = sendMail } = context;
  const { outcome, booking, person } = await claim(context, applicationId);
  if (outcome) return outcome;

  try {
    const email = composeConfirmation({
      fullName: person.name ?? "", departments: person.departments,
      startsAt: booking.startsAt, endsAt: booking.endsAt, room: booking.room, isUpdate: booking.sentVersion !== null,
    }, settings);
    await send({ to: booking.email, key: contentKey(`interview-${booking.id}-${booking.version}`, email), ...email });
  } catch {
    return confirmations.freeVersion(sql, booking.id, booking.version).then(() => "failed", () => "unconfirmed");
  }
  try {
    const version = await confirmations.markVersionSent(sql, booking.id, booking.version);
    if (version === undefined) return "sentButRemoved";
    return version === booking.version ? "sent" : "sentButMoved";
  } catch {
    return "unconfirmed";
  }
}

/** Returns {booking, person} with what to write, or {outcome} when there is nothing to send now. */
function claim({ withTransaction, depts }, applicationId) {
  return withTransaction(async (sql) => {
    // Everyone who changes a booking or the deadline locks the semester first, so nothing changes in here.
    const semester = (await lockCurrentSemester(sql)) ?? reject(NO_SEMESTER, 404);
    await checkDeadline(sql, semester);
    const person = await loadPerson(sql, depts, semester.id, applicationId);
    if (!person) return { outcome: "unknown" };
    const booking = await confirmations.findConfirmation(sql, semester.id, applicationId);
    if (!booking) return { outcome: "noSlot" };
    if (booking.claimedVersion !== null) return { outcome: booking.stuck ? "unconfirmed" : "beingSent" };
    if (booking.sentVersion === booking.version) return { outcome: "alreadySent" };
    if (!booking.future) return { outcome: "slotPassed" };
    if (!booking.room) return { outcome: "noRoom" };
    await confirmations.claimVersion(sql, booking.id);
    return { booking, person };
  });
}

/** Admin found out whether an unconfirmed email was sent. If it was not, it can be sent again. */
export async function resolveConfirmation(context, staff, applicationId, sent) {
  const slotId = await context.withTransaction(async (sql) => {
    const semester = (await lockCurrentSemester(sql)) ?? reject(NO_SEMESTER, 404);
    const booking = (await confirmations.findConfirmation(sql, semester.id, applicationId)) ?? reject("This person has no slot.", 404);
    if (booking.claimedVersion === null) reject("This person has no unconfirmed email.", 409);
    if (!booking.stuck) reject("This email may still be on its way. Try again in two minutes.", 409);
    await (sent ? confirmations.markVersionSent : confirmations.freeVersion)(sql, booking.id, booking.claimedVersion);
    return booking.slotId;
  });
  return getSlot(context, staff, slotId);
}
