// The result dates and booking links that Admin sets, and the state of each round for the banner.

import { reject } from "../../shared/http-error.mjs";
import { ownsDepartment } from "./recruitment.policy.mjs";
import { findCurrentSemester, updateResultSettings } from "./results.repository.mjs";
import { ROUNDS } from "./rounds.mjs";
import { holdReason, loadStandings, participantsOf, resultDate } from "./standings.service.mjs";

/** Where each round stands. A manager gets the counts of their own department only. */
export async function roundsStatus({ sql, depts }, staff) {
  const semester = await findCurrentSemester(sql);
  if (!semester) return { semesterId: null, rounds: [] };
  const standings = await loadStandings(sql, depts, semester.id);
  const now = new Date();
  return {
    semesterId: semester.id,
    rounds: ROUNDS.map((round) => roundStatus(round, standings, semester, staff, now)),
  };
}

function roundStatus(round, standings, semester, staff, now) {
  const participants = participantsOf(round, standings);
  const hold = holdReason(round, standings, semester, now);
  const mine = participants.filter((p) => staff.role === "admin" || p.stand[round].departments.includes(staff.dept));
  const undecided = participants.filter((p) => p.stand[round].pending.some((d) => ownsDepartment(staff, d)));
  const allSent = participants.length > 0 && participants.every((p) => p.sent.has(round));
  const missing = (hold?.missing ?? []).filter((d) => ownsDepartment(staff, d));
  return {
    round,
    resultAt: resultDate(round, semester),
    state: allSent ? "sent" : (hold?.state ?? "ready"),
    held: hold?.state === "held",
    reason: hold?.reason,
    total: mine.length,
    undecided: undecided.length,
    ...(missing.length && { missingBookingLinks: missing }),
  };
}

export async function getSemester({ sql }) {
  const semester = await findCurrentSemester(sql);
  if (!semester) reject("No current semester.", 404);
  return semester;
}

/** Partial update: only the fields that were sent change. */
export async function changeResultSettings(context, changes) {
  const current = await getSemester(context);
  // Check the dates as they would be after this change, before anything is saved.
  const cv = changes.cvResultAt === undefined ? current.cvResultAt : changes.cvResultAt;
  const interview = changes.interviewResultAt === undefined ? current.interviewResultAt : changes.interviewResultAt;
  if (cv && interview && new Date(interview) < new Date(cv))
    reject("The interview result date cannot be before the CV result date.");
  return updateResultSettings(context.sql, changes);
}
