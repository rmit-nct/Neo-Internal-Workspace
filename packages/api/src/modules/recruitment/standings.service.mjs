// Where every application of a semester stands, and whether a round may be released now.
//
//  - A round is released only when its result date has passed AND every application in it is decided.
//    If any is undecided, nothing is sent and the round shows a warning to Admin and managers (T2).
//  - The CV round also needs a booking link for each department that approved someone.
//  - The interview round waits for the CV round to be fully sent.

import { listForSemester } from "./applicants.repository.mjs";
import { listDecisions } from "./decisions.repository.mjs";
import { DEPARTMENTS } from "./recruitment.model.mjs";
import { listDeliveries } from "./results.repository.mjs";
import { chosenDepartments, standing } from "./rounds.mjs";

/**
 * Every application of the semester with its standing (`stand`), its result emails (`deliveries`) and the
 * rounds that are confirmed as sent (`sent`).
 */
export async function loadStandings(sql, depts, semesterId) {
  const applications = await listForSemester(sql, semesterId);
  if (!applications.length) return [];
  const ids = applications.map((a) => a.id);
  const decisions = await listDecisions(sql, ids);
  const deliveries = await listDeliveries(sql, ids);
  return applications.map((application) => ({
    ...application,
    stand: standing(chosenDepartments(application, depts), decisions.filter((d) => d.id === application.id)),
    deliveries: deliveries.filter((d) => d.id === application.id),
    sent: new Set(deliveries.filter((d) => d.id === application.id && d.sentAt).map((d) => d.round)),
  }));
}

/** Everyone is in the CV round. Only those who passed it are in the interview round. */
export const participantsOf = (round, standings) =>
  standings.filter((p) => round === "cv" || p.stand.cv.state === "passed");

export const resultDate = (round, semester) => (round === "cv" ? semester.cvResultAt : semester.interviewResultAt);

/** The departments that still need a booking link before the CV pass emails can go out. */
export function missingLinks(participants, bookingLinks) {
  const needed = new Set(participants.filter((p) => p.stand.cv.state === "passed").flatMap((p) => p.stand.cv.approved));
  return DEPARTMENTS.filter((d) => needed.has(d) && !bookingLinks?.[d]);
}

/** Why a round cannot be released now, or null when it can. Shared by the status page and the job. */
export function holdReason(round, standings, semester, now) {
  const participants = participantsOf(round, standings);
  const date = resultDate(round, semester);
  if (!date) return { state: "notScheduled" };
  if (new Date(date) > now) return { state: "scheduled" };
  const undecided = participants.filter((p) => p.stand[round].state === "pending").length;
  if (undecided) return { state: "held", reason: "undecided", undecided };
  if (round === "cv") {
    const missing = missingLinks(participants, semester.bookingLinks);
    if (missing.length) return { state: "held", reason: "missingBookingLinks", missing };
  } else if (!standings.every((p) => p.sent.has("cv"))) {
    return { state: "held", reason: "cvNotSent" };
  }
  return null;
}
