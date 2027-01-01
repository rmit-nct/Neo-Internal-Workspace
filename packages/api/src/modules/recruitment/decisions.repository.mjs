// SQL for the application_decision table: one row per application, round and department.

/** All decisions on these applications. */
export function listDecisions(sql, applicationIds) {
  return sql(
    `SELECT application_id AS id, round, department_id AS department, status, note,
            decided_by_role AS "decidedByRole", decided_at AS "decidedAt"
       FROM niw_private.application_decision WHERE application_id = ANY($1::uuid[])`,
    [applicationIds],
  );
}

/**
 * Create or change one decision. An undefined `status` or `note` stays as it is.
 * Who decided, and when, belongs to the status: editing only the note does not change it.
 */
export function upsertDecision(sql, { applicationId, round, department, status, note, staff }) {
  return sql(
    `INSERT INTO niw_private.application_decision(application_id, round, department_id, status, note, decided_by, decided_by_role)
     VALUES ($1, $2, $3, $4::niw_private.review_status, $5, $6, $7)
     ON CONFLICT (application_id, round, department_id) DO UPDATE SET
       status = CASE WHEN $8::boolean THEN excluded.status ELSE application_decision.status END,
       note = CASE WHEN $9::boolean THEN excluded.note ELSE application_decision.note END,
       decided_by = CASE WHEN $8::boolean THEN excluded.decided_by ELSE application_decision.decided_by END,
       decided_by_role = CASE WHEN $8::boolean THEN excluded.decided_by_role ELSE application_decision.decided_by_role END,
       decided_at = CASE WHEN $8::boolean THEN now() ELSE application_decision.decided_at END`,
    [applicationId, round, department, status ?? null, note ?? null, staff.id, staff.role, status !== undefined, note !== undefined],
  );
}
