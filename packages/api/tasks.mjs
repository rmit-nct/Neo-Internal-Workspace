import { createHash, timingSafeEqual } from "node:crypto";
import path from "node:path";
import multer from "multer";
import { projectAccess } from "./projects.mjs";
import { send as sendMail } from "./mailer.mjs";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const KINDS = ["attachment", "evidence"];
const MAX_TASKS = 200;
const MAX_ITEMS = 10;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
// Documents and pictures. Files always download and never open inside the app, so none of them can run there.
const FILE_TYPES = [".pdf", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".docx", ".xlsx", ".pptx", ".txt", ".md", ".csv", ".zip"];
const MAX_FAILURES_IN_A_ROW = 3;

// Each step: who takes it and between which columns. Nothing else moves a task.
const STEPS = {
  start: { who: "assignee", from: "todo", to: "in_progress" },
  putBack: { who: "assignee", from: "in_progress", to: "todo" },
  submit: { who: "assignee", from: "in_progress", to: "waiting" },
  withdraw: { who: "assignee", from: "waiting", to: "in_progress" },
  approve: { who: "lead", from: "waiting", to: "done", decision: "approved" },
  return: { who: "lead", from: "waiting", to: "in_progress", decision: "returned" },
};

const deadline = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh", weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
export function reminderEmail({ title, project, due_at, status }) {
  return {
    subject: `Due soon: ${title}`,
    text: [
      "Hello,",
      `Your task is due within 24 hours: ${title}`,
      `Project: ${project}\nDeadline: ${deadline.format(new Date(due_at))} (Vietnam time, UTC+7)`,
      status === "todo"
        ? "You have not started it yet. Open the project in the Internal Workspace to start."
        : "When it is ready, add your evidence on the project's task board and submit it for review.",
      "NEO Culture Tech",
    ].join("\n\n"),
  };
}

