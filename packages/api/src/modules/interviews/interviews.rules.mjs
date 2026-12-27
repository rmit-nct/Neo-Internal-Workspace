// The rules for interview slots, as pure functions (no database), so they are easy to read and test.

import { clockOf, dayOf, startOfDay } from "../../shared/vietnam-time.mjs";
import { reject } from "../../shared/http-error.mjs";

export const MIN_MINUTES = 5;
export const MAX_MINUTES = 240;
const MINUTE = 60_000;

/** "09:30" as minutes since midnight. "24:00" is the end of the day. */
export const minutesOf = (clock) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));

/**
 * The times of a bulk request: slots of `minutes` one after the other, from `from` to `to` on one day in
 * Vietnam. A slot that would touch the gap (such as lunch) is left out and the next one starts after it.
 * A slot that would end after `to` is left out too.
 */
export function buildSlots({ day, from, to, minutes, skipFrom, skipTo }) {
  const midnight = startOfDay(day).getTime();
  const slots = [];
  let start = minutesOf(from);
  while (start + minutes <= minutesOf(to)) {
    if (skipFrom && start < minutesOf(skipTo) && start + minutes > minutesOf(skipFrom)) {
      start = minutesOf(skipTo);
      continue;
    }
    slots.push({
      startsAt: new Date(midnight + start * MINUTE),
      endsAt: new Date(midnight + (start + minutes) * MINUTE),
    });
    start += minutes;
  }
  return slots;
}

/** New times must be in the future and fit between the sign-up deadline and the interview results. */
export function checkTimes(slot, { slotDeadlineAt, interviewResultAt }, now) {
  const minutes = (slot.endsAt - slot.startsAt) / MINUTE;
  if (minutes < MIN_MINUTES || minutes > MAX_MINUTES)
    reject(`A slot must take from ${MIN_MINUTES} to ${MAX_MINUTES} minutes.`);
  if (slot.startsAt <= now) reject(`The slot at ${describe(slot)} is already in the past.`);
  if (slotDeadlineAt && slot.startsAt <= slotDeadlineAt)
    reject(`The slot at ${describe(slot)} must start after the sign-up deadline (slotDeadlineAt).`);
  if (interviewResultAt && slot.endsAt > interviewResultAt)
    reject(`The slot at ${describe(slot)} must end before the interview result date (interviewResultAt).`);
}

/**
 * Two slots may overlap only when both have a room and the rooms are different: that is two interviews
 * at the same time. Without rooms it is most likely the same request sent twice.
 */
export function checkClashes(slots, others) {
  for (const slot of slots) {
    const clash = others.find((other) => slot.startsAt < other.endsAt && other.startsAt < slot.endsAt && !twoRooms(slot, other));
    if (clash)
      reject(`There is already a slot at ${describe(clash)}. To hold two interviews at the same time, give each slot a different room.`, 409);
  }
}

const twoRooms = (a, b) => Boolean(a.room && b.room) && a.room.toLowerCase() !== b.room.toLowerCase();

const describe = ({ startsAt, endsAt }) => `${dayOf(startsAt)} ${clockOf(startsAt)} to ${clockOf(endsAt)}`;

/** Can all these departments interview in this slot? */
export const suits = (slot, departments) => !departments.some((d) => slot.unavailable.includes(d));

/** Nobody is booked, it is still to come, and all departments of the person can be there. */
export const isFree = (slot, person) => !slot.applicationId && slot.future && suits(slot, person.departments);

/** May an applicant choose this slot? Backup slots are only given out by staff. */
export const isOffered = (slot, person) => isFree(slot, person) && !slot.extra;

/** Why an applicant cannot choose or change a slot now, or null when they can. `now` is the database's clock. */
export function closedReason({ slotDeadlineAt }, person, now) {
  if (person.decided) return "interviewReviewed";
  if (!slotDeadlineAt) return "noDeadline";
  return now >= slotDeadlineAt ? "deadlinePassed" : null;
}
