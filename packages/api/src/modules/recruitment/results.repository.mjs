// SQL for the result emails: the table result_delivery, one row per application and round.

/** The deliveries of these applications, sent or only claimed. */
export function listDeliveries(sql, applicationIds) {
  return sql(
    `SELECT application_id AS id, round, outcome, sent_at AS "sentAt"
       FROM niw_private.result_delivery WHERE application_id = ANY($1::uuid[])`,
    [applicationIds],
  );
}

/** The rounds of a semester with at least one result email, sent or only claimed. */
export async function listStartedRounds(sql, semesterId) {
  const rows = await sql(
    `SELECT DISTINCT d.round FROM niw_private.result_delivery d
       JOIN niw_private.applications a ON a.id = d.application_id WHERE a.term=$1`,
    [semesterId],
  );
  return rows.map((row) => row.round);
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
