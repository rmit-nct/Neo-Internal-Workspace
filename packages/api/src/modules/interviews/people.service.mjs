// What the interview module needs to know about one applicant before a slot is given or changed.

import { listDecisions } from "../recruitment/decisions.repository.mjs";
import { listDeliveries } from "../recruitment/results.repository.mjs";
import { chosenDepartments, standing } from "../recruitment/rounds.mjs";
import { findPerson, lockPerson } from "./interviews.repository.mjs";

/**
 * One applicant of this semester, or undefined:
 *  - departments  those that approved the CV, so they hold the interview. Empty when the CV did not pass.
 *  - told         the email that says the CV passed is confirmed as sent. From then on the CV decisions,
 *                 and so the departments, can no longer change.
 *  - decided      a department has already decided about the interview
 * With `lock`, the application is locked until the transaction ends.
 */
export async function loadPerson(sql, depts, semesterId, applicationId, { lock = false } = {}) {
  const application = await (lock ? lockPerson : findPerson)(sql, semesterId, applicationId);
  if (!application) return undefined;
  const decisions = await listDecisions(sql, [applicationId]);
  const deliveries = await listDeliveries(sql, [applicationId]);
  return {
    id: application.id,
    name: application.fullName,
    departments: standing(chosenDepartments(application, depts), decisions).interview.departments,
    told: deliveries.some((d) => d.round === "cv" && d.outcome === "pass" && d.sentAt),
    decided: decisions.some((d) => d.round === "interview" && d.status),
  };
}
