// Where every application of a semester stands, and whether a round may be released now.
//
//  - A round is released only when its result date has passed AND every application in it is decided.
//    If any is undecided, nothing is sent and the round shows a warning to Admin and managers (T2).
//  - The CV round also needs what the pass emails are about: a sign-up deadline that is still to come, a
//    slot that suits each person who passed, and an address for the personal links.
//  - The interview round waits for the CV round to be fully sent.

import { appUrl } from "../../config/app-url.mjs";
import { listSlots } from "../interviews/interviews.repository.mjs";
import { isFree, isOffered } from "../interviews/interviews.rules.mjs";
import { listForSemester } from "./applicants.repository.mjs";
import { listDecisions } from "./decisions.repository.mjs";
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

/** May people still choose a slot? Without that, the pass email makes no sense. */
export const signUpOpen = ({ slotDeadlineAt }, now) => slotDeadlineAt !== null && new Date(slotDeadlineAt) > now;

/**
 * Whether everyone can get an interview slot. This matters before the pass emails go out, and also after,
 * until everyone is booked:
 *  - waiting       passed, and the email about choosing a slot still has to be sent
 *  - withoutSlots  have no slot yet, and no free one suits all their departments
 *  - shortage      how many slots are missing to give everyone one. Only a warning: it counts slots, and
 *                  does not check which slot suits whom.
 * Backup slots count only when staff give out the slots: the emails are out and the deadline has passed.
 */
export async function checkSlots(sql, standings, semester, now) {
  const slots = await listSlots(sql, semester.id);
  const booked = new Set(slots.map((slot) => slot.applicationId));
  const waiting = standings.filter((p) => p.stand.cv.state === "passed" && !p.deliveries.some((d) => d.round === "cv"));
  const choosing = standings.filter((p) => p.stand.interview.state === "pending" && !booked.has(p.id));
  const usable = !waiting.length && semester.slotDeadlineAt && !signUpOpen(semester, now) ? isFree : isOffered;
  return {
    waiting,
    withoutSlots: choosing.filter((p) => !slots.some((slot) => usable(slot, p.stand.interview))),
    shortage: Math.max(0, choosing.length - slots.filter((slot) => usable(slot, { departments: [] })).length),
  };
}

/** Why a round cannot be released now, or null when it can. Shared by the status page and the job. */
export function holdReason(round, standings, semester, now, slotCheck) {
  const participants = participantsOf(round, standings);
  const date = resultDate(round, semester);
  if (!date) return { state: "notScheduled" };
  if (new Date(date) > now) return { state: "scheduled" };
  const undecided = participants.filter((p) => p.stand[round].state === "pending").length;
  if (undecided) return { state: "held", reason: "undecided", undecided };
  if (round === "interview")
    return standings.every((p) => p.sent.has("cv")) ? null : { state: "held", reason: "cvNotSent" };

  if (!slotCheck.waiting.length) return null; // no pass email left to send
  if (!signUpOpen(semester, now)) return { state: "held", reason: "noSlotDeadline" };
  const withoutSlots = slotCheck.withoutSlots.filter((p) => slotCheck.waiting.includes(p)).length;
  if (withoutSlots) return { state: "held", reason: "noSuitableSlots", withoutSlots };
  return appUrl() ? null : { state: "held", reason: "appUrlMissing" };
}
