// Shortcuts for the interview tests: four people whose CV results were sent, and slots on one later day.
import { createApplication, openSemester } from "./helpers.mjs";
import { call, day, decide, endRegistration, hours, release, sql } from "./admin-desk.mjs";

export const DAY = day(5);
export const at = (time, on = DAY) => new Date(`${on}T${time}:00+07:00`).toISOString();

/** tech passed for Tech, both for Tech and HR, marcom for Marcom, and rejected did not pass. */
export async function preparePeople() {
  await openSemester();
  const people = {
    tech: await createApplication({ fullName: "Demo Tech", choice1: "technology" }),
    both: await createApplication({ fullName: "Demo Both", choice1: "technology", choice2: "hr" }),
    marcom: await createApplication({ fullName: "Demo Marcom", choice1: "contentWriter" }),
    rejected: await createApplication({ fullName: "Demo Rejected", choice1: "hr" }),
  };
  await decide(people.tech.id, "cv", "tech", "approved");
  await decide(people.both.id, "cv", "tech", "approved");
  await decide(people.both.id, "cv", "hr", "approved");
  await decide(people.marcom.id, "cv", "marcom", "approved");
  await decide(people.rejected.id, "cv", "hr", "rejected");
  await endRegistration();
  const { sent } = await release("cv");
  if (sent !== 4) throw Error("The CV results were not sent.");
  await resetInterviews();
  return people;
}

/** No slots and no bookings, and the deadline is tomorrow. */
export async function resetInterviews() {
  await sql("DELETE FROM niw_private.interview_booking");
  await sql("DELETE FROM niw_private.interview_slot");
  await sql("UPDATE niw_private.semester SET interview_result_at=NULL WHERE is_current");
  await setDeadline(hours(24));
}

/** Straight in the database, because the settings refuse nothing here but cost a request each time. */
export const setDeadline = (moment) =>
  sql("UPDATE niw_private.semester SET slot_deadline_at=$1 WHERE is_current", [moment]);

/** Adds one slot of 30 minutes and returns its id. */
export async function addSlot(time, { on = DAY, room = null, extra = false, unavailable = [] } = {}) {
  const [{ id }] = await sql(
    `INSERT INTO niw_private.interview_slot(term, starts_at, ends_at, room, extra)
     SELECT id, $1::timestamptz, $1::timestamptz + interval '30 minutes', $2, $3 FROM niw_private.semester WHERE is_current RETURNING id`,
    [at(time, on), room, extra],
  );
  for (const department of unavailable)
    await sql("INSERT INTO niw_private.interview_slot_unavailable VALUES ($1, $2)", [id, department]);
  return id;
}

export const book = (person, slotId, who = "admin") =>
  call("PUT", `/staff/interviews/bookings/${person.id}`, who, { slotId });
export const schedule = async (who = "admin") => (await call("GET", "/staff/interviews", who)).json();
