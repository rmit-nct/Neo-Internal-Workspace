// GET /staff/overview: the numbers Admin sees first. Checked against a small known set of applications.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { cleanup, createApplication, openSemester, request } from "./helpers.mjs";
import { call, day, decide, endRegistration, patchSemester, release, sql } from "./admin-desk.mjs";

const overview = async () => {
  const r = await call("GET", "/staff/overview", "admin");
  assert.equal(r.statusCode, 200, r.body);
  return r.json();
};
const none = { pending: 0, approved: 0, rejected: 0 };

describe("Admin overview", () => {
  before(openSemester);
  after(cleanup);

  it("is for Admin only", async () => {
    for (const who of ["tech-manager", "tech-member"]) {
      const r = await call("GET", "/staff/overview", who);
      assert.deepEqual([r.statusCode, r.json().error], [403, "Admin access required."]);
    }
    assert.equal((await call("GET", "/staff/overview", null)).statusCode, 401);
  });

  it("answers zeros for a semester without applications", async () => {
    const { semesterId, applications, rounds, outcomes, unconfirmedEmails } = await overview();
    assert.deepEqual([semesterId, applications, unconfirmedEmails], ["local-dev", 0, 0]);
    assert.deepEqual(rounds, { cv: { tech: none, hr: none, marcom: none }, interview: { tech: none, hr: none, marcom: none } });
    assert.deepEqual(outcomes, { accepted: 0, rejected: 0, inProgress: 0 });
  });

  it("counts each department in each round, and the outcomes", async () => {
    const both = (await createApplication({ choice1: "technology", choice2: "hr", fullName: "Nguyễn Văn A" })).id;
    const passed = (await createApplication({ choice1: "technology" })).id;
    const rejected = (await createApplication({ choice1: "contentWriter" })).id;
    const half = (await createApplication({ choice1: "hr", choice2: "contentCreator" })).id;
    await createApplication({ choice1: "hr" }); // nobody decided yet
    await decide(both, "cv", "tech", "approved");
    await decide(both, "cv", "hr", "approved");
    await decide(both, "interview", "tech", "approved");
    await decide(both, "interview", "hr", "rejected"); // accepted into Tech
    await decide(passed, "cv", "tech", "approved"); // waits for the interview
    await decide(rejected, "cv", "marcom", "rejected");
    await decide(half, "cv", "hr", "approved"); // Marcom still has to decide, so no interview yet

    const r = await call("GET", "/staff/overview", "admin");
    const { applications, rounds, outcomes, unconfirmedEmails } = r.json();
    assert.equal(applications, 5);
    assert.deepEqual(rounds.cv, {
      tech: { pending: 0, approved: 2, rejected: 0 },
      hr: { pending: 1, approved: 2, rejected: 0 },
      marcom: { pending: 1, approved: 0, rejected: 1 },
    });
    assert.deepEqual(rounds.interview, {
      tech: { pending: 1, approved: 1, rejected: 0 },
      hr: { pending: 0, approved: 0, rejected: 1 },
      marcom: none,
    });
    assert.deepEqual(outcomes, { accepted: 1, rejected: 1, inProgress: 3 });
    assert.equal(unconfirmedEmails, 0);
    assert.equal(/Nguy|@|s\d{7}/.test(r.body), false); // no names, no emails
  });

  it("counts only the current semester", async () => {
    await sql("INSERT INTO niw_private.semester(id, starts, ends, opened) VALUES ('older', '2026-01-01', '2026-01-02', false)");
    await sql(`INSERT INTO niw_private.applications(id, term, email, fields, cv)
      VALUES (gen_random_uuid(), 'older', 's0000009@rmit.edu.vn', '{"choice1": "technology"}', '\\x00')`);
    assert.equal((await overview()).applications, 5);
  });

  it("counts the applications of each day in Vietnam", async () => {
    const ids = (await sql("SELECT id FROM niw_private.applications WHERE term='local-dev' ORDER BY verified, id")).map(({ id }) => id);
    const at = ["2026-12-01T16:59:00Z", "2026-12-01T17:00:00Z", "2026-12-02T03:00:00Z", "2026-12-04T03:00:00Z", "2026-12-04T04:00:00Z"];
    for (const [i, id] of ids.entries()) await sql("UPDATE niw_private.applications SET verified=$2 WHERE id=$1", [id, at[i]]);
    // 17:00 UTC is midnight in Vietnam, so the second one belongs to the next day.
    assert.deepEqual((await overview()).perDay, [{ day: "2026-12-01", count: 1 }, { day: "2026-12-02", count: 2 }, { day: "2026-12-04", count: 2 }]);
  });

  it("says upcoming, open or closed exactly as the public answer decides", async () => {
    const cases = [
      [day(-1), day(1), true, "open"],
      [day(0), day(0), true, "open"], // first and last day count
      [day(-1), day(1), false, "closed"],
      [day(1), day(2), true, "upcoming"],
      [day(1), day(2), false, "closed"], // it would not open by itself
      [day(-2), day(-1), true, "closed"],
    ];
    for (const [starts, ends, opened, state] of cases) {
      await sql("UPDATE niw_private.semester SET starts=$1, ends=$2, opened=$3 WHERE is_current", [starts, ends, opened]);
      const { registration } = await overview();
      assert.deepEqual(registration, { state, starts, ends, opened });
      assert.equal((await request("GET", "/semester")).json().accepting, state === "open");
    }
  });

  it("lists the dates that are still to come, soonest first", async () => {
    const at = (offset) => `${day(offset)}T09:00:00+07:00`;
    const r = await patchSemester({
      starts: day(-3), ends: day(0), semesterStart: day(5), cvResultAt: at(2), slotDeadlineAt: at(3), interviewResultAt: at(4),
      milestones: { kickstartAt: at(-1), demoDayAt: at(9) }, firstMeeting: { at: at(3) },
    });
    assert.equal(r.statusCode, 200, r.body);
    const exact = (key, offset) => ({ key, date: day(offset), at: new Date(at(offset)).toISOString() });
    assert.deepEqual((await overview()).nextDates, [
      { key: "ends", date: day(0), at: null }, // the last day is not over yet
      exact("cvResultAt", 2),
      exact("slotDeadlineAt", 3),
      exact("firstMeetingAt", 3),
      exact("interviewResultAt", 4),
      { key: "semesterStart", date: day(5), at: null },
      exact("demoDayAt", 9),
    ]);
    await patchSemester({ semesterStart: null, cvResultAt: null, slotDeadlineAt: null, interviewResultAt: null, milestones: null, firstMeeting: null, ends: day(-1) });
    assert.deepEqual((await overview()).nextDates, []);
  });

  it("counts the emails that were claimed but not confirmed", async () => {
    await sql("DELETE FROM niw_private.applications a WHERE NOT EXISTS (SELECT 1 FROM niw_private.application_decision d WHERE d.application_id=a.id)");
    await sql("INSERT INTO niw_private.application_decision(application_id, round, department_id, status, decided_by, decided_by_role) SELECT id, 'cv', 'marcom', 'rejected', (SELECT id FROM niw_private.app_user WHERE role='admin' LIMIT 1), 'admin' FROM niw_private.applications WHERE fields->>'choice2'='contentCreator'");
    await endRegistration();
    assert.equal((await release("cv")).sent, 4);
    await sql("UPDATE niw_private.result_delivery SET sent_at=NULL WHERE outcome='reject'");
    assert.equal((await overview()).unconfirmedEmails, 1);
  });
});
