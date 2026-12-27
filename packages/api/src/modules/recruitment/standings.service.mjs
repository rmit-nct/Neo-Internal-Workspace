// Where every application of a semester stands, and whether a round may be released now.
//
//  - A round is released only when its result date has passed AND every application in it is decided.
//    If any is undecided, nothing is sent and the round shows a warning to Admin and managers (T2).
//  - The CV round also needs what the pass emails are about: a sign-up deadline that is still to come, a
//    slot that suits each person who passed, and an address for the personal links.
//  - The interview round waits for the CV round to be fully sent.

import { appUrl } from "../../config/app-url.mjs";
import { listSlots } from "../interviews/interviews.repository.mjs";
import { isOffered } from "../interviews/interviews.rules.mjs";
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
 * The people who passed and still have to get the email about choosing a slot (`waiting`), those of them
 * that no slot suits (`withoutSlots`), and how many slots are missing to give everyone one (`shortage`).
 * The shortage is only a warning: it counts slots, and does not check which slot suits whom.
 */
export async function checkSlots(sql, standings, semesterId) {
  const waiting = standings.filter((p) => p.stand.cv.state === "passed" && !p.deliveries.some((d) => d.round === "cv"));
  if (!waiting.length) return { waiting, withoutSlots: [], shortage: 0 };
  const slots = await listSlots(sql, semesterId);
  const booked = new Set(slots.map((slot) => slot.applicationId));
  const choosing = standings.filter((p) => p.stand.interview.state === "pending" && !booked.has(p.id));
  const offered = slots.filter((slot) => isOffered(slot, { departments: [] }));
  return {
    waiting,
    withoutSlots: waiting.filter((p) => !offered.some((slot) => isOffered(slot, { departments: p.stand.cv.approved }))),
    shortage: Math.max(0, choosing.length - offered.length),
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
  const withoutSlots = slotCheck.withoutSlots.length;
  if (withoutSlots) return { state: "held", reason: "noSuitableSlots", withoutSlots };
  return appUrl() ? null : { state: "held", reason: "appUrlMissing" };
}
