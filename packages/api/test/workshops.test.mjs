import { after, before, it } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { as, cleanup, fixture, request } from "./helpers.mjs";

const json = (who, method, path, body) =>
  request(method, "/staff" + path, body && JSON.stringify(body), { ...as(who), "content-type": "application/json" });
const realFetch = globalThis.fetch;
const mails = [];
let refuse = () => false;
before(async () => {
  // Resend, without the network. Set after the server started, which refuses a real key in tests.
  process.env.RESEND_API_KEY = "fixture-only";
  globalThis.fetch = async (url, options) => {
    if (String(url) !== "https://api.resend.com/emails") return realFetch(url, options);
    const mail = { ...JSON.parse(options.body), key: options.headers["Idempotency-Key"] };
    if (refuse(mail)) return Response.json({}, { status: 500 });
    mails.push(mail);
    return Response.json({ id: "x" });
  };
  for (const [fullName, email, dept] of [
    ["Lê Dũng", fixture.users["tech-member"].email, "tech"],
    ["Trần Chi", "s1000002@rmit.edu.vn", "hr"], // imported, account not ready yet
    ["Đỗ Nam", fixture.users.inactive.email, "hr"], // deactivated
  ]) assert.equal((await json("admin", "POST", "/members", { fullName, email, dept })).statusCode, 201);
});
after(async () => {
  delete process.env.RESEND_API_KEY;
  await cleanup();
});

const list = async (who) => (await json(who, "GET", "/workshops")).json().items;
const patch = (body, who = "tech-manager") => json(who, "PATCH", workshop, body);
/** The email counts, once nothing is waiting any more. */
async function settled(title) {
  for (let i = 0; i < 100; i++) {
    const { told, ...emails } = (await list("admin")).find((w) => w.title === title).emails;
    if (!emails.waiting) return emails;
    await wait(50);
  }
  throw Error("Emails are still waiting.");
}
const full = { title: "Git basics", startsAt: "2099-01-05T18:00:00+07:00", endsAt: "2099-01-05T20:00:00+07:00", room: "2.4.21", description: "Bring a laptop.", formUrl: "https://forms.office.com/r/abc" };
let workshop;

it("only Admin and a Tech Manager manage workshops", async () => {
  assert.equal((await request("GET", "/staff/workshops")).statusCode, 401);
  for (const who of ["hr-manager", "tech-member"])
    assert.equal((await json(who, "POST", "/workshops", full)).statusCode, 403);
  const r = await json("tech-manager", "POST", "/workshops", { title: "Git basics", status: "published" });
  assert.equal(r.statusCode, 201);
  workshop = "/workshops/" + r.json().id;
  assert.equal((await patch({ room: "2.4.21" }, "admin")).statusCode, 200);
  for (const who of ["hr-manager", "tech-member"]) {
    assert.equal((await patch({ room: "x" }, who)).statusCode, 403);
    assert.equal((await json(who, "POST", workshop + "/emails", {})).statusCode, 403);
  }
});

it("keeps a draft from members and refuses to publish it incomplete or in the past", async () => {
  assert.deepEqual(await list("tech-member"), []);
  assert.equal((await list("tech-manager"))[0].status, "draft");
  assert.equal((await patch({ status: "published" })).statusCode, 409);
  assert.equal((await patch({ ...full, startsAt: "2020-01-05T18:00:00+07:00", endsAt: "2020-01-05T20:00:00+07:00", status: "published" })).statusCode, 409);
  assert.equal((await json("tech-manager", "POST", workshop + "/emails", {})).statusCode, 409);
  assert.equal(mails.length, 0);
});

