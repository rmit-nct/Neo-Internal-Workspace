// Recruitment review routes for staff (FR-28, FR-29, BR-17). Kept in its own file so the
// registration code in server.mjs stays untouched; server.mjs mounts it after staff sign-in.

/** Most rows one list response carries. The page shows a note when `total` is larger. */
export const LIST_LIMIT = 200;

/**
 * Which applications a signed-in staff account may open: Admin all, a manager only those whose
 * first or second choice is a position of their department. One definition, used by the list,
 * the single record and the CV routes, so they cannot drift apart.
 */
export function visibleScope(staff, depts) {
  return {
    all: staff.role === "admin",
    choices: Object.keys(depts).filter((position) => depts[position] === staff.dept),
  };
}

export function recruitmentRoutes(api, { sql, reject, depts }) {
  // The table's columns only. Phone, date of birth, answers and the CV itself come from the
  // single-record routes, so a list response never carries them.
  api.get("/staff/applications", async (req, res) => {
    if (!["admin", "manager"].includes(req.staff.role))
      reject("Reviewer access required.", 403);
    const { all, choices } = visibleScope(req.staff, depts);
    const rows = await sql(
      `SELECT id, email, verified,
              fields->>'fullName' AS "fullName", fields->>'school' AS school,
              fields->>'major' AS major, fields->>'semester' AS semester,
              fields->>'choice1' AS choice1, fields->>'choice2' AS choice2,
              fields->>'cvName' AS "cvName", octet_length(cv)::int AS "cvBytes",
              (count(*) OVER ())::int AS total
         FROM niw_private.applications
        WHERE ($1 OR fields->>'choice1'=ANY($2::text[]) OR fields->>'choice2'=ANY($2::text[]))
        ORDER BY verified DESC, id
        LIMIT $3`,
      [all, choices, LIST_LIMIT],
    );
    res.json({
      total: rows[0]?.total ?? 0,
      items: rows.map(({ total, verified, ...row }) => ({
        ...row,
        submittedAt: verified,
        status: "Pending review", // decisions are stored in the next task
      })),
    });
  });
}
