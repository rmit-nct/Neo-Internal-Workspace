// Try the app by hand without Supabase: node packages/api/test/dev-login.mjs
// Synthetic accounts, sign-in codes printed here, and a new empty database on every run. Never for staging.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

if (process.env.NODE_ENV === "production" || process.env.DATABASE_URL || process.env.RESEND_API_KEY)
  throw Error("dev-login only runs on a throwaway local database.");

const dir = await mkdtemp(path.join(tmpdir(), "niw-dev-login-"));
process.env.NIW_LOCAL_DIR = dir;
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, async () => {
    await rm(dir, { recursive: true, force: true });
    process.exit(0);
  });

const { migrate } = await import("../migrate.mjs");
const { seedDevelopment } = await import("../seed-dev.mjs");
await migrate();
await seedDevelopment();
const { prepareAuthFixture } = await import("./auth-fixture.mjs");
const { users, codes } = await prepareAuthFixture();

// A small Tech roster, one project with tasks, and two workshops, so /projects and /workshops are not empty.
const { connect } = await import("../database.mjs");
const { sql, close } = await connect();
await sql("INSERT INTO niw_private.app_user(email, role, department_id, active) VALUES ('s0000102@rmit.edu.vn', 'member', 'tech', false)");
// A second Tech member who can sign in: the lead gives out tasks, this one does them.
await sql("UPDATE niw_private.app_user SET department_id = 'tech' WHERE email = $1", [users["marcom-member"].email]);
for (const [email, name] of [[users["tech-member"].email, "Lê Dũng"], [users["marcom-member"].email, "Nguyễn Minh An"], ["s0000102@rmit.edu.vn", "Trần Khang"]])
  await sql(`INSERT INTO niw_private.roster_member(user_id, semester_id, department_id, full_name)
    SELECT u.id, s.id, 'tech', $2 FROM niw_private.app_user u, niw_private.semester s WHERE u.email = $1 AND s.is_current`, [email, name]);
await sql(`WITH lead AS (
    SELECT user_id, semester_id FROM niw_private.roster_member WHERE full_name = 'Lê Dũng'
  ), created AS (
    INSERT INTO niw_private.project(semester_id, name, description, status, github_repo, links, lead_id)
    SELECT semester_id, 'NCT Internal Workspace', 'Sample project', 'active', 'rmit-nct/Neo-Internal-Workspace',
      '[{"kind":"meeting","label":"Weekly meeting","url":"https://meet.google.com/"},{"kind":"resource","label":"Figma Phase 1","url":"https://www.figma.com/"}]',
      user_id FROM lead RETURNING id, semester_id
  )
  INSERT INTO niw_private.project_member(project_id, semester_id, user_id)
  SELECT c.id, c.semester_id, r.user_id FROM created c JOIN niw_private.roster_member r USING (semester_id)
  WHERE r.full_name <> 'Trần Khang'`);
await sql(`WITH created AS (
    INSERT INTO niw_private.project_task(project_id, title, description, due_at, assignee_id, status)
    SELECT p.id, t.title, t.description, date_trunc('hour', now()) + t.due, r.user_id, t.status
      FROM niw_private.project p JOIN niw_private.roster_member r ON r.semester_id = p.semester_id AND r.full_name = 'Nguyễn Minh An',
      (VALUES ('Thiết kế trang đăng ký', 'Theo đúng Figma.', interval '20 hours', 'todo'),
              ('Viết test cho API', '', interval '3 days', 'in_progress'),
              ('Cập nhật README', 'Thêm cách chạy thử.', interval '5 days', 'waiting')) AS t(title, description, due, status)
    RETURNING id, status)
  INSERT INTO niw_private.project_task_item(task_id, kind, name, url)
  SELECT id, 'evidence', 'github.com/rmit-nct', 'https://github.com/rmit-nct' FROM created WHERE status = 'waiting'`);
await sql(`INSERT INTO niw_private.workshop(semester_id, title, starts_at, ends_at, room, description, form_url, status)
  SELECT s.id, w.title, date_trunc('day', now()) + w.start, date_trunc('day', now()) + w.start + interval '2 hours', '2.4.21', w.description, 'https://forms.office.com/r/sample', w.status
    FROM niw_private.semester s, (VALUES
      ('Git and GitHub for beginners', interval '7 days 11 hours', 'Bring a laptop.', 'published'),
      ('Build an API with Express', interval '14 days 11 hours', 'Sample draft: publish it to see the emails.', 'draft')
    ) AS w(title, start, description, status) WHERE s.is_current`);
await close();

// What the external scheduler sends every hour on staging.
process.env.CRON_SECRET ??= "local-only-secret-for-the-task-reminders";

// The fixture forgets an account once it signs out. Skip that here, so you can switch accounts and come back.
const fixtureFetch = globalThis.fetch;
globalThis.fetch = async (url, options) =>
  String(url).startsWith(process.env.SUPABASE_URL + "/auth/v1/logout")
    ? new Response(null, { status: 204 })
    : fixtureFetch(url, options);

// Where a real run sends an email, print the code.
const keep = codes.set.bind(codes);
codes.set = (email, code) => {
  console.log(`\nSign-in code for ${email}: ${code}\n`);
  return keep(email, code);
};

await import("../server.mjs");
console.log(`\nOpen http://localhost:${process.env.PORT || 3000}/projects and sign in with one of these:`);
for (const [name, label] of [["admin", "Admin"], ["tech-manager", "Tech Manager"], ["hr-manager", "HR Manager"],
  ["tech-member", "Project Lead (Lê Dũng)"], ["marcom-member", "Member (Nguyễn Minh An)"]])
  console.log(`  ${label.padEnd(24)} ${users[name].email}`);
console.log(`\nWorkshops: http://localhost:${process.env.PORT || 3000}/workshops`);
console.log(`Deadline reminders: curl -X POST -H "x-cron-secret: ${process.env.CRON_SECRET}" http://localhost:${process.env.PORT || 3000}/api/phase1/jobs/task-reminders`);
console.log(`Emails are not sent. Each one becomes a .mail file in ${dir}`);
console.log("Press Ctrl + C to stop. All data from this run is then deleted.\n");