it("refuses bad fields", async () => {
  for (const bad of [
    { title: " " }, { title: "x".repeat(121) }, { startsAt: "2099-02-30T18:00:00+07:00" }, { startsAt: "2099-01-05T18:00" },
    { startsAt: 5 },
    { ...full, endsAt: "2099-01-05T18:00:00+07:00" }, { ...full, endsAt: "2099-01-06T00:30:00+07:00" }, { endsAt: full.endsAt }, { notify: "yes" }, { room: 5 }, { status: "x" }, { formUrl: "https://evil.example/r/abc" }, { formUrl: "http://forms.office.com/r/abc" },
    { formUrl: "https://forms.office.com.evil.example/" }, { formUrl: "javascript:alert(1)" }, { description: "x".repeat(2001) },
  ]) assert.equal((await patch(bad)).statusCode, 400, JSON.stringify(bad));
  assert.equal((await json("admin", "PATCH", "/workshops/nope", full)).statusCode, 404);
});

it("publishes to every member and emails the semester's roster once", async () => {
  // Two managers press Publish at the same time.
  const both = await Promise.all([patch({ ...full, status: "published" }), patch({ ...full, status: "published" }, "admin")]);
  assert.deepEqual(both.map((r) => r.statusCode), [200, 200]);
  assert.deepEqual(await settled("Git basics"), { sent: 2, waiting: 0, unsent: 0 });
  assert.deepEqual(mails.map((m) => m.to).sort(), [fixture.users["tech-member"].email, "s1000002@rmit.edu.vn"].sort());
  assert.match(mails[0].text, /Monday,? 5 January 2099\nTime: 18:00 - 20:00 \(Vietnam time, UTC\+7\)\nRoom: 2\.4\.21/);
  assert.match(mails[0].text, /https:\/\/forms\.office\.com\/r\/abc/);

  const [seen] = await list("tech-member");
  assert.deepEqual([seen.title, seen.startsAt, seen.emails], ["Git basics", "2099-01-05T11:00:00.000Z", null]);
  assert.equal((await list("hr-member")).length, 1);
});

it("does not email again after an edit, a second publish or a retry", async () => {
  assert.equal((await patch({ room: "" })).statusCode, 409);
  assert.equal((await patch({ room: "1.1.1" })).statusCode, 200);
  assert.equal((await patch({ status: "draft" })).statusCode, 200);
  assert.deepEqual(await list("tech-member"), []);
  await patch({ status: "published" });
  assert.equal((await json("admin", "POST", workshop + "/emails", {})).statusCode, 202);
  await settled("Git basics");
  assert.equal(mails.length, 2);
  assert.equal((await list("tech-member"))[0].room, "1.1.1");
});

it("reports emails that failed and retries only those", async () => {
  const r = await json("admin", "POST", "/workshops", { ...full, title: "Retry" });
  const path = "/workshops/" + r.json().id;
  mails.length = 0;
  refuse = (mail) => mail.to === "s1000002@rmit.edu.vn";
  await json("admin", "PATCH", path, { status: "published" });
  assert.deepEqual(await settled("Retry"), { sent: 1, waiting: 0, unsent: 1 });
  refuse = () => false;
  await json("admin", "POST", path + "/emails", {});
  assert.deepEqual(await settled("Retry"), { sent: 2, waiting: 0, unsent: 0 });
  assert.equal(new Set(mails.map((m) => m.key)).size, 2);
  assert.equal(mails.length, 2);
});

