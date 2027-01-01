// Deleting the data of rejected applicants after the recruitment round has closed. It cannot be undone,
// so Admin starts it by hand, and everything is read from the database again inside the transaction.
//
// The round is closed only when all of these are true. The code is the reason shown when one is not:
//  - registrationNotEnded  the last day of registration is over, in Vietnam. Switching registration off
//                          is not enough, because Admin can switch it on again before that day is over.
//  - undecided             every application is decided in each round it takes part in
//  - resultsNotSent        every result email of both rounds was started ...
//  - emailsUnconfirmed     ... and is confirmed as sent (see release.service.mjs)
//
// Their interview bookings are deleted with them. The slot stays in the schedule and is free again, without
// its note, because a note can be about the person.

import { reject } from "../../shared/http-error.mjs";
import { clearNotesOf } from "../interviews/interviews.repository.mjs";
import { findCurrentSemester, registrationWindow, lockCurrentSemester } from "../semesters/semesters.repository.mjs";
import { deleteApplications, deleteCodes, lockApplications } from "./applicants.repository.mjs";
import { ROUNDS } from "./rounds.mjs";
import { loadStandings, participantsOf } from "./standings.service.mjs";

const NO_SEMESTER = "No current semester.";

/** Whether the round is closed, why not, and how many applicants can be deleted. No names. */
export async function retentionStatus({ sql, depts }) {
  const semester = (await findCurrentSemester(sql)) ?? reject(NO_SEMESTER, 404);
  const { reasons, eligible } = await examine(sql, depts, semester);
  return { closed: !reasons.length, reasons, eligible: eligible.length };
}

/** Deletes the rejected applicants, all or none. `expected` is the number Admin saw and confirmed. */
export function deleteRejected({ withTransaction, depts }, expected) {
  return withTransaction(async (sql) => {
    // Nobody can apply, decide, claim a result email or change the dates until this is finished.
    const semester = (await lockCurrentSemester(sql)) ?? reject(NO_SEMESTER, 404);
    await lockApplications(sql, semester.id);

    const { reasons, eligible } = await examine(sql, depts, semester);
    if (reasons.length) reject("The recruitment round is not closed yet, so nothing was deleted.", 409);
    if (eligible.length !== expected)
      reject(`The number of applicants to delete is now ${eligible.length}, not ${expected}. Nothing was deleted.`, 409);

    await clearNotesOf(sql, eligible.map((p) => p.id)); // first, while their bookings still exist
    const deleted = await deleteApplications(sql, semester.id, eligible.map((p) => p.id));
    if (deleted.length !== expected) throw Error("Deleted another number of applications than expected."); // undoes it
    await deleteCodes(sql, eligible.map((p) => p.email));
    return { deleted: deleted.length };
  });
}

async function examine(sql, depts, semester) {
  const standings = await loadStandings(sql, depts, semester.id);
  const inBothRounds = ROUNDS.flatMap((round) => participantsOf(round, standings).map((p) => ({ ...p, round })));
  const found = {
    registrationNotEnded: !(await registrationWindow(sql)).ended,
    undecided: inBothRounds.some((p) => p.stand[p.round].state === "pending"),
    resultsNotSent: inBothRounds.some((p) => !p.deliveries.some((d) => d.round === p.round)),
    emailsUnconfirmed: standings.some((p) => p.deliveries.some((d) => !d.sentAt)),
  };
  return {
    reasons: Object.keys(found).filter((reason) => found[reason]),
    eligible: standings.filter(wasToldRejection),
  };
}

/** The final result is a rejection, and the email that said so is confirmed as sent. */
function wasToldRejection({ stand, deliveries }) {
  return stand.result === "rejected" && deliveries.some((d) => d.outcome === "reject" && d.sentAt);
}
