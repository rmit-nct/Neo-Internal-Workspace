// SQL for the interview slots and their bookings. `sql` comes first in every function, so the same
// function works on its own and inside a transaction.

/** The start of the first slot and the end of the last one, or null for both when there are none. */
export async function findSlotRange(sql, semesterId) {
  const [row] = await sql(
    `SELECT min(starts_at) AS "firstStart", max(ends_at) AS "lastEnd" FROM niw_private.interview_slot WHERE term=$1`,
    [semesterId],
  );
  return row;
}

/** The time by the clock of the database. Unlike now(), it goes on during a transaction. */
export async function findNow(sql) {
  const [row] = await sql("SELECT clock_timestamp() AS now");
  return row.now;
}

/** The slots of a semester in order of time, each with its booking (the last columns are null without one). */
export function listSlots(sql, semesterId, slotId = null) {
  return sql(
    `SELECT s.id, s.starts_at AS "startsAt", s.ends_at AS "endsAt", s.room, s.note, s.extra,
            ARRAY(SELECT u.department_id FROM niw_private.interview_slot_unavailable u
                   WHERE u.slot_id = s.id ORDER BY 1) AS unavailable,
            s.starts_at > clock_timestamp() AS future,
            b.application_id AS "applicationId", b.attendance, b.booked_by AS "bookedBy", b.version,
            b.sent_version AS "sentVersion", b.sent_at AS "sentAt", b.claimed_at AS "claimedAt"
       FROM niw_private.interview_slot s
       LEFT JOIN niw_private.interview_booking b ON b.slot_id = s.id
      WHERE s.term=$1 AND ($2::uuid IS NULL OR s.id=$2)
      ORDER BY s.starts_at, s.room, s.id`,
    [semesterId, slotId],
  );
}

/**
 * One slot like in listSlots, or undefined, and locks it until the transaction ends. The lock comes first
 * in a query of its own, so the booking is read after everyone who had the lock before is finished.
 */
export async function lockSlot(sql, semesterId, slotId) {
  await sql("SELECT id FROM niw_private.interview_slot WHERE term=$1 AND id=$2 FOR UPDATE", [semesterId, slotId]);
  return (await listSlots(sql, semesterId, slotId))[0];
}

/** Saves new slots that share a room, a note and `extra`, and returns their ids. */
export async function insertSlots(sql, semesterId, slots, { room, note, extra }) {
  const rows = await sql(
    `INSERT INTO niw_private.interview_slot(term, starts_at, ends_at, room, note, extra)
     SELECT $1, t.starts_at, t.ends_at, $4, $5, $6 FROM unnest($2::timestamptz[], $3::timestamptz[]) AS t(starts_at, ends_at)
     RETURNING id`,
    [semesterId, slots.map((s) => s.startsAt.toISOString()), slots.map((s) => s.endsAt.toISOString()), room, note, extra],
  );
  return rows.map((row) => row.id);
}

export function updateSlot(sql, { id, startsAt, endsAt, room, note, extra }) {
  return sql(
    "UPDATE niw_private.interview_slot SET starts_at=$2, ends_at=$3, room=$4, note=$5, extra=$6 WHERE id=$1",
    [id, startsAt, endsAt, room, note, extra],
  );
}

export function deleteSlot(sql, slotId) {
  return sql("DELETE FROM niw_private.interview_slot WHERE id=$1", [slotId]);
}

export function setUnavailable(sql, slotId, department, unavailable) {
  return sql(
    unavailable
      ? "INSERT INTO niw_private.interview_slot_unavailable(slot_id, department_id) VALUES ($1, $2) ON CONFLICT DO NOTHING"
      : "DELETE FROM niw_private.interview_slot_unavailable WHERE slot_id=$1 AND department_id=$2",
    [slotId, department],
  );
}

/** The person in this slot has a new time or room, so an email that was sent earlier is out of date. */
export function raiseVersion(sql, slotId) {
  return sql("UPDATE niw_private.interview_booking SET version=version+1 WHERE slot_id=$1", [slotId]);
}

const PERSON = `SELECT id, fields->>'fullName' AS "fullName", fields->>'choice1' AS choice1, fields->>'choice2' AS choice2
  FROM niw_private.applications WHERE term=$1 AND id=$2`;

/** The name and the two choices of one applicant of this semester, or undefined. */
export async function findPerson(sql, semesterId, applicationId) {
  return (await sql(PERSON, [semesterId, applicationId]))[0];
}

/** Like findPerson, and locks the application until the transaction ends. */
export async function lockPerson(sql, semesterId, applicationId) {
  return (await sql(PERSON + " FOR UPDATE", [semesterId, applicationId]))[0];
}

/** Books the slot, or moves the booking this person already has. A move needs a new email and attendance. */
export function saveBooking(sql, applicationId, slotId, staffId) {
  return sql(
    `INSERT INTO niw_private.interview_booking AS b (application_id, slot_id, booked_by) VALUES ($1, $2, $3)
     ON CONFLICT (application_id) DO UPDATE
       SET slot_id=excluded.slot_id, booked_by=excluded.booked_by, booked_at=now(), attendance='unknown', version=b.version+1`,
    [applicationId, slotId, staffId],
  );
}

/** The slot this person is booked in, or null. */
export async function findSlotIdOf(sql, applicationId) {
  const [row] = await sql(`SELECT slot_id AS "slotId" FROM niw_private.interview_booking WHERE application_id=$1`, [applicationId]);
  return row?.slotId ?? null;
}

// Only bookings of this semester.
const IN_SEMESTER = `application_id=$2 AND slot_id IN (SELECT id FROM niw_private.interview_slot WHERE term=$1)`;

/** Returns whether there was a booking. */
export async function deleteBooking(sql, semesterId, applicationId) {
  const rows = await sql(`DELETE FROM niw_private.interview_booking WHERE ${IN_SEMESTER} RETURNING id`, [semesterId, applicationId]);
  return rows.length > 0;
}

/** Returns the id of the slot, or undefined when this person has none. */
export async function updateAttendance(sql, semesterId, applicationId, attendance) {
  const [row] = await sql(
    `UPDATE niw_private.interview_booking SET attendance=$3 WHERE ${IN_SEMESTER} RETURNING slot_id AS "slotId"`,
    [semesterId, applicationId, attendance],
  );
  return row?.slotId;
}

/** Clears the note of every slot these people are booked in. */
export function clearNotesOf(sql, applicationIds) {
  return sql(
    `UPDATE niw_private.interview_slot SET note=NULL
      WHERE id IN (SELECT slot_id FROM niw_private.interview_booking WHERE application_id = ANY($1::uuid[]))`,
    [applicationIds],
  );
}
