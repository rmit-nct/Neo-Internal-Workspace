// The state of each round, for the banner above the list.

import { findCurrentSemester } from "../semesters/semesters.repository.mjs";
import { ownsDepartment } from "./recruitment.policy.mjs";
import { ROUNDS } from "./rounds.mjs";
import { checkSlots, holdReason, loadStandings, participantsOf, resultDate } from "./standings.service.mjs";

/** Where each round stands. A manager gets the counts of their own department only. */
export async function roundsStatus({ sql, depts }, staff) {
  const semester = await findCurrentSemester(sql);
  if (!semester) return { semesterId: null, rounds: [] };
  const standings = await loadStandings(sql, depts, semester.id);
  const now = new Date();
  const slotCheck = await checkSlots(sql, standings, semester, now);
  return {
    semesterId: semester.id,
    rounds: ROUNDS.map((round) => roundStatus(round, standings, semester, staff, now, slotCheck)),
  };
}

function roundStatus(round, standings, semester, staff, now, slotCheck) {
  const participants = participantsOf(round, standings);
  const hold = holdReason(round, standings, semester, now, slotCheck);
  const mine = participants.filter((p) => staff.role === "admin" || p.stand[round].departments.includes(staff.dept));
  const undecided = participants.filter((p) => p.stand[round].pending.some((d) => ownsDepartment(staff, d)));
  const allSent = participants.length > 0 && participants.every((p) => p.sent.has(round));
  // A manager gets the number of their own department only, and not the shortage, which is about everyone.
  const withoutSlots = round === "cv" ? slotCheck.withoutSlots.filter((p) => p.stand.cv.approved.some((d) => ownsDepartment(staff, d))) : [];
  const shortage = round === "cv" && staff.role === "admin" ? slotCheck.shortage : 0;
  return {
    round,
    resultAt: resultDate(round, semester),
    state: allSent ? "sent" : (hold?.state ?? "ready"),
    held: hold?.state === "held",
    reason: hold?.reason,
    total: mine.length,
    undecided: undecided.length,
    ...(withoutSlots.length && { withoutSlots: withoutSlots.length }),
    ...(shortage && { slotShortage: shortage }),
  };
}