it("deletes only drafts that nobody was emailed about, and only for Admin and a Tech Manager", async () => {
  const fresh = "/workshops/" + (await json("admin", "POST", "/workshops", { title: "Unused" })).json().id;
  for (const who of ["hr-manager", "tech-member"]) assert.equal((await json(who, "DELETE", fresh)).statusCode, 403);
  assert.equal((await json("tech-manager", "DELETE", fresh)).statusCode, 204);
  assert.equal((await json("tech-manager", "DELETE", fresh)).statusCode, 404);

  assert.equal((await json("tech-manager", "DELETE", workshop)).statusCode, 409); // published
  const { title } = (await json("tech-manager", "GET", "/workshops")).json().items.find((w) => workshop.endsWith(w.id));
  await patch({ status: "draft", room: "" });
  assert.equal((await list("admin")).find((w) => w.title === title).emails.told, true);
  assert.equal((await json("tech-manager", "DELETE", workshop)).statusCode, 409); // people were emailed about it
  assert.equal((await json("tech-manager", "POST", workshop + "/cancel", {})).statusCode, 409); // no room
  await patch({ room: "2.4.21" });
  mails.length = 0;
  assert.equal((await json("tech-manager", "POST", workshop + "/cancel", {})).statusCode, 200);
  await settled(title);
  assert.deepEqual([mails.length, mails[0].subject], [2, "Cancelled: NCT workshop: " + title]);
  assert.equal((await list("tech-member")).find((w) => w.title === title).status, "cancelled");
  assert.deepEqual((await list("admin")).map((w) => w.title).sort(), [title, "Retry"].sort());
});

it("emails an update only when asked, and only to people who had the earlier email", async () => {
  const chi = "s1000002@rmit.edu.vn", dung = fixture.users["tech-member"].email;
  const path = "/workshops/" + (await json("admin", "POST", "/workshops", { ...full, title: "Changes" })).json().id;
  const change = (body) => json("tech-manager", "PATCH", path, body);
  assert.equal((await change({ notify: true })).statusCode, 409); // a draft
  mails.length = 0;
  refuse = (mail) => mail.to === chi;
  await change({ status: "published" });
  await settled("Changes");
  await change({ description: "New text" });
  assert.equal(mails.length, 1);
  refuse = () => false;
  assert.equal((await change({ room: "9.9.9", notify: true })).statusCode, 200);
  assert.deepEqual(await settled("Changes"), { sent: 2, waiting: 0, unsent: 1 });
  assert.deepEqual([mails[1].to, mails[1].subject], [dung, "Updated: NCT workshop: Changes"]);
  assert.match(mails[1].text, /Room: 9\.9\.9/);
  // The one who never got the announcement gets it now, once, with the new room.
  await json("admin", "POST", path + "/emails", {});
  await settled("Changes");
  assert.deepEqual([mails.length, mails[2].to, mails[2].subject], [3, chi, "NCT workshop: Changes"]);
  assert.match(mails[2].text, /Room: 9\.9\.9/);
  // Back to draft, changed and published again: both hear about it.
  await change({ status: "draft" });
  await change({ room: "1.1.1", status: "published", notify: true });
  await settled("Changes");
  assert.deepEqual(mails.slice(3).map((m) => [m.to, m.subject.split(":")[0]]).sort(), [[chi, "Updated"], [dung, "Updated"]].sort());
});

it("cancels for good, tells everyone who knew once, and keeps it visible", async () => {
  const path = "/workshops/" + (await json("admin", "POST", "/workshops", { ...full, title: "Cancel me" })).json().id;
  const cancel = (who) => json(who, "POST", path + "/cancel", {});
  assert.equal((await cancel("admin")).statusCode, 409); // a draft
  await json("admin", "PATCH", path, { status: "published" });
  await settled("Cancel me");
  mails.length = 0;
  for (const who of ["hr-manager", "tech-member"]) assert.equal((await cancel(who)).statusCode, 403);
  const both = await Promise.all([cancel("admin"), cancel("tech-manager")]);
  assert.deepEqual(both.map((r) => r.statusCode).sort(), [200, 409]);
  assert.deepEqual(await settled("Cancel me"), { sent: 4, waiting: 0, unsent: 0 });
  assert.equal(mails.length, 2);
  assert.equal(mails[0].subject, "Cancelled: NCT workshop: Cancel me");
  assert.doesNotMatch(mails[0].text, /Register/);
  assert.equal((await list("tech-member")).find((w) => w.title === "Cancel me").status, "cancelled");
  assert.equal((await json("admin", "PATCH", path, { status: "published" })).statusCode, 409);
  assert.equal((await json("admin", "DELETE", path)).statusCode, 409);
});
