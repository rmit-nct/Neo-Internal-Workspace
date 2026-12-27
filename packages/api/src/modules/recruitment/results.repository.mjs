// SQL for the result dates (table semester) and for the result emails (table result_delivery).

/** The current semester with its result dates and booking links, or undefined. */
export async function findCurrentSemester(sql) {
  const [row] = await sql(
    `SELECT id, starts::text, ends::text, opened, cv_result_at AS "cvResultAt",
            interview_result_at AS "interviewResultAt", booking_links AS "bookingLinks"
       FROM niw_private.semester WHERE is_current`,
  );
  return row;
}

/** Change the current semester. An undefined value stays as it is; a booking link of null is removed. */
export async function updateResultSettings(sql, { cvResultAt, interviewResultAt, bookingLinks }) {
  const [row] = await sql(
    `UPDATE niw_private.semester SET
       cv_result_at = CASE WHEN $1::boolean THEN $2::timestamptz ELSE cv_result_at END,
       interview_result_at = CASE WHEN $3::boolean THEN $4::timestamptz ELSE interview_result_at END,
       booking_links = CASE WHEN $5::boolean THEN
         (SELECT COALESCE(jsonb_object_agg(k, v), '{}'::jsonb) FROM jsonb_each(booking_links || $6::jsonb) AS e(k, v) WHERE v <> 'null'::jsonb)
         ELSE booking_links END
     WHERE is_current
     RETURNING cv_result_at AS "cvResultAt", interview_result_at AS "interviewResultAt", booking_links AS "bookingLinks"`,
    [
      cvResultAt !== undefined, cvResultAt ?? null,
      interviewResultAt !== undefined, interviewResultAt ?? null,
      bookingLinks !== undefined, JSON.stringify(bookingLinks ?? {}),
    ],
  );
  return row;
}

/** The deliveries of these applications, sent or only claimed. */
export function listDeliveries(sql, applicationIds) {
  return sql(
    `SELECT application_id AS id, round, sent_at AS "sentAt"
       FROM niw_private.result_delivery WHERE application_id = ANY($1::uuid[])`,
    [applicationIds],
  );
}

/** Save the claim. Lock the application first and check that there is no delivery yet. */
export function insertClaim(sql, { applicationId, round, outcome, department }) {
  return sql(
    `INSERT INTO niw_private.result_delivery(application_id, round, outcome, department_id) VALUES ($1, $2, $3, $4)`,
    [applicationId, round, outcome, department],
  );
}

export function markSent(sql, applicationId, round) {
  return sql("UPDATE niw_private.result_delivery SET sent_at=now() WHERE application_id=$1 AND round=$2", [applicationId, round]);
}

/** Give the claim back, so the next run tries again. */
export function freeClaim(sql, applicationId, round) {
  return sql("DELETE FROM niw_private.result_delivery WHERE application_id=$1 AND round=$2 AND sent_at IS NULL", [applicationId, round]);
}