export function taskRoutes(api, { sql, reject, limiter, send = sendMail }) {
  const { findProject, currentSemester } = projectAccess({ sql, reject });

  function text(value, field, max, required = false) {
    if (typeof value !== "string") reject("Check " + field + ".");
    const clean = value.trim().normalize("NFC");
    if (clean.length > max || (required && !clean)) reject("Check " + field + ".");
    return clean;
  }
  // Titles and names go into one line, also in an email's subject.
  const line = (value, field, max) => text(typeof value === "string" ? value.replace(/\s+/g, " ") : value, field, max, true);
  function readDue(value) {
    if (value instanceof Date) return value;
    // "2027-01-05T20:00:00+07:00": always Vietnam time, so nobody's computer decides the hour.
    const time = new Date(typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\+07:00$/.test(value) ? value : NaN);
    if (Number.isNaN(+time) || new Date(+time + 7 * 60 * 60 * 1000).toISOString().slice(0, 16) !== value.slice(0, 16)) reject("Check dueAt.");
    return time;
  }
  function readTask(body) {
    const assigneeId = body.assigneeId ?? null;
    if (typeof assigneeId !== "string" || !UUID.test(assigneeId)) reject("Choose who does this task.");
    return {
      title: line(body.title, "title", 120),
      description: text(body.description ?? "", "description", 2000),
      dueAt: readDue(body.dueAt),
      assigneeId: assigneeId.toLowerCase(),
    };
  }

  // Everyone who can read the project reads its board. Only its one lead manages it, not even a Tech Manager.
  async function findBoard(req) {
    const project = await findProject(req);
    return { project, isLead: project.leadId === req.staff.id };
  }
  const mustLead = (isLead) => {
    if (!isLead) reject("Only the Project Lead can do this.", 403);
  };
  async function findTask(req) {
    const board = await findBoard(req);
    const [task] = UUID.test(req.params.taskId)
      ? await sql(
          `SELECT id, title, description, due_at AS "dueAt", status, assignee_id AS "assigneeId"
             FROM niw_private.project_task WHERE id = $1 AND project_id = $2`, [req.params.taskId, board.project.id])
      : [];
    if (!task) reject("Unknown task.", 404);
    return { ...board, task, isAssignee: task.assigneeId === req.staff.id };
  }
  const checkAssignee = (project, id) => {
    if (!project.members.some((member) => member.id === id)) reject("Choose someone in this project's team.", 409);
  };
  // Someone can leave the team between the check and the save. The database then refuses the save.
  const save = async (query, params) => {
    try {
      return await sql(query, params);
    } catch (error) {
      if (error.code === "23503") reject("The team or the task changed. Try again.", 409);
      throw error;
    }
  };

  const board = "/staff/projects/:id/tasks";
  const one = board + "/:taskId";

  api.get(board, async (req, res) => {
    const { project, isLead } = await findBoard(req);
    const items = await sql(
      `SELECT t.id, t.title, t.description, t.due_at AS "dueAt", t.status, t.assignee_id AS "assigneeId",
         COALESCE(t.assignee_id = $2, false) AS mine,
         COALESCE((SELECT json_agg(json_build_object('id', i.id, 'kind', i.kind, 'name', i.name, 'url', i.url, 'size', octet_length(i.content))
                                   ORDER BY i.added_at, i.id)
            FROM niw_private.project_task_item i WHERE i.task_id = t.id), '[]') AS items,
         COALESCE((SELECT json_agg(json_build_object('id', v.id, 'decision', v.decision, 'comment', v.comment, 'at', v.created_at,
                                                     'reviewer', r.full_name) ORDER BY v.created_at DESC)
            FROM niw_private.project_task_review v
            LEFT JOIN niw_private.roster_member r ON r.user_id = v.reviewer_id AND r.semester_id = $3
           WHERE v.task_id = t.id), '[]') AS reviews
         FROM niw_private.project_task t WHERE t.project_id = $1 ORDER BY t.due_at, t.title, t.id`,
      [project.id, req.staff.id, await currentSemester()]);
    res.json({ isLead, items });
  });

  api.post(board, async (req, res) => {
    const { project, isLead } = await findBoard(req);
    mustLead(isLead);
    const t = readTask(req.body ?? {});
    checkAssignee(project, t.assigneeId);
    if (t.dueAt <= new Date()) reject("The deadline is in the past.", 409);
    const [row] = await save(
      `INSERT INTO niw_private.project_task(project_id, title, description, due_at, assignee_id)
       SELECT $1, $2, $3, $4, $5 WHERE (SELECT count(*) FROM niw_private.project_task WHERE project_id = $1) < ${MAX_TASKS} RETURNING id`,
      [project.id, t.title, t.description, t.dueAt, t.assigneeId]);
    if (!row) reject("This project has too many tasks.", 409);
    res.status(201).json({ id: row.id });
  });

  // Fields that are left out keep their value. A finished task stays as it was approved.
  api.patch(one, async (req, res) => {
    const { project, isLead, task } = await findTask(req);
    mustLead(isLead);
    const t = readTask({ ...task, ...req.body });
    checkAssignee(project, t.assigneeId);
    if (+t.dueAt !== +task.dueAt && t.dueAt <= new Date()) reject("The deadline is in the past.", 409);
    const [row] = await save(
      `UPDATE niw_private.project_task SET title = $2, description = $3, due_at = $4, assignee_id = $5, updated_at = now()
        WHERE id = $1 AND status <> 'done' RETURNING id`, [task.id, t.title, t.description, t.dueAt, t.assigneeId]);
    if (!row) reject("A finished task cannot be changed.", 409);
    res.json({ id: row.id });
  });

  api.delete(one, async (req, res) => {
    const { isLead, task } = await findTask(req);
    mustLead(isLead);
    await sql("DELETE FROM niw_private.project_task WHERE id = $1", [task.id]);
    res.sendStatus(204);
  });

  // {"step": "submit"}. The status is checked again while saving, so two people at once cannot both move a task.
  api.post(one + "/steps", async (req, res) => {
    const { isLead, isAssignee, task } = await findTask(req);
    const name = req.body?.step;
    if (typeof name !== "string" || !Object.hasOwn(STEPS, name)) reject("Check step.");
    const step = STEPS[name];
    if (step.who === "lead") mustLead(isLead);
    else if (!isAssignee) reject("Only the person who does this task can move it.", 403);
    const comment = step.decision ? text(req.body.comment ?? "", "comment", 1000, name === "return") : "";
    const [moved] = await save(
      `WITH moved AS (
         UPDATE niw_private.project_task t SET status = $3, updated_at = now()
          WHERE id = $1 AND status = $2 AND ($6::uuid IS NULL OR assignee_id = $6)
            AND ($3 <> 'waiting' OR EXISTS (SELECT 1 FROM niw_private.project_task_item i WHERE i.task_id = t.id AND i.kind = 'evidence'))
         RETURNING id
       ), reviewed AS (
         INSERT INTO niw_private.project_task_review(task_id, reviewer_id, decision, comment)
         SELECT id, $7, $4, $5 FROM moved WHERE $4::text IS NOT NULL
       )
       SELECT id FROM moved`,
      [task.id, step.from, step.to, step.decision ?? null, comment, step.who === "assignee" ? req.staff.id : null, req.staff.id]);
    if (!moved) reject(name === "submit" && task.status === step.from ? "Add evidence before you submit." : "This task has moved. Reload the board.", 409);
    res.json({ id: task.id, status: step.to });
  });

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { files: 1, fields: 2, parts: 3, fileSize: MAX_FILE_BYTES, fieldSize: 1024 },
  }).single("file");

  // The lead attaches, the assignee hands in evidence while working on the task. What is under review stays as it is.
  function mayChangeItems(kind, { isLead, isAssignee, task }) {
    if (!KINDS.includes(kind)) reject("Check kind.");
    if (kind === "attachment") {
      mustLead(isLead);
      if (task.status === "done") reject("A finished task cannot be changed.", 409);
    } else {
      if (!isAssignee) reject("Only the person who does this task can add evidence.", 403);
      if (task.status !== "in_progress") reject("Evidence can only change while the task is in progress.", 409);
    }
  }
  // Checked before the file is read, so nobody else can make the server take in 10 MB.
  async function openItems(req, res, next) {
    req.found = await findTask(req);
    if (!req.found.isLead && !req.found.isAssignee) reject("You cannot add files to this task.", 403);
    next();
  }
  api.post(one + "/items", limiter(120), openItems, upload, async (req, res) => {
    const body = req.body ?? {};
    mayChangeItems(body.kind, req.found);
    let name, url = null, content = null;
    if (req.file) {
      // Browsers send file names as UTF-8, which multer reads as latin1.
      const original = path.basename(Buffer.from(req.file.originalname, "latin1").toString("utf8").replaceAll("\\", "/"));
      const extension = path.extname(original).toLowerCase();
      if (!FILE_TYPES.includes(extension) || !req.file.size) reject("This type of file is not accepted.");
      name = line(path.basename(original, path.extname(original)).slice(0, 150) + extension, "name", 160);
      content = req.file.buffer;
    } else {
      url = text(body.url, "url", 500, true);
      // http(s) only: a "javascript:" link would run in the reader's browser.
      if (!URL.canParse(url) || !["http:", "https:"].includes(new URL(url).protocol)) reject("Check url.");
      name = body.name ? line(body.name, "name", 160) : url.replace(/^https?:\/\/(www\.)?/i, "").slice(0, 160);
    }
    const [row] = await save(
      `INSERT INTO niw_private.project_task_item(task_id, kind, name, url, content)
       SELECT $1, $2, $3, $4, $5 WHERE (SELECT count(*) FROM niw_private.project_task_item WHERE task_id = $1 AND kind = $2) < ${MAX_ITEMS}
       RETURNING id`, [req.found.task.id, body.kind, name, url, content]);
    if (!row) reject("This task has too many files and links.", 409);
    res.status(201).json({ id: row.id });
  });

  async function findItem(req, taskId, columns) {
    const [item] = UUID.test(req.params.itemId)
      ? await sql(`SELECT ${columns} FROM niw_private.project_task_item WHERE id = $1 AND task_id = $2`, [req.params.itemId, taskId])
      : [];
    if (!item) reject("Unknown file.", 404);
    return item;
  }

  api.get(one + "/items/:itemId/file", async (req, res) => {
    const { task } = await findTask(req);
    const { name, content } = await findItem(req, task.id, "name, content");
    if (!content) reject("Unknown file.", 404);
    res
      .attachment(name)
      .set({ "Content-Type": "application/octet-stream", "X-Content-Type-Options": "nosniff" })
      .send(Buffer.from(content));
  });

  api.delete(one + "/items/:itemId", async (req, res) => {
    const found = await findTask(req);
    const { kind } = await findItem(req, found.task.id, "kind");
    mayChangeItems(kind, found);
    await sql("DELETE FROM niw_private.project_task_item WHERE id = $1", [req.params.itemId]);
    res.sendStatus(204);
  });

  // The external scheduler calls this every hour with CRON_SECRET in the x-cron-secret header, as on integration/midpoint
  // (src/middleware/require-cron-secret.mjs): use that middleware instead once the branches are merged.
  const digest = (value) => createHash("sha256").update(String(value)).digest();
  api.post("/jobs/task-reminders", limiter(60), async (req, res) => {
    const secret = process.env.CRON_SECRET;
    if (!secret || secret.length < 32) reject("Scheduled jobs are not configured.", 503);
    if (!timingSafeEqual(digest(req.get("x-cron-secret") ?? ""), digest(secret))) reject("Unauthorised.", 401);
    // Claimed before any email goes out, so two runs at once never write to the same person. A claim older than
    // 10 minutes belongs to a run that stopped. Work that waits for review needs no reminder.
    const due = await sql(
      `INSERT INTO niw_private.project_task_reminder AS m (task_id, user_id, due_at)
       SELECT t.id, u.id, t.due_at FROM niw_private.project_task t
         JOIN niw_private.project p ON p.id = t.project_id AND p.status IN ('planning', 'active')
         JOIN niw_private.semester s ON s.id = p.semester_id AND s.is_current
         JOIN niw_private.app_user u ON u.id = t.assignee_id AND (u.active OR u.auth_user_id IS NULL)
        WHERE t.status IN ('todo', 'in_progress') AND t.due_at > now() AND t.due_at <= now() + interval '24 hours'
       ON CONFLICT (task_id, user_id, due_at) DO UPDATE SET status = 'sending', changed_at = now()
        WHERE m.status = 'failed' OR (m.status = 'sending' AND m.changed_at < now() - interval '10 minutes')
       RETURNING task_id, user_id, due_at`);
    let sent = 0, failures = 0;
    for (const { task_id, user_id, due_at } of due) {
      let status = "failed";
      // Several refusals in a row mean that the mail service is down: the next run tries the rest again.
      if (failures < MAX_FAILURES_IN_A_ROW) {
        const [mail] = await sql(
          `SELECT t.title, t.due_at, t.status, p.name AS project, u.email FROM niw_private.project_task t
             JOIN niw_private.project p ON p.id = t.project_id JOIN niw_private.app_user u ON u.id = $2 WHERE t.id = $1`, [task_id, user_id]);
        if (!mail) continue; // deleted a moment ago, and its reminder with it
        try {
          await send({ to: mail.email, ...reminderEmail(mail), key: `task-${task_id}-${user_id}-${+new Date(due_at)}` });
          status = "sent";
          sent += 1;
          failures = 0;
        } catch {
          failures += 1;
        }
      }
      await sql(`UPDATE niw_private.project_task_reminder SET status = $4, changed_at = now()
        WHERE task_id = $1 AND user_id = $2 AND due_at = $3`, [task_id, user_id, due_at, status]);
    }
    res.json({ sent, failed: due.length - sent });
  });
}
