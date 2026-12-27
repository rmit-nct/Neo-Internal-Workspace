// The rules of the two review rounds, as pure functions (no database, no clock), so they can be
// tested alone. Decisions: tracker task "Finish CV decisions" and "Complete interview decisions".
//
//  CV round     every department the applicant chose decides on its own. It is resolved when all of
//               them have decided. Any approval passes the applicant; no approval ends the application.
//  Interview    held by the departments that approved the CV. Resolved when all of them have decided.
//               One approval accepts into that department; two approvals accept into the 1st choice.

export const ROUNDS = ["cv", "interview"];

/** The departments an application chose, first choice first, each once ("two Marcom positions" is one). */
export function chosenDepartments(fields, depts) {
  const out = [];
  for (const key of [fields?.choice1, fields?.choice2]) {
    const department = depts[key];
    if (department && !out.includes(department)) out.push(department);
  }
  return out;
}

function settle(departments, statusOf) {
  const approved = departments.filter((d) => statusOf(d) === "approved");
  const pending = departments.filter((d) => !statusOf(d));
  const state = pending.length ? "pending" : approved.length ? "passed" : "rejected";
  return { departments, approved, pending, state };
}

/**
 * Where an application stands. `decisions` is a list of {round, department, status}.
 * Returns the CV round, the interview round and the overall result.
 */
export function standing(chosen, decisions) {
  const statusOf = (round) => (department) =>
    decisions.find((d) => d.round === round && d.department === department)?.status ?? null;

  const cv = settle(chosen, statusOf("cv"));
  const interview =
    cv.state === "passed"
      ? settle(cv.approved, statusOf("interview"))
      : { departments: [], approved: [], pending: [], state: "notStarted" };

  // Two approvals go to the 1st choice: `chosen` is in choice order and `approved` keeps that order.
  const acceptedDepartment = interview.state === "passed" ? interview.approved[0] : null;
  const result =
    cv.state === "rejected" || interview.state === "rejected"
      ? "rejected"
      : interview.state === "passed"
        ? "accepted"
        : "inProgress";

  return { chosen, cv, interview, result, acceptedDepartment };
}

/** Which round a department may still write to for this application, or null. */
export function writableRound(stand, round, department) {
  if (round === "cv") return stand.chosen.includes(department);
  if (round === "interview") return stand.interview.departments.includes(department);
  return false;
}
