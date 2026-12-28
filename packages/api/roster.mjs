import express from "express";
import { readRosterCsv } from "./roster-csv.mjs";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function rosterRoutes(api, { sql, reject }) {
  const canManage = (req) => {
    if (!["admin", "manager"].includes(req.staff.role)) reject("Manager access required.", 403);
  };
  // null = every department (Admin). A manager always gets their own department.
  const scope = (staff) => (staff.role === "admin" ? null : staff.dept);
  const currentSemester = async () => {
    const [row] = await sql("SELECT id FROM niw_private.semester WHERE is_current");
    if (!row) reject("No current semester.", 409);
    return row.id;
  };
  const columns = `u.id, r.full_name AS "fullName", u.email, r.department_id AS dept, u.role,
    CASE WHEN u.active THEN 'active' WHEN u.auth_user_id IS NULL THEN 'pending' ELSE 'inactive' END AS status`;

  // Adds the import result to each row: new, existing or error. Used by preview and by save.
  async function review(rows, staff, semester) {
    const known = await sql(
      `SELECT u.email, u.department_id AS dept, r.user_id IS NOT NULL AS listed
         FROM niw_private.app_user u
         LEFT JOIN niw_private.roster_member r ON r.user_id = u.id AND r.semester_id = $2
        WHERE u.email = ANY($1::text[])`,
      [rows.map((r) => r.email), semester],
    );
    const byEmail = new Map(known.map((k) => [k.email, k]));
    const only = scope(staff);
    return rows.map((r) => {
      const user = byEmail.get(r.email);
      let error = r.error;
      if (!error && only && r.dept !== only) error = "scope";
      if (!error && user && user.dept !== r.dept) error = "otherDepartment";
      return { ...r, fullName: r.fullName.normalize("NFC"), error, status: error ? "error" : user?.listed ? "existing" : "new" };
    });
  }

  // One SQL statement, so either every row is saved or none is.
  const save = (rows, semester) => sql(
    `WITH input AS (
       SELECT * FROM unnest($1::text[], $2::text[], $3::text[]) AS t(email, full_name, dept)
     ), created AS (
       INSERT INTO niw_private.app_user(email, role, department_id, active)
       SELECT email, 'member', dept, false FROM input
       ON CONFLICT (email) DO NOTHING RETURNING id, email, department_id
     ), people AS (
       SELECT id, email, department_id FROM created
       UNION SELECT id, email, department_id FROM niw_private.app_user
     )
     INSERT INTO niw_private.roster_member(user_id, semester_id, department_id, full_name)
     SELECT p.id, $4, i.dept, i.full_name FROM input i
       JOIN people p ON p.email = i.email AND p.department_id = i.dept
     ON CONFLICT (user_id, semester_id) DO NOTHING RETURNING user_id`,
    [rows.map((r) => r.email), rows.map((r) => r.fullName), rows.map((r) => r.dept), semester],
  );

  api.get("/staff/members/me", async (req, res) => {
    const [me] = await sql(
      `SELECT ${columns} FROM niw_private.app_user u JOIN niw_private.roster_member r ON r.user_id = u.id
        WHERE u.id = $1 AND r.semester_id = $2`, [req.staff.id, await currentSemester()]);
    if (!me) reject("Not in this semester's roster.", 404);
    res.json(me);
  });

  api.get("/staff/members", async (req, res) => {
    canManage(req);
    const items = await sql(
      `SELECT ${columns} FROM niw_private.roster_member r JOIN niw_private.app_user u ON u.id = r.user_id
        WHERE r.semester_id = $1 AND ($2::text IS NULL OR r.department_id = $2)
        ORDER BY r.full_name, u.email`, [await currentSemester(), scope(req.staff)]);
    res.json({ items });
  });

  api.post("/staff/members", async (req, res) => {
    canManage(req);
    const { fullName, email, dept } = req.body ?? {};
    const quote = (v) => '"' + String(v ?? "").replaceAll('"', '""') + '"';
    const { rows, error } = readRosterCsv("full_name,email,department\n" + [fullName, email, dept].map(quote).join(","));
    if (error) reject(error);
    const semester = await currentSemester();
    const [row] = await review(rows, req.staff, semester);
    if (row.status === "error") reject("Check the member: " + row.error + ".", row.error === "scope" ? 403 : 400);
    if (!(await save([row], semester)).length) reject("Already in this semester's roster.", 409);
    res.status(201).json({ added: 1 });
  });

  const csvBody = express.text({ type: "text/csv", limit: "256kb" });
  async function reviewed(req) {
    canManage(req);
    const { rows, error } = readRosterCsv(req.body);
    if (error) reject(error);
    const semester = await currentSemester();
    return { semester, rows: await review(rows, req.staff, semester) };
  }
  api.post("/staff/members/import/preview", csvBody, async (req, res) => {
    res.json({ rows: (await reviewed(req)).rows });
  });
  // Checks the file again. Never trust a preview that the browser sends back.
  api.post("/staff/members/import", csvBody, async (req, res) => {
    const { rows, semester } = await reviewed(req);
    if (rows.some((r) => r.status === "error")) reject("Fix the rows with errors first.", 409);
    res.status(201).json({ added: (await save(rows, semester)).length });
  });

  // Managers may change members of their department. Admin may change anyone except themselves.
  const target = `u.id = $1 AND u.id <> $2 AND ($3::text IS NULL OR (u.department_id = $3 AND u.role = 'member'))`;
  const targetParams = (req) => {
    canManage(req);
    if (!UUID.test(req.params.id)) reject("Unknown member.", 404);
    return [req.params.id, req.staff.id, scope(req.staff)];
  };
  api.patch("/staff/members/:id", async (req, res) => {
    const params = targetParams(req);
    if (typeof req.body?.active !== "boolean") reject("Set active to true or false.");
    const [found] = await sql(
      `SELECT u.auth_user_id IS NOT NULL AS linked FROM niw_private.app_user u
         JOIN niw_private.roster_member r ON r.user_id = u.id AND r.semester_id = $4
        WHERE ${target}`, [...params, await currentSemester()]);
    if (!found) reject("Unknown member.", 404);
    if (req.body.active && !found.linked) reject("This account is not ready for sign-in yet.", 409);
    await sql("UPDATE niw_private.app_user SET active = $2 WHERE id = $1", [params[0], req.body.active]);
    res.json({ id: params[0], active: req.body.active });
  });
  // Removes the member from this semester only. The account stays.
  api.delete("/staff/members/:id", async (req, res) => {
    const removed = await sql(
      `DELETE FROM niw_private.roster_member r USING niw_private.app_user u
        WHERE r.user_id = u.id AND r.semester_id = $4 AND ${target} RETURNING r.user_id`,
      [...targetParams(req), await currentSemester()],
    ).catch((error) => {
      // Their project places go too, but a project cannot lose its lead (project_lead_is_member).
      if (error.code === "23503") reject("This person leads a project. Choose another lead first.", 409);
      throw error;
    });
    if (!removed.length) reject("Unknown member.", 404);
    res.sendStatus(204);
  });
}
