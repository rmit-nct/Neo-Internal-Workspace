import { after, before, it } from "node:test";
import assert from "node:assert/strict";
import { as, cleanup, fixture, request } from "./helpers.mjs";

const json = (who, method, path, body, headers = {}) =>
  request(method, path, body && JSON.stringify(body), { ...(who && as(who)), "content-type": "application/json", ...headers });
const ids = {};
let project, board;
// Lê Dũng leads, Minh An does the work, Trần Khang is on the roster but not in the team.
const lead = "tech-member", an = "marcom-member", outsider = "hr-member", manager = "tech-manager";
const inHours = (hours) => {
  const vietnam = new Date(Date.now() + (7 + hours) * 3600000).toISOString();
  return vietnam.slice(0, 16) + ":00+07:00";
};
const mails = [];
let refuse = false;

before(async () => {
  const { connect } = await import("../database.mjs");
  const { sql, close } = await connect();
  for (const name of [an, outsider]) await sql("UPDATE niw_private.app_user SET department_id = 'tech' WHERE email = $1", [fixture.users[name].email]);
  await close();
  for (const [fullName, who] of [["Lê Dũng", lead], ["Nguyễn Minh An", an], ["Trần Khang", outsider]])
    assert.equal((await json("admin", "POST", "/staff/members", { fullName, email: fixture.users[who].email, dept: "tech" })).statusCode, 201);
  for (const m of (await json("admin", "GET", "/staff/members")).json().items) ids[m.fullName.split(" ").at(-1)] = m.id;
  project = "/staff/projects/" + (await json(manager, "POST", "/staff/projects", { name: "Workspace", status: "active", leadId: ids.Dũng, memberIds: [ids.An] })).json().id;
  board = project + "/tasks";
  process.env.RESEND_API_KEY = "fixture-only";
  const real = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    if (String(url) !== "https://api.resend.com/emails") return real(url, options);
    if (refuse) return Response.json({}, { status: 500 });
    mails.push(JSON.parse(options.body));
    return Response.json({ id: "x" });
  };
});
after(async () => {
  delete process.env.RESEND_API_KEY;
  delete process.env.CRON_SECRET;
  await cleanup();
});

const draft = (extra) => ({ title: "Thiết kế trang đăng ký", dueAt: inHours(72), assigneeId: ids.An, ...extra });
const tasks = async (who) => (await json(who, "GET", board)).json();
const find = async (id) => (await tasks(lead)).items.find((t) => t.id === id);
const create = async (extra) => {
  const r = await json(lead, "POST", board, draft(extra));
  assert.equal(r.statusCode, 201, r.body);
  return r.json().id;
};
const step = async (who, id, name, comment) => (await json(who, "POST", `${board}/${id}/steps`, { step: name, comment })).statusCode;
const link = (who, id, kind, url = "https://www.figma.com/design/x") => json(who, "POST", `${board}/${id}/items`, { kind, url });
async function upload(who, id, kind, fileName, content = "hello") {
  const form = new FormData();
  form.set("kind", kind);
  form.set("file", new Blob([content]), fileName);
  const encoded = new Request("http://localhost/", { method: "POST", body: form });
  return request("POST", `${board}/${id}/items`, Buffer.from(await encoded.arrayBuffer()), { ...as(who), "content-type": encoded.headers.get("content-type") });
}

it("only the Project Lead creates, edits and deletes tasks", async () => {
  assert.equal((await json(null, "GET", board)).statusCode, 401);
  for (const who of [an, manager]) assert.equal((await json(who, "POST", board, draft())).statusCode, 403);
  for (const method of ["GET", "POST"]) assert.equal((await json(outsider, method, board, method === "POST" ? draft() : undefined)).statusCode, 404);
  const id = await create();
  for (const who of [an, manager]) {
    assert.equal((await json(who, "PATCH", `${board}/${id}`, { title: "x" })).statusCode, 403);
    assert.equal((await json(who, "DELETE", `${board}/${id}`)).statusCode, 403);
  }
  assert.equal((await json(lead, "PATCH", `${board}/${id}`, { title: "New  title" })).statusCode, 200);
  assert.deepEqual([(await find(id)).title, (await find(id)).assigneeId], ["New title", ids.An]);
  assert.deepEqual([(await tasks(lead)).isLead, (await tasks(an)).isLead, (await tasks(manager)).isLead], [true, false, false]);
  assert.deepEqual([(await tasks(lead)).items[0].mine, (await tasks(an)).items[0].mine], [false, true]);
  assert.equal((await json(lead, "DELETE", `${board}/${id}`)).statusCode, 204);
  assert.equal((await tasks(lead)).items.length, 0);
});

it("refuses bad fields, a past deadline and people outside the team", async () => {
  for (const bad of [{ title: " " }, { title: "x".repeat(121) }, { dueAt: null }, { dueAt: "2099-02-30T18:00:00+07:00" }, { dueAt: "2099-01-05T18:00" }, { assigneeId: null }, { assigneeId: "x" }, { description: 5 }])
    assert.equal((await json(lead, "POST", board, draft(bad))).statusCode, 400, JSON.stringify(bad));
  for (const bad of [{ dueAt: inHours(-1) }, { assigneeId: ids.Khang }])
    assert.equal((await json(lead, "POST", board, draft(bad))).statusCode, 409, JSON.stringify(bad));
  assert.equal((await tasks(lead)).items.length, 0);
});

