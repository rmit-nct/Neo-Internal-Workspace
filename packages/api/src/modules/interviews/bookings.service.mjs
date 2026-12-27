// Staff book, move and remove anyone in the schedule, before and after the sign-up deadline, and note who
// came. What applicants do themselves is in applicant.service.mjs.

import { reject } from "../../shared/http-error.mjs";
import { lockCurrentSemester } from "../semesters/semesters.repository.mjs";
import * as interviews from "./interviews.repository.mjs";
import { suits } from "./interviews.rules.mjs";
import { loadPerson } from "./people.service.mjs";
import { getSlot } from "./schedule.service.mjs";

const NO_SEMESTER = "No current semester.";
const TAKEN = "This slot is already taken.";

/** Books a person, or moves them when they have another slot. */
export async function bookForPerson(context, staff, applicationId, { slotId, fromSlotId }) {
  await context.withTransaction(async (sql) => {
    const semester = (await lockCurrentSemester(sql)) ?? reject(NO_SEMESTER, 404);
    const person = (await loadPerson(sql, context.depts, semester.id, applicationId, { lock: true })) ?? reject("Unknown application.", 404);
    if (!person.departments.length) reject("This person did not pass the CV round.", 409);
    if (!person.told) reject("The CV result email to this person is not confirmed as sent yet.", 409);
    const slot = (await interviews.lockSlot(sql, semester.id, slotId)) ?? reject("Unknown slot.", 404);
    if (slot.applicationId === person.id) return; // they already have this slot
    await checkStillIn(sql, person.id, fromSlotId);
    if (slot.applicationId) reject(TAKEN, 409);
    if (!slot.future) reject("This slot has already started.", 409);
    if (!suits(slot, person.departments)) reject("This slot is not available for all departments of this person.", 409);
    await interviews.saveBooking(sql, person.id, slot.id, staff.id);
  }).catch(sayTaken);
  return getSlot(context, staff, slotId);
}

/** Stops when this person was booked, moved or removed since the staff member loaded the page. */
async function checkStillIn(sql, applicationId, fromSlotId) {
  if (fromSlotId !== undefined && fromSlotId !== (await interviews.findSlotIdOf(sql, applicationId)))
    reject("This person has another slot by now, or none.", 409);
}

/** The locks prevent this, but if the database itself refuses a second booking, give the same answer. */
export function sayTaken(error) {
  if (error.code === "23505") reject(TAKEN, 409);
  throw error;
}

export function removeBooking({ withTransaction }, applicationId, fromSlotId) {
  return withTransaction(async (sql) => {
    const semester = (await lockCurrentSemester(sql)) ?? reject(NO_SEMESTER, 404);
    await checkStillIn(sql, applicationId, fromSlotId);
    if (!(await interviews.deleteBooking(sql, semester.id, applicationId))) reject("This person has no slot.", 404);
  });
}

export async function setAttendance(context, staff, applicationId, attendance) {
  const slotId = await context.withTransaction(async (sql) => {
    const semester = (await lockCurrentSemester(sql)) ?? reject(NO_SEMESTER, 404);
    return interviews.updateAttendance(sql, semester.id, applicationId, attendance);
  });
  return getSlot(context, staff, slotId ?? reject("This person has no slot.", 404));
}
