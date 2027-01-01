// SQL for the table semester. Other modules read the current semester with findCurrentSemester.

const COLUMNS = `id, starts::text, ends::text, opened, semester_start::text AS "semesterStart",
  cv_result_at AS "cvResultAt", interview_result_at AS "interviewResultAt", booking_links AS "bookingLinks",
  kickstart_at AS "kickstartAt", midterm_showcase_at AS "midtermShowcaseAt", demo_day_at AS "demoDayAt",
  first_meeting AS "firstMeeting", slot_deadline_at AS "slotDeadlineAt"`;

/** Turns a row into a Semester (see semesters.model.mjs). */
function toSemester(row) {
  if (!row) return undefined;
  const { kickstartAt, midtermShowcaseAt, demoDayAt, firstMeeting, ...semester } = row;
  return {
    ...semester,
    milestones: { kickstartAt, midtermShowcaseAt, demoDayAt },
    firstMeeting: { at: null, room: null, agenda: null, ...firstMeeting },
  };
}

/** The current semester, or undefined. */
export async function findCurrentSemester(sql) {
  const [row] = await sql(`SELECT ${COLUMNS} FROM niw_private.semester WHERE is_current`);
  return toSemester(row);
}

/**
 * Like findCurrentSemester, and locks the semester until the transaction ends: nobody else can change it
 * or add an application to it meanwhile. Use it in a transaction.
 */
export async function lockCurrentSemester(sql) {
  const [row] = await sql(`SELECT ${COLUMNS} FROM niw_private.semester WHERE is_current FOR UPDATE`);
  return toSemester(row);
}

/**
 * Like lockCurrentSemester, but others who use this function do not have to wait for each other. Only a
 * change of the semester waits.
 */
export async function shareCurrentSemester(sql) {
  const [row] = await sql(`SELECT ${COLUMNS} FROM niw_private.semester WHERE is_current FOR SHARE`);
  return toSemester(row);
}

/** Saves all settings of a semester. Lock it first, so that no other change is overwritten. */
export async function updateSemester(sql, semester) {
  const { milestones } = semester;
  const [row] = await sql(
    `UPDATE niw_private.semester SET
       registration_opens_at=CASE WHEN starts=$2 THEN registration_opens_at END,
       registration_closes_at=CASE WHEN ends=$3 THEN registration_closes_at END,
       starts=$2, ends=$3, opened=$4, semester_start=$5, cv_result_at=$6, interview_result_at=$7,
       booking_links=$8::jsonb, kickstart_at=$9, midterm_showcase_at=$10, demo_day_at=$11, first_meeting=$12::jsonb,
       slot_deadline_at=$13
     WHERE id=$1 RETURNING ${COLUMNS}`,
    [
      semester.id, semester.starts, semester.ends, semester.opened, semester.semesterStart,
      semester.cvResultAt, semester.interviewResultAt, JSON.stringify(semester.bookingLinks),
      milestones.kickstartAt, milestones.midtermShowcaseAt, milestones.demoDayAt,
      JSON.stringify(semester.firstMeeting), semester.slotDeadlineAt,
    ],
  );
  return toSemester(row);
}

/** The database clock and the same effective window used to admit applications. */
export async function registrationWindow(sql) {
  const [window] = await sql(`SELECT CASE WHEN accepting THEN 'open'
    WHEN opened AND statement_timestamp() < opens_at THEN 'upcoming' ELSE 'closed' END AS state,
    statement_timestamp() >= closes_at AS ended FROM niw_private.registration_window`);
  return window;
}
