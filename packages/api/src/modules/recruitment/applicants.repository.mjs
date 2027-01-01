// SQL for the applications table. `sql` comes first in every function, so the same function works on
// its own and inside a transaction. `scope` comes from visibleScope in the policy file: an application
// outside it is not found.

// $1 and $2 are always scope.all and scope.choices.
const IN_SCOPE = "($1 OR fields->>'choice1'=ANY($2::text[]) OR fields->>'choice2'=ANY($2::text[]))";

/**
 * The table's columns only, newest first. Phone, date of birth, answers and the CV itself are left
 * out, so a list response never carries them. `total` counts all matches, also those past the limit.
 */
export function listApplications(sql, scope, limit) {
  return sql(
    `SELECT id, email, verified,
            fields->>'fullName' AS "fullName", fields->>'school' AS school,
            fields->>'major' AS major, fields->>'semester' AS semester,
            fields->>'choice1' AS choice1, fields->>'choice2' AS choice2,
            fields->>'cvName' AS "cvName", octet_length(cv)::int AS "cvBytes",
            (count(*) OVER ())::int AS total
       FROM niw_private.applications
      WHERE ${IN_SCOPE}
      ORDER BY verified DESC, id
      LIMIT $3`,
    [scope.all, scope.choices, limit],
  );
}

/** The full record without the CV file, or undefined. */
export async function findApplication(sql, id, scope) {
  const [row] = await sql(
    `SELECT id, term, email, fields, verified, spam FROM niw_private.applications WHERE ${IN_SCOPE} AND id=$3`,
    [scope.all, scope.choices, id],
  );
  return row;
}

/** Only the id and the two choices, or undefined. */
export async function findChoices(sql, id, scope) {
  const [row] = await sql(
    `SELECT id, fields->>'choice1' AS choice1, fields->>'choice2' AS choice2
       FROM niw_private.applications WHERE ${IN_SCOPE} AND id=$3`,
    [scope.all, scope.choices, id],
  );
  return row;
}

/**
 * Like findChoices, and locks the application until the transaction ends. Everyone who saves a decision
 * or claims a result email locks it first, so they act one after the other. Use it in a transaction.
 */
export async function lockChoices(sql, id, scope) {
  const [row] = await sql(
    `SELECT id, fields->>'choice1' AS choice1, fields->>'choice2' AS choice2
       FROM niw_private.applications WHERE ${IN_SCOPE} AND id=$3 FOR UPDATE`,
    [scope.all, scope.choices, id],
  );
  return row;
}

/** The bytes of the CV file, or undefined. */
export async function findCv(sql, id, scope) {
  const [row] = await sql(`SELECT cv FROM niw_private.applications WHERE ${IN_SCOPE} AND id=$3`, [
    scope.all,
    scope.choices,
    id,
  ]);
  return row && Buffer.from(row.cv);
}

/** Every application of one semester, oldest first, with what the result emails need. */
export function listForSemester(sql, semesterId) {
  return sql(
    `SELECT id, email, fields->>'fullName' AS "fullName", fields->>'choice1' AS choice1, fields->>'choice2' AS choice2
       FROM niw_private.applications WHERE term=$1 ORDER BY verified, id`,
    [semesterId],
  );
}

/** How many people applied on each day in Vietnam: [{ day, count }], without the days nobody applied. */
export function countPerDay(sql, semesterId) {
  return sql(
    `SELECT (verified AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text AS day, count(*)::int AS count
       FROM niw_private.applications WHERE term=$1 GROUP BY 1 ORDER BY 1`,
    [semesterId],
  );
}

/** Locks every application of one semester, always in the same order. Use it in a transaction. */
export function lockApplications(sql, semesterId) {
  return sql("SELECT id FROM niw_private.applications WHERE term=$1 ORDER BY id FOR UPDATE", [semesterId]);
}

/** Deletes these applications for good, and returns their ids. Their decisions, result emails and interview bookings go too (ON DELETE CASCADE). */
export function deleteApplications(sql, semesterId, ids) {
  return sql("DELETE FROM niw_private.applications WHERE term=$1 AND id = ANY($2::uuid[]) RETURNING id", [semesterId, ids]);
}

/** Deletes verification codes that were requested for these email addresses and never used. */
export function deleteCodes(sql, emails) {
  return sql("DELETE FROM niw_private.codes WHERE email = ANY($1::text[])", [emails]);
}
