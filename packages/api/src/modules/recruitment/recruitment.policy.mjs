// Who may see or change which record, decided by department. The role check itself (is this person
// a manager or Admin at all) is the requireRole middleware.
//
//  - Admin sees every application and may decide for any department.
//  - A manager sees the applications whose first or second choice is a position of their department,
//    decides only for that department, and sees only that department's decisions and notes.

/**
 * Which applications a signed-in staff account may open. One definition, used by the list, the single
 * record, the CV and the decisions, so they cannot drift apart. `depts` maps a position to its department.
 */
export function visibleScope(staff, depts) {
  return {
    all: staff.role === "admin",
    choices: Object.keys(depts).filter((position) => depts[position] === staff.dept),
  };
}

/** May this person see (or decide) what belongs to this department? */
export function ownsDepartment(staff, department) {
  return staff.role === "admin" || department === staff.dept;
}
