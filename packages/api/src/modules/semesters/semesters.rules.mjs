// The rules between the dates of a semester, as pure functions (no database, no clock), so they are easy
// to read and test. The check functions stop with a message that names the two dates that do not fit.

import { reject } from "../../shared/http-error.mjs";
import { endOfDay } from "../../shared/vietnam-time.mjs";

const time = (instant) => new Date(instant).getTime();

/** The interview round comes after the CV round. The same moment is allowed. */
export function checkResultOrder({ cvResultAt, interviewResultAt }) {
  if (cvResultAt && interviewResultAt && time(interviewResultAt) < time(cvResultAt))
    reject("The interview result date (interviewResultAt) cannot be before the CV result date (cvResultAt).");
}

/** Every rule, for a whole semester as it would be saved. */
export function checkSemester(semester) {
  const { starts, ends, cvResultAt, milestones } = semester;
  // Days are written year first, so comparing the text compares the days.
  if (starts > ends) reject("Registration start (starts) cannot be after registration end (ends).");
  if (cvResultAt && time(cvResultAt) < endOfDay(ends).getTime())
    reject("The CV result date (cvResultAt) cannot be before registration is over: the last day (ends) counts in full, in Vietnam time.");
  checkResultOrder(semester);

  const inOrder = [
    ["kick-start (kickstartAt)", milestones.kickstartAt],
    ["midterm showcase (midtermShowcaseAt)", milestones.midtermShowcaseAt],
    ["demo day (demoDayAt)", milestones.demoDayAt],
  ].filter(([, at]) => at);
  for (let i = 1; i < inOrder.length; i++) {
    const [[earlier, first], [later, second]] = [inOrder[i - 1], inOrder[i]];
    if (time(first) > time(second)) reject(`The milestones must be in order: ${earlier} cannot be after ${later}.`);
  }
}

/**
 * The state of registration on the day `today`, both in Vietnam. "open" is the same answer as `accepting`
 * in the public GET /semester (server.mjs). "upcoming" means it opens by itself on its first day, so a
 * semester that Admin has not opened is "closed".
 */
export function registrationState({ starts, ends, opened }, today) {
  if (!opened || today > ends) return "closed";
  return today < starts ? "upcoming" : "open";
}
