// Recruitment review routes for staff (FR-28, FR-29, BR-17). Kept in its own file so the
// registration code in server.mjs stays untouched; server.mjs mounts it after staff sign-in.

import { timingSafeEqual } from "node:crypto";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const DISPOSITIONS = ["inline", "attachment"];
// A CV link lives 60 seconds by default. The variable exists so a test can issue an already-expired link.
const linkLifetimeMs = () => Number(process.env.NIW_CV_LINK_SECONDS ?? 60) * 1000;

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

export function recruitmentRoutes(api, { sql, reject, depts, sign, limiter }) {
  api.put("/staff/applications/:id/spam", async (req, res) => {
    if (!["admin", "manager"].includes(req.staff.role)) reject("Reviewer access required.", 403);
    if (!UUID.test(req.params.id)) reject("Unknown application.", 404);
    const { all, choices } = visibleScope(req.staff, depts);
    const [row] = await sql(`UPDATE niw_private.applications SET spam=true
      WHERE id=$1 AND ($2 OR fields->>'choice1'=ANY($3::text[]) OR fields->>'choice2'=ANY($3::text[]))
      RETURNING spam`, [req.params.id, all, choices]);
    if (!row) reject("Unknown application.", 404);
    res.json(row);
  });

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

  // Short-lived CV links (tracker task 1, step 4). Issuing needs the staff sign-in and the same role rule as the
  // record; the same-origin PDF viewer presents the signed-in reviewer cookie when it follows the link.
  api.post("/staff/applications/:id/cv-link", async (req, res) => {
    if (!["admin", "manager"].includes(req.staff.role)) reject("Reviewer access required.", 403);
    if (!UUID.test(req.params.id)) reject("Unknown application.", 404);
    const disposition = req.body?.disposition ?? "inline";
    if (!DISPOSITIONS.includes(disposition)) reject("Check disposition.");
    const { all, choices } = visibleScope(req.staff, depts);
    const [row] = await sql(
      `SELECT id FROM niw_private.applications
        WHERE id=$1 AND ($2 OR fields->>'choice1'=ANY($3::text[]) OR fields->>'choice2'=ANY($3::text[]))`,
      [req.params.id, all, choices],
    );
    if (!row) reject("Unknown application.", 404);
    const exp = Date.now() + linkLifetimeMs();
    const sig = sign("cv-link", `${row.id}|${exp}|${disposition}`);
    res.json({
      url: `/api/phase1/cv/${row.id}?exp=${exp}&d=${disposition}&sig=${sig}`,
      expiresAt: new Date(exp).toISOString(),
    });
  });

  api.get("/cv/:id", limiter(300), async (req, res) => {
    const { exp, d, sig } = req.query;
    const expected = sign("cv-link", `${req.params.id}|${exp}|${d}`);
    const genuine =
      typeof sig === "string" &&
      sig.length === expected.length &&
      timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
    if (!genuine || !DISPOSITIONS.includes(d) || !UUID.test(req.params.id)) reject("Invalid link.", 403);
    if (!(Number(exp) > Date.now())) reject("This link has expired.", 410);
    if (!["admin", "manager"].includes(req.staff.role)) reject("Reviewer access required.", 403);
    const { all, choices } = visibleScope(req.staff, depts);
    const [row] = await sql(`SELECT cv FROM niw_private.applications WHERE id=$1 AND
      ($2 OR fields->>'choice1'=ANY($3::text[]) OR fields->>'choice2'=ANY($3::text[]))`,
      [req.params.id, all, choices]);
    if (!row) reject("Unknown application.", 404);
    res
      .set({
        "Content-Type": "application/pdf",
        "Content-Disposition": `${d}; filename="cv.pdf"`,
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      })
      .send(Buffer.from(row.cv));
  });
}
