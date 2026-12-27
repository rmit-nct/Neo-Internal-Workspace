// Deleting the data of rejected applicants: GET /staff/retention and POST /staff/retention/delete-rejected.
// Deleted data cannot come back, so most tests here check when nothing is deleted.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { cleanup, createApplication, fixture, openSemester, request } from "./helpers.mjs";
import { call, day, decide, endRegistration, release, sql } from "./admin-desk.mjs";

const status = async () => {
  const r = await call("GET", "/staff/retention", "admin");
  assert.equal(r.statusCode, 200, r.body);
  return r.json();
};
const remove = (expected, who = "admin") => call("POST", "/staff/retention/delete-rejected", who, { expected });
const count = async (table, where = "true") => (await sql(`SELECT count(*)::int AS n FROM niw_private.${table} WHERE ${where}`))[0].n;
const ids = async () => (await sql("SELECT id FROM niw_private.applications ORDER BY id")).map((r) => r.id);

/** The deletion is refused with this message, and every application is still there. */
async function refused(expected, message) {
  const earlier = await ids();
  const r = await remove(expected);
  assert.equal(r.statusCode, 409, r.body);
  assert.match(r.json().error, message);
  assert.deepEqual(await ids(), earlier);
}

describe("retention", () => {
  let accepted, cvRejected, interviewRejected, older;

  before(async () => {
    await openSemester();
    accepted = await createApplication({ choice1: "technology" });
    cvRejected = await createApplication({ choice1: "contentWriter" });
    interviewRejected = await createApplication({ choice1: "hr", choice2: "technology" });
    await decide(accepted.id, "cv", "tech", "approved");
    await decide(interviewRejected.id, "cv", "hr", "approved");
    await decide(interviewRejected.id, "cv", "tech", "rejected");
    await decide(cvRejected.id, "cv", "marcom", "rejected");

    // The same person was rejected in an earlier semester. That record is not part of this round.
    older = "00000000-0000-4000-8000-00000000000b";
    await sql("INSERT INTO niw_private.semester(id, starts, ends, opened) VALUES ('older', '2026-01-01', '2026-01-02', false)");
    await sql("INSERT INTO niw_private.applications(id, term, email, fields, cv) VALUES ($1, 'older', $2, '{\"choice1\": \"hr\"}', '\\x00')", [older, cvRejected.email]);
    await sql("INSERT INTO niw_private.result_delivery(application_id, round, outcome, sent_at) VALUES ($1, 'cv', 'reject', now())", [older]);
    // Someone who was rejected may also have a staff account.
    await sql("INSERT INTO niw_private.app_user(email, role, department_id) VALUES ($1, 'member', 'hr')", [cvRejected.email]);
  });
  after(cleanup);

  it("is for Admin only", async () => {
    for (const who of ["tech-manager", "tech-member", null]) {
      const code = who ? 403 : 401;
      assert.equal((await call("GET", "/staff/retention", who)).statusCode, code);
      assert.equal((await remove(0, who)).statusCode, code);
    }
    const cross = await request("POST", "/staff/retention/delete-rejected", '{"expected":0}',
      { ...fixture.as("admin"), "content-type": "application/json", "sec-fetch-site": "cross-site" });
    assert.equal(cross.statusCode, 403);
  });

  it("needs the expected number", async () => {
    for (const body of [{}, { expected: null }, { expected: "2" }, { expected: -1 }, { expected: 1.5 }, []]) {
      const r = await call("POST", "/staff/retention/delete-rejected", "admin", body);
      assert.equal(r.statusCode, 400);
      assert.match(r.json().error, /expected/);
    }
  });

  it("refuses while registration has not ended, also when it is switched off for now", async () => {
    assert.deepEqual(await status(), { closed: false, reasons: ["registrationNotEnded", "undecided", "resultsNotSent"], eligible: 0 });
    await refused(0, /not closed/);
    await sql("UPDATE niw_private.semester SET opened=false WHERE is_current"); // Admin can switch it on again
    assert.ok((await status()).reasons.includes("registrationNotEnded"));
    await sql("UPDATE niw_private.semester SET opened=true, ends=$1 WHERE is_current", [day(0)]); // the last day
    assert.ok((await status()).reasons.includes("registrationNotEnded"));
  });

  it("refuses while an interview is undecided, although the CV rejections were sent", async () => {
    await endRegistration();
    assert.deepEqual(await status(), { closed: false, reasons: ["undecided", "resultsNotSent"], eligible: 0 });
    assert.equal((await release("cv")).sent, 3);
    assert.deepEqual(await status(), { closed: false, reasons: ["undecided", "resultsNotSent"], eligible: 1 });
    await refused(1, /not closed/);
  });

  it("refuses while results are decided but not sent", async () => {
    await decide(accepted.id, "interview", "tech", "approved");
    await decide(interviewRejected.id, "interview", "hr", "rejected");
    assert.deepEqual(await status(), { closed: false, reasons: ["resultsNotSent"], eligible: 1 });
    await refused(1, /not closed/);
  });

  it("refuses while any email is unconfirmed, also one of an accepted applicant", async () => {
    assert.equal((await release("interview")).sent, 2);
    assert.deepEqual(await status(), { closed: true, reasons: [], eligible: 2 });
    for (const [id, eligible] of [[accepted.id, 2], [cvRejected.id, 1]]) {
      await sql("UPDATE niw_private.result_delivery SET sent_at=NULL WHERE application_id=$1 AND round='cv'", [id]);
      assert.deepEqual(await status(), { closed: false, reasons: ["emailsUnconfirmed"], eligible });
      await refused(eligible, /not closed/);
      await sql("UPDATE niw_private.result_delivery SET sent_at=now() WHERE application_id=$1 AND round='cv'", [id]);
    }
  });

  it("never counts someone who was sent another outcome than a rejection", async () => {
    await sql("UPDATE niw_private.result_delivery SET outcome='accept' WHERE application_id=$1 AND round='interview'", [interviewRejected.id]);
    assert.equal((await status()).eligible, 1);
    await sql("UPDATE niw_private.result_delivery SET outcome='reject' WHERE application_id=$1 AND round='interview'", [interviewRejected.id]);
  });

  it("refuses when the number is not the current one", async () => {
    for (const expected of [0, 1, 3]) await refused(expected, /now 2/);
  });

  it("deletes nothing at all when the database fails halfway", async (t) => {
    t.mock.method(console, "error", () => {});
    const log = t.mock.method(console, "log", () => {});
    await sql(`CREATE FUNCTION niw_private.break_delete() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'broken for the test'; END $$`);
    await sql("CREATE TRIGGER broken BEFORE DELETE ON niw_private.codes FOR EACH STATEMENT EXECUTE FUNCTION niw_private.break_delete()");
    const earlier = [await ids(), await count("application_decision"), await count("result_delivery")];
    const r = await remove(2);
    assert.deepEqual([r.statusCode, r.json()], [500, { error: "Request failed." }]);
    assert.deepEqual([await ids(), await count("application_decision"), await count("result_delivery")], earlier);
    assert.equal(log.mock.callCount(), 0);
    await sql("DROP TRIGGER broken ON niw_private.codes");
  });

  it("deletes exactly the rejected applicants who were told, with their decisions, emails and codes", async (t) => {
    const log = t.mock.method(console, "log", () => {});
    for (const email of [cvRejected.email, accepted.email])
      await sql("INSERT INTO niw_private.codes VALUES ($1, 'x', now(), 5, now())", [email]);
    const staff = await count("app_user");

    const r = await remove(2);
    assert.deepEqual([r.statusCode, r.json()], [200, { deleted: 2 }]);

    assert.deepEqual(await ids(), [accepted.id, older].sort());
    const gone = `application_id IN ('${cvRejected.id}', '${interviewRejected.id}')`;
    assert.deepEqual([await count("application_decision", gone), await count("result_delivery", gone)], [0, 0]);
    assert.deepEqual([await count("application_decision"), await count("result_delivery")], [2, 3]); // accepted: 2 and 2, older: 1 email
    assert.deepEqual((await sql("SELECT email FROM niw_private.codes")).map((c) => c.email), [accepted.email]);
    assert.equal(await count("app_user"), staff);
    assert.equal((await call("GET", "/staff/applications/" + cvRejected.id, "admin")).statusCode, 404);
    const handoff = (await call("GET", "/staff/handoff/accepted", "admin")).json();
    assert.deepEqual(handoff.accepted.map((a) => a.applicationId), [accepted.id]);

    assert.equal(log.mock.callCount(), 1);
    const line = JSON.stringify(log.mock.calls[0].arguments);
    const [actor] = await sql("SELECT id FROM niw_private.app_user WHERE email=$1", [fixture.users.admin.email]);
    assert.ok(line.includes(r.headers["x-request-id"]) && line.includes(actor.id) && line.includes('"deleted":2'));
    assert.equal(/s\d{7}|Demo Minh An/.test(line), false);
  });

  it("deletes 0 the second time, and refuses the old number", async (t) => {
    t.mock.method(console, "log", () => {});
    await refused(2, /now 0/);
    assert.deepEqual(await status(), { closed: true, reasons: [], eligible: 0 });
    const r = await remove(0);
    assert.deepEqual([r.statusCode, r.json()], [200, { deleted: 0 }]);
  });

  it("does not open registration again for a deleted email address", async () => {
    const r = await call("POST", "/codes", null, { email: cvRejected.email });
    assert.deepEqual([r.statusCode, r.json().error], [409, "Registration is closed."]);
  });

  it("answers 404 without a current semester", async () => {
    await sql("UPDATE niw_private.semester SET is_current=false");
    for (const [method, route, body] of [
      ["GET", "/staff/retention"], ["POST", "/staff/retention/delete-rejected", { expected: 0 }],
      ["GET", "/staff/overview"], ["GET", "/staff/semester"], ["PATCH", "/staff/semester", { opened: true }],
    ]) {
      const r = await call(method, route, "admin", body);
      assert.deepEqual([r.statusCode, r.json().error], [404, "No current semester."], method + " " + route);
    }
  });
});
