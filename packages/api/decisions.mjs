// CV and interview decisions: saving them and showing them to the right person.
//
// Roles (the team's contract, plus the user's decision of 17/12/2026):
//  - A manager decides only for their own department, and only for applicants who chose it.
//  - Admin may decide for any department that is part of the round; the row records the Admin role,
//    so the override is visible.
//  - A manager sees only their own department's decisions and notes. Admin sees every department.
//  - A list never carries notes.

import { ROUNDS, chosenDepartments, standing, writableRound } from "./rounds.mjs";
import { visibleScope } from "./recruitment.mjs";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const DEPARTMENTS = ["tech", "hr", "marcom"];
const STATUSES = ["approved", "rejected"];
const NOTE_LIMIT = 4000;

const mayReview = (staff) => ["admin", "manager"].includes(staff.role);

/**
 * What one signed-in reviewer may see of the decisions on a set of applications.
 * `applications`: [{id, choice1, choice2}]. Returns a Map id to the fields to merge into the response.
 */
export async function reviewViews(sql, depts, staff, applications, { notes = false } = {}) {
  const views = new Map();
  if (!applications.length) return views;
  const rows = await sql(
    `SELECT application_id AS id, round, department_id AS department, status, note,
            decided_by_role AS "decidedByRole", decided_at AS "decidedAt"
       FROM niw_private.application_decision WHERE application_id = ANY($1::uuid[])`,
    [applications.map((a) => a.id)],
  );
  const byApplication = Map.groupBy(rows, (r) => r.id);
  const admin = staff.role === "admin";
  for (const application of applications) {
    const all = byApplication.get(application.id) ?? [];
    const stand = standing(chosenDepartments(application, depts), all);
    const visible = all.filter((d) => admin || d.department === staff.dept);
    views.set(application.id, {
      decisions: visible.map(({ id, note, ...d }) => (notes ? { ...d, note } : d)),
      // The departments that interview this applicant; a manager learns only about their own.
      interviewDepartments: stand.interview.departments.filter((d) => admin || d === staff.dept),
      ...(admin && {
        result: {
          cv: stand.cv.state,
          interview: stand.interview.state,
          outcome: stand.result,
          acceptedDepartment: stand.acceptedDepartment,
        },
      }),
    });
  }
  return views;
}

export function decisionRoutes(api, { sql, reject, depts }) {
  api.put("/staff/applications/:id/decisions/:round/:department", async (req, res) => {
    const { staff } = req;
    if (!mayReview(staff)) reject("Reviewer access required.", 403);
    const { id, round, department } = req.params;
    if (!UUID.test(id)) reject("Unknown application.", 404);
    if (!ROUNDS.includes(round) || !DEPARTMENTS.includes(department)) reject("Unknown round or department.", 404);

    // Same visibility rule as the record itself: out of scope looks like "does not exist".
    const { all, choices } = visibleScope(staff, depts);
    const [application] = await sql(
      `SELECT id, fields->>'choice1' AS choice1, fields->>'choice2' AS choice2
         FROM niw_private.applications
        WHERE id=$1 AND ($2 OR fields->>'choice1'=ANY($3::text[]) OR fields->>'choice2'=ANY($3::text[]))`,
      [id, all, choices],
    );
    if (!application) reject("Unknown application.", 404);
    if (staff.role === "manager" && department !== staff.dept)
      reject("You can only decide for your own department.", 403);

    const body = req.body ?? {};
    const hasStatus = "status" in body;
    const hasNote = "note" in body;
    if (!hasStatus && !hasNote) reject("Send a status, a note, or both.");
    if (hasStatus && body.status !== null && !STATUSES.includes(body.status))
      reject("Status must be approved, rejected or null.");
    if (hasNote && body.note !== null && (typeof body.note !== "string" || body.note.length > NOTE_LIMIT))
      reject("The note must be text of at most " + NOTE_LIMIT + " characters.");
    const note = hasNote ? (body.note?.trim() || null) : null;

    const existing = await sql(
      `SELECT round, department_id AS department, status FROM niw_private.application_decision WHERE application_id=$1`,
      [id],
    );
    const stand = standing(chosenDepartments(application, depts), existing.map((d) => ({ ...d })));
    if (!writableRound(stand, round, department))
      reject(
        round === "cv"
          ? "This applicant did not choose that department."
          : "That department does not interview this applicant (yet).",
        409,
      );
    if ((await sql("SELECT 1 FROM niw_private.result_delivery WHERE application_id=$1 AND round=$2", [id, round])).length)
      reject("The result of this round was already sent. It can no longer change.", 409);
    if (round === "cv" && existing.some((d) => d.round === "interview" && d.status))
      reject("The interview already has decisions, so the CV round is closed.", 409);

    await sql(
      `INSERT INTO niw_private.application_decision(application_id, round, department_id, status, note, decided_by, decided_by_role)
       VALUES ($1, $2, $3, $4::niw_private.review_status, $5, $6, $7)
       ON CONFLICT (application_id, round, department_id) DO UPDATE SET
         status = CASE WHEN $8::boolean THEN excluded.status ELSE application_decision.status END,
         note = CASE WHEN $9::boolean THEN excluded.note ELSE application_decision.note END,
         -- Who decided, and when, belongs to the status: editing only the note must not change it.
         decided_by = CASE WHEN $8::boolean THEN excluded.decided_by ELSE application_decision.decided_by END,
         decided_by_role = CASE WHEN $8::boolean THEN excluded.decided_by_role ELSE application_decision.decided_by_role END,
         decided_at = CASE WHEN $8::boolean THEN now() ELSE application_decision.decided_at END`,
      [id, round, department, hasStatus ? body.status : null, note, staff.id, staff.role, hasStatus, hasNote],
    );
    const view = (await reviewViews(sql, depts, staff, [application], { notes: true })).get(id);
    res.json(view);
  });
}
