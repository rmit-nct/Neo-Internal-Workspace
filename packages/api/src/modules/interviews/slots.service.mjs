// Adding, changing and deleting interview slots, for managers and Admin. Every change locks the semester
// first, so two people cannot add slots at the same time and no date of the semester moves meanwhile.

import { HttpError, reject } from "../../shared/http-error.mjs";
import { ownsDepartment } from "../recruitment/recruitment.policy.mjs";
import { lockCurrentSemester } from "../semesters/semesters.repository.mjs";
import * as interviews from "./interviews.repository.mjs";
import { buildSlots, checkClashes, checkTimes } from "./interviews.rules.mjs";
import { loadPerson } from "./people.service.mjs";
import { getSlot } from "./schedule.service.mjs";

export async function addSlot(context, staff, slot) {
  const [id] = await addSlots(context, [slot], slot);
  return getSlot(context, staff, id);
}

/** Adds all slots of the request, or none when one of them does not fit. */
export async function addManySlots(context, request) {
  const times = buildSlots(request);
  if (!times.length) reject("No slot fits between from and to.");
  return { created: (await addSlots(context, times, request)).length };
}

function addSlots({ withTransaction }, times, { room, note, extra }) {
  return withTransaction(async (sql) => {
    const semester = await lockSemester(sql);
    const now = await interviews.findNow(sql);
    for (const slot of times) checkTimes(slot, semester, now);
    checkClashes(times.map((slot) => ({ ...slot, room })), await interviews.listSlots(sql, semester.id));
    return interviews.insertSlots(sql, semester.id, times, { room, note, extra });
  });
}

export async function changeSlot(context, staff, slotId, changes) {
  await context.withTransaction(async (sql) => saveChanges(sql, await lockSemester(sql), slotId, changes));
  return getSlot(context, staff, slotId);
}

/**
 * One room for many slots. A slot that is refused does not stop the others: the answer has the reason for
 * each slot, or null when it was saved. Any other error saves nothing at all.
 */
export function setRooms({ withTransaction }, { slotIds, room }) {
  return withTransaction(async (sql) => {
    const semester = await lockSemester(sql);
    const results = [];
    for (const slotId of slotIds) {
      const problem = await saveChanges(sql, semester, slotId, { room }).then(() => null, refusal);
      results.push({ slotId, problem });
    }
    return { results };
  });
}

/** The sentence of a rule that said no. saveChanges checks every rule before it writes anything. */
function refusal(error) {
  if (error instanceof HttpError) return error.message;
  throw error;
}

async function saveChanges(sql, semester, slotId, changes) {
  const slot = await lockSlot(sql, semester, slotId);
  const next = { ...slot, ...changes };
  const moved = +next.startsAt !== +slot.startsAt || +next.endsAt !== +slot.endsAt;
  if (moved) checkTimes(next, semester, await interviews.findNow(sql));
  if (moved || next.room !== slot.room) {
    const others = (await interviews.listSlots(sql, semester.id)).filter((other) => other.id !== slot.id);
    checkClashes([next], others);
    await interviews.raiseVersion(sql, slot.id);
  }
  await interviews.updateSlot(sql, next);
}

export function removeSlot({ withTransaction }, slotId) {
  return withTransaction(async (sql) => {
    const { slot } = await lockSemesterAndSlot(sql, slotId);
    if (slot.applicationId) reject("Someone is booked in this slot. Move or remove the booking first.", 409);
    await interviews.deleteSlot(sql, slot.id);
  });
}

/** Marks a department as not able to interview in this slot, or as able again. */
export async function setDepartmentUnavailable(context, staff, slotId, department, unavailable) {
  if (!ownsDepartment(staff, department)) reject("You can only change the availability of your own department.", 403);
  await context.withTransaction(async (sql) => {
    const { semester, slot } = await lockSemesterAndSlot(sql, slotId);
    const person = slot.applicationId && (await loadPerson(sql, context.depts, semester.id, slot.applicationId));
    if (unavailable && person && person.departments.includes(department))
      reject("The person booked in this slot has an interview with this department. Move or remove the booking first.", 409);
    await interviews.setUnavailable(sql, slot.id, department, unavailable);
  });
  return getSlot(context, staff, slotId);
}

async function lockSemester(sql) {
  return (await lockCurrentSemester(sql)) ?? reject("No current semester.", 404);
}

async function lockSemesterAndSlot(sql, slotId) {
  const semester = await lockSemester(sql);
  return { semester, slot: await lockSlot(sql, semester, slotId) };
}

async function lockSlot(sql, semester, slotId) {
  return (await interviews.lockSlot(sql, semester.id, slotId)) ?? reject("Unknown slot.", 404);
}
