// Reading and changing the settings of the current semester.

import { reject } from "../../shared/http-error.mjs";
import { findSlotRange } from "../interviews/interviews.repository.mjs";
import { listStartedRounds } from "../recruitment/results.repository.mjs";
import { findCurrentSemester, lockCurrentSemester, updateSemester } from "./semesters.repository.mjs";
import { checkResultOrder, checkSemester, checkSlotDates } from "./semesters.rules.mjs";

const NO_SEMESTER = "No current semester.";

export async function getSemester({ sql }) {
  return (await findCurrentSemester(sql)) ?? reject(NO_SEMESTER, 404);
}

/** Changes the settings that were sent, and returns all of them. */
export function changeSemester(context, changes) {
  return change(context, changes, checkSemester);
}

/**
 * The older results address. It never compared the CV result date with the registration dates, and its
 * clients rely on that, so of the settings it checks only the order of the two results. Use changeSemester in new code.
 */
export function changeResultSettings(context, changes) {
  return change(context, changes, checkResultOrder);
}

/** Everything is checked as it would be after the change, before anything is saved. */
function change({ withTransaction }, changes, check) {
  return withTransaction(async (sql) => {
    const current = (await lockCurrentSemester(sql)) ?? reject(NO_SEMESTER, 404);
    const next = merge(current, changes);
    await checkStartedRounds(sql, current, next);
    check(next);
    checkSlotDates(next, await findSlotRange(sql, current.id));
    return updateSemester(sql, next);
  });
}

/** The groups are merged field by field, so sending only the room keeps the agenda. */
function merge(current, changes) {
  const links = Object.entries({ ...current.bookingLinks, ...changes.bookingLinks });
  return {
    ...current,
    ...changes,
    bookingLinks: Object.fromEntries(links.filter(([, url]) => url !== null)),
    milestones: { ...current.milestones, ...changes.milestones },
    firstMeeting: { ...current.firstMeeting, ...changes.firstMeeting },
  };
}

/** A result date stays as it is from the first result email of its round. Sending the same date is fine. */
async function checkStartedRounds(sql, current, next) {
  const started = await listStartedRounds(sql, current.id);
  const moved = (key) => new Date(current[key] ?? 0).getTime() !== new Date(next[key] ?? 0).getTime();
  if (started.includes("cv") && moved("cvResultAt"))
    reject("The CV result date (cvResultAt) can no longer change, because its emails already started going out.", 409);
  if (started.includes("interview") && moved("interviewResultAt"))
    reject("The interview result date (interviewResultAt) can no longer change, because its emails already started going out.", 409);
}
