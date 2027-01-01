// The applicant's own page. There is no account: the token of the personal link says who it is.
// Every link that does not work gets the same answer, so nobody learns whether a person applied, passed
// or was deleted. The link works from the moment the CV result email is confirmed as sent.

import { reject } from "../../shared/http-error.mjs";
import { findCurrentSemester, shareCurrentSemester } from "../semesters/semesters.repository.mjs";
import { sayTaken } from "./bookings.service.mjs";
import { applicationIdFrom } from "./interview-token.mjs";
import { choiceBody } from "./interviews.dto.mjs";
import * as interviews from "./interviews.repository.mjs";
import { closedReason, isOffered } from "./interviews.rules.mjs";
import { loadPerson } from "./people.service.mjs";

const CLOSED = {
  interviewReviewed: "Your interview is already being reviewed, so the slot can no longer change.",
  noDeadline: "Choosing a slot is not open at the moment.",
  deadlinePassed: "The sign-up deadline has passed, so the slot can no longer change.",
};

export async function getInterview({ sql, depts, sign }, token) {
  const semester = await findCurrentSemester(sql);
  const person = await personOf(sql, { depts, sign }, token, semester);
  const slots = await interviews.listSlots(sql, semester.id);
  const reason = closedReason(semester, person, await interviews.findNow(sql));
  const mine = slots.find((slot) => slot.applicationId === person.id);
  // Backup slots are for staff, so they are left out completely. After the deadline only the own slot is shown.
  const others = reason ? [] : slots.filter((slot) => slot !== mine && slot.future && !slot.extra);
  return {
    name: person.name,
    departments: person.departments,
    slotDeadlineAt: semester.slotDeadlineAt,
    canChange: !reason,
    closedReason: reason,
    mySlot: mine ? { id: mine.id, ...times(mine), room: confirmedRoom(mine) } : null,
    freeSlots: others.filter((slot) => isOffered(slot, person)).map((slot) => ({ id: slot.id, ...times(slot) })),
    takenSlots: others.filter((slot) => !isOffered(slot, person)).map(times),
  };
}

/** The room, but only when the confirmation email with this time and this room is known to be sent. */
const confirmedRoom = ({ room, sentVersion, version }) => (sentVersion === version ? room : null);

const times = ({ startsAt, endsAt }) => ({ startsAt, endsAt });

/** Chooses a slot, or changes to another one. */
export async function chooseSlot(context, token, body) {
  await context.withTransaction(async (sql) => {
    // The deadline cannot move until this is finished, and other applicants can go on choosing.
    const semester = await shareCurrentSemester(sql);
    const person = await personOf(sql, context, token, semester, { lock: true });
    const { slotId } = choiceBody(body);
    const slot = await interviews.lockSlot(sql, semester.id, slotId);
    // Waiting for a lock takes time, so look at the clock only now.
    const reason = closedReason(semester, person, await interviews.findNow(sql));
    if (reason) reject(CLOSED[reason], 409);
    if (slot?.applicationId === person.id) return; // they already have this slot
    if (!slot || !isOffered(slot, person)) reject("This time is not free any more. Choose another one.", 409);
    await interviews.saveBooking(sql, person.id, slot.id, null);
  }).catch(sayTaken);
  return getInterview(context, token);
}

async function personOf(sql, { depts, sign }, token, semester, options) {
  const applicationId = applicationIdFrom(sign, token);
  const person = applicationId && semester && (await loadPerson(sql, depts, semester.id, applicationId, options));
  if (!person?.told) reject("This link does not work.", 404);
  return person;
}
