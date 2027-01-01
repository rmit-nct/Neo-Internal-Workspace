// Rules for saving a decision, and for what each reviewer may see of the decisions.

import { reject } from "../../shared/http-error.mjs";
import { lockChoices } from "./applicants.repository.mjs";
import { listDecisions, upsertDecision } from "./decisions.repository.mjs";
import { decisionBody } from "./recruitment.dto.mjs";
import { ownsDepartment, visibleScope } from "./recruitment.policy.mjs";
import { listDeliveries } from "./results.repository.mjs";
import { chosenDepartments, standing, writableRound } from "./rounds.mjs";

/**
 * What one signed-in reviewer may see of the decisions on a set of applications.
 * `applications`: [{id, choice1, choice2}]. Returns a Map from id to the fields to add to the answer.
 * Notes are left out unless asked for, so a list never carries them.
 */
export async function reviewViews(sql, depts, staff, applications, { notes = false } = {}) {
  const views = new Map();
  if (!applications.length) return views;
  const decisions = await listDecisions(sql, applications.map((a) => a.id));
  for (const application of applications) {
    const all = decisions.filter((d) => d.id === application.id);
    const stand = standing(chosenDepartments(application, depts), all);
    views.set(application.id, {
      decisions: all
        .filter((d) => ownsDepartment(staff, d.department))
        .map(({ id, note, ...d }) => (notes ? { ...d, note } : d)),
      // The departments that interview this applicant. A manager learns only about their own.
      interviewDepartments: stand.interview.departments.filter((d) => ownsDepartment(staff, d)),
      // Only Admin sees the overall result.
      ...(staff.role === "admin" && {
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

/**
 * Save one department's status, note or both, and return the reviewer's new view of the application.
 * The checks and the save are one transaction that starts by locking the application. Without that, a
 * second reviewer or the result emails could act between the check and the save.
 */
export function saveDecision({ withTransaction, depts }, staff, target, body) {
  return withTransaction((sql) => checkAndSave(sql, depts, staff, target, body));
}

async function checkAndSave(sql, depts, staff, { id, round, department }, body) {
  // Out of scope looks exactly like "does not exist".
  const application = await lockChoices(sql, id, visibleScope(staff, depts));
  if (!application) reject("Unknown application.", 404);
  if (!ownsDepartment(staff, department)) reject("You can only decide for your own department.", 403);
  // Checked here and not in the routes file, so someone without access gets the 404 or 403 first.
  const { status, note } = decisionBody(body);

  const decisions = await listDecisions(sql, [id]);
  if (!writableRound(standing(chosenDepartments(application, depts), decisions), round, department))
    reject(
      round === "cv"
        ? "This applicant did not choose that department."
        : "That department does not interview this applicant (yet).",
      409,
    );
  if ((await listDeliveries(sql, [id])).some((d) => d.round === round))
    reject("The result of this round was already sent. It can no longer change.", 409);
  if (round === "cv" && decisions.some((d) => d.round === "interview" && d.status))
    reject("The interview already has decisions, so the CV round is closed.", 409);

  await upsertDecision(sql, { applicationId: id, round, department, status, note, staff });
  return (await reviewViews(sql, depts, staff, [application], { notes: true })).get(id);
}