it("moves To do, In progress, Waiting for review, returned with a comment, then Done", async () => {
  const id = await create();
  assert.equal((await link(an, id, "evidence")).statusCode, 409); // not started yet
  for (const who of [lead, manager]) assert.equal(await step(who, id, "start"), 403);
  assert.equal(await step(outsider, id, "start"), 404);
  assert.equal(await step(an, id, "start"), 200);
  assert.equal(await step(an, id, "start"), 409);
  assert.equal(await step(an, id, "submit"), 409); // no evidence
  assert.equal((await link(lead, id, "evidence")).statusCode, 403);
  assert.equal((await link(an, id, "evidence")).statusCode, 201);
  for (const name of ["approve", "return"]) assert.equal(await step(lead, id, name, "x"), 409); // not submitted
  assert.equal(await step(an, id, "submit"), 200);

  // Under review the evidence stays as it is, and only the lead answers.
  const [item] = (await find(id)).items;
  assert.equal((await link(an, id, "evidence")).statusCode, 409);
  assert.equal((await json(an, "DELETE", `${board}/${id}/items/${item.id}`)).statusCode, 409);
  for (const who of [an, manager]) assert.equal(await step(who, id, "approve"), 403);
  assert.equal(await step(lead, id, "return", " "), 400);
  assert.equal(await step(lead, id, "return", "Thêm màn hình báo lỗi"), 200);
  let task = await find(id);
  assert.deepEqual([task.status, task.reviews[0].comment, task.reviews[0].reviewer], ["in_progress", "Thêm màn hình báo lỗi", "Lê Dũng"]);

  assert.equal(await step(an, id, "submit"), 200);
  assert.equal(await step(an, id, "withdraw"), 200);
  assert.equal(await step(an, id, "submit"), 200);
  // Two tabs press Approve at once: one answer counts.
  assert.deepEqual((await Promise.all([step(lead, id, "approve"), step(lead, id, "approve")])).sort(), [200, 409]);
  task = await find(id);
  assert.deepEqual([task.status, task.reviews.map((r) => r.decision)], ["done", ["approved", "returned"]]);
  assert.equal((await json(lead, "PATCH", `${board}/${id}`, { title: "x" })).statusCode, 409);
  assert.equal((await link(lead, id, "attachment")).statusCode, 409);
  for (const bad of ["x", "toString", null]) assert.equal(await step(lead, id, bad), 400);
});

it("keeps files for the team, always as a download", async () => {
  const id = await create();
  const r = await upload(lead, id, "attachment", "Brief đăng ký.PDF", "%PDF-1");
  assert.equal(r.statusCode, 201, r.body);
  assert.equal((await upload(an, id, "attachment", "a.pdf")).statusCode, 403);
  assert.equal((await upload(manager, id, "evidence", "a.pdf")).statusCode, 403);
  for (const bad of ["page.html", "a.svg", "run.exe", "none"]) assert.equal((await upload(lead, id, "attachment", bad)).statusCode, 400, bad);
  assert.equal((await upload(lead, id, "attachment", "big.zip", Buffer.alloc(10 * 1024 * 1024 + 1))).statusCode, 413);
  for (const url of ["javascript:alert(1)", "figma.com", ""]) assert.equal((await link(lead, id, "attachment", url)).statusCode, 400);
  const [item] = (await find(id)).items;
  assert.deepEqual([item.name, item.size, item.url], ["Brief đăng ký.pdf", 6, null]);
  const file = `${board}/${id}/items/${item.id}/file`;
  const got = await json(an, "GET", file);
  assert.deepEqual([got.statusCode, got.body, got.headers["x-content-type-options"]], [200, "%PDF-1", "nosniff"]);
  assert.match(got.headers["content-disposition"], /^attachment;/);
  assert.equal((await json(outsider, "GET", file)).statusCode, 404);
  // A file is only reachable through its own task.
  assert.equal((await json(lead, "GET", `${board}/${await create()}/items/${item.id}/file`)).statusCode, 404);
  assert.equal((await json(lead, "DELETE", `${board}/${id}/items/${item.id}`)).statusCode, 204);
});

it("keeps a task when its person leaves the team", async () => {
  const id = await create();
  await step(an, id, "start");
  assert.equal((await json(manager, "PATCH", project, { memberIds: [] })).statusCode, 200);
  assert.deepEqual([(await find(id)).assigneeId, (await find(id)).status], [null, "in_progress"]);
  assert.equal((await json(manager, "PATCH", project, { memberIds: [ids.An] })).statusCode, 200);
  assert.equal((await json(lead, "PATCH", `${board}/${id}`, { assigneeId: ids.An })).statusCode, 200);
});

it("reminds once per deadline, and tries again after a failure", async () => {
  const run = (secret) => json(null, "POST", "/jobs/task-reminders", {}, { "x-cron-secret": secret });
  assert.equal((await run("x")).statusCode, 503);
  process.env.CRON_SECRET = "s".repeat(32);
  assert.equal((await run("x")).statusCode, 401);
  const remind = async () => (await run(process.env.CRON_SECRET)).json();

  const id = await create({ title: "Soon", dueAt: inHours(20) });
  const waiting = await create({ title: "Handed in", dueAt: inHours(20) });
  await step(an, waiting, "start");
  await link(an, waiting, "evidence");
  await step(an, waiting, "submit");
  refuse = true;
  assert.deepEqual(await remind(), { sent: 0, failed: 1 });
  refuse = false;
  const both = await Promise.all([remind(), remind()]);
  assert.deepEqual(both.map((r) => r.sent).sort(), [0, 1]);
  assert.deepEqual(await remind(), { sent: 0, failed: 0 });
  assert.equal(mails.length, 1);
  assert.deepEqual([mails[0].to, mails[0].subject], [fixture.users[an].email, "Due soon: Soon"]);
  assert.match(mails[0].text, /Project: Workspace\nDeadline: .*Vietnam time/);

  // A new deadline is a new reminder.
  await json(lead, "PATCH", `${board}/${id}`, { dueAt: inHours(22) });
  assert.deepEqual(await remind(), { sent: 1, failed: 0 });
});
