import { githubActivity, repoName } from "./github-activity.mjs";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const STATUSES = ["planning", "active", "paused", "done"];
const MAX_MEMBERS = 50;
const MAX_LINKS = 12;

/** Who may read which project. The task board asks the same question, so both use this one answer. */
export function projectAccess({ sql, reject }) {
  const isTechManager = (staff) => staff.role === "manager" && staff.dept === "tech";
  const currentSemester = async () => {
    const [row] = await sql("SELECT id FROM niw_private.semester WHERE is_current");
    if (!row) reject("No current semester.", 409);
    return row.id;
  };
  // A Tech Manager reads every project, everyone else only the ones they are in. $1 semester, $2 manager, $3 account.
  const visible = `p.semester_id = $1 AND ($2 OR EXISTS (
    SELECT 1 FROM niw_private.project_member mine WHERE mine.project_id = p.id AND mine.user_id = $3))`;
  const viewer = async (req) => [await currentSemester(), isTechManager(req.staff), req.staff.id];

  async function findProject(req) {
    if (!UUID.test(req.params.id)) reject("Unknown project.", 404);
    const [row] = await sql(
      `SELECT p.id, p.name, p.description, p.status, p.github_repo AS repo, p.links, p.lead_id AS "leadId",
         (SELECT json_agg(json_build_object('id', r.user_id, 'fullName', r.full_name)
                          ORDER BY r.user_id <> p.lead_id, r.full_name)
            FROM niw_private.project_member m
            JOIN niw_private.roster_member r ON r.user_id = m.user_id AND r.semester_id = m.semester_id
           WHERE m.project_id = p.id) AS members
         FROM niw_private.project p WHERE ${visible} AND p.id = $4`,
      [...(await viewer(req)), req.params.id]);
    // The same answer for "does not exist" and "not yours", so nobody can probe for projects.
    if (!row) reject("Unknown project.", 404);
    return row;
  }
  return { isTechManager, currentSemester, visible, viewer, findProject };
}

export function projectRoutes(api, { sql, reject }) {
  const { isTechManager, currentSemester, visible, viewer, findProject } = projectAccess({ sql, reject });
  const mustManage = (req) => {
    if (!isTechManager(req.staff)) reject("Tech Manager access required.", 403);
  };

  function text(value, field, max, required = false) {
    if (typeof value !== "string") reject("Check " + field + ".");
    const clean = value.trim().normalize("NFC");
    if (clean.length > max || (required && !clean)) reject("Check " + field + ".");
    return clean;
  }
  function readLinks(value) {
    if (!Array.isArray(value) || value.length > MAX_LINKS) reject("Check links.");
    return value.map((link) => {
      if (!["meeting", "resource"].includes(link?.kind)) reject("Check links.");
      const url = text(link.url, "links", 500, true);
      // http(s) only: a "javascript:" link would run in the reader's browser.
      if (!URL.canParse(url) || !["http:", "https:"].includes(new URL(url).protocol)) reject("Check links.");
      return { kind: link.kind, label: text(link.label, "links", 80, true), url };
    });
  }
  function readProject(body) {
    const name = text(body.name, "name", 120, true);
    const description = text(body.description ?? "", "description", 1000);
    const status = body.status ?? "planning";
    if (!STATUSES.includes(status)) reject("Check status.");
    const repoText = text(body.repo ?? "", "repo", 200);
    const repo = repoText ? repoName(repoText) : null;
    if (repoText && !repo) reject("Check repo.");
    const { leadId, memberIds } = body;
    if (!UUID.test(leadId ?? "")) reject("Choose a Project Lead.");
    if (!Array.isArray(memberIds) || memberIds.length > MAX_MEMBERS || !memberIds.every((id) => typeof id === "string" && UUID.test(id)))
      reject("Check members.");
    // The lead is always part of the team.
    const team = [...new Set([leadId, ...memberIds].map((id) => id.toLowerCase()))];
    return { name, description, status, repo, links: readLinks(body.links ?? []), leadId: leadId.toLowerCase(), team };
  }
  async function checkTeam(team, semester) {
    const found = await sql(
      `SELECT user_id FROM niw_private.roster_member
        WHERE semester_id = $1 AND department_id = 'tech' AND user_id = ANY($2::uuid[])`, [semester, team]);
    if (found.length !== team.length) reject("Everyone in the team must be on this semester's Tech roster.", 409);
  }
  // Someone can leave the roster between the check and the save. The database then refuses the save.
  const save = async (query, params) => {
    try {
      return await sql(query, params);
    } catch (error) {
      if (error.code === "23503") reject("The Tech roster changed. Try again.", 409);
      throw error;
    }
  };

  api.get("/staff/projects", async (req, res) => {
    const items = await sql(
      `SELECT p.id, p.name, p.description, p.status, p.github_repo AS repo, l.full_name AS "leadName",
         (SELECT count(*)::int FROM niw_private.project_member m WHERE m.project_id = p.id) AS "memberCount"
         FROM niw_private.project p
         JOIN niw_private.roster_member l ON l.user_id = p.lead_id AND l.semester_id = p.semester_id
        WHERE ${visible} ORDER BY p.status = 'done', p.name, p.id`, await viewer(req));
    res.json({ items });
  });

  api.get("/staff/projects/:id", async (req, res) => res.json(await findProject(req)));

  api.get("/staff/projects/:id/github", async (req, res) => {
    const { repo } = await findProject(req);
    if (!repo) reject("This project has no repository.", 404);
    res.json(await githubActivity(repo));
  });

  // One SQL statement each, so the project and its team are saved together or not at all.
  api.post("/staff/projects", async (req, res) => {
    mustManage(req);
    const p = readProject(req.body ?? {});
    const semester = await currentSemester();
    await checkTeam(p.team, semester);
    const [row] = await save(
      `WITH created AS (
         INSERT INTO niw_private.project(semester_id, name, description, status, github_repo, links, lead_id)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7) RETURNING id
       ), team AS (
         INSERT INTO niw_private.project_member(project_id, semester_id, user_id)
         SELECT created.id, $1, t.user_id FROM created, unnest($8::uuid[]) AS t(user_id)
       )
       SELECT id FROM created`,
      [semester, p.name, p.description, p.status, p.repo, JSON.stringify(p.links), p.leadId, p.team]);
    res.status(201).json({ id: row.id });
  });

  // Fields that are left out keep their value.
  api.patch("/staff/projects/:id", async (req, res) => {
    mustManage(req);
    const current = await findProject(req);
    const p = readProject({ ...current, memberIds: current.members.map((m) => m.id), ...req.body });
    const semester = await currentSemester();
    await checkTeam(p.team, semester);
    const [row] = await save(
      `WITH updated AS (
         UPDATE niw_private.project SET name = $3, description = $4, status = $5, github_repo = $6,
           links = $7::jsonb, lead_id = $8, updated_at = now()
          WHERE id = $1 AND semester_id = $2 RETURNING id
       ), removed AS (
         DELETE FROM niw_private.project_member
          WHERE project_id = (SELECT id FROM updated) AND user_id <> ALL($9::uuid[])
       ), added AS (
         INSERT INTO niw_private.project_member(project_id, semester_id, user_id)
         SELECT updated.id, $2, t.user_id FROM updated, unnest($9::uuid[]) AS t(user_id)
         ON CONFLICT DO NOTHING
       )
       SELECT id FROM updated`,
      [current.id, semester, p.name, p.description, p.status, p.repo, JSON.stringify(p.links), p.leadId, p.team]);
    if (!row) reject("Unknown project.", 404);
    res.json({ id: row.id });
  });
}
