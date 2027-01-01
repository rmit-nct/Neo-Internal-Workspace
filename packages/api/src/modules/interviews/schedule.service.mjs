// The schedule as managers and Admin see it. Everyone gets the same one, with the names of the people who
// booked, because the heads run the interviews together. What an applicant wrote stays in the recruitment
// module with its own rules: `canOpen` says whether this reviewer may open that page.

import { reject } from "../../shared/http-error.mjs";
import { ownsDepartment } from "../recruitment/recruitment.policy.mjs";
import { loadStandings } from "../recruitment/standings.service.mjs";
import { findCurrentSemester } from "../semesters/semesters.repository.mjs";
import { findNow, listSlots } from "./interviews.repository.mjs";
import { isFree } from "./interviews.rules.mjs";

export async function getSchedule({ sql, depts }, staff) {
  const semester = (await findCurrentSemester(sql)) ?? reject("No current semester.", 404);
  const slots = await listSlots(sql, semester.id);
  const people = await loadStandings(sql, depts, semester.id);
  const { slotDeadlineAt } = semester;
  return {
    semesterId: semester.id,
    slotDeadlineAt,
    deadlinePassed: slotDeadlineAt !== null && slotDeadlineAt <= (await findNow(sql)),
    slots: slots.map((slot) => slotView(slot, people, staff)),
    waiting: waitingPeople(slots, people, staff),
  };
}

/** One slot of the schedule, for the answer after a change. */
export async function getSlot(context, staff, slotId) {
  return (await getSchedule(context, staff)).slots.find((slot) => slot.id === slotId) ?? reject("Unknown slot.", 404);
}

function slotView({ id, startsAt, endsAt, room, note, extra, unavailable, ...booking }, people, staff) {
  const person = people.find((p) => p.id === booking.applicationId);
  return {
    id, startsAt, endsAt, room, note, extra, unavailable,
    booking: person
      ? {
          ...personView(person, staff),
          attendance: booking.attendance,
          bookedBy: booking.bookedBy ? "staff" : "applicant",
          mailSentAt: booking.sentAt,
          mailNeedsUpdate: booking.sentAt !== null && booking.sentVersion < booking.version,
          // Being sent right now, or nobody knows whether it went out. See confirmations.service.mjs.
          mailUnconfirmed: booking.claimedAt !== null,
        }
      : null,
  };
}

const personView = (person, staff) => ({
  applicationId: person.id,
  name: person.fullName,
  sid: person.email.split("@")[0],
  departments: person.stand.interview.departments,
  canOpen: person.stand.chosen.some((d) => ownsDepartment(staff, d)),
});

/**
 * Everyone who passed the CV round, still has an interview to come and has no slot. `freeSlots` counts the
 * free slots that suit all their departments: 0 means that person cannot choose anything. `freeBackupSlots`
 * counts the backup slots that staff could give them.
 */
function waitingPeople(slots, people, staff) {
  const booked = new Set(slots.map((slot) => slot.applicationId));
  return people
    .filter((p) => p.stand.interview.state === "pending" && !booked.has(p.id))
    .map((p) => {
      const suitable = slots.filter((slot) => isFree(slot, p.stand.interview));
      return {
        ...personView(p, staff),
        cvResultSent: p.sent.has("cv"),
        freeSlots: suitable.filter((slot) => !slot.extra).length,
        freeBackupSlots: suitable.filter((slot) => slot.extra).length,
      };
    });
}
