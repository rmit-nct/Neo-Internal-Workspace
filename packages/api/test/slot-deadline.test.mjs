// The sign-up deadline for interview slots (slotDeadlineAt) in the semester settings, and its rules.
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { cleanup, openSemester } from "./helpers.mjs";
import { call, getSemester, patchSemester, refused, sql } from "./admin-desk.mjs";

const at = (day, time) => `2027-01-${day}T${time}:00+07:00`;
const iso = (day, time) => new Date(at(day, time)).toISOString();

describe("slot sign-up deadline", () => {
  before(openSemester);
  after(cleanup);
  beforeEach(async () => {
    await sql("DELETE FROM niw_private.interview_slot");
    const r = await patchSemester({
      starts: "2027-01-04", ends: "2027-01-10", cvResultAt: at(15, "09:00"),
      interviewResultAt: at(25, "09:00"), slotDeadlineAt: at(18, "23:00"),
    });
    assert.equal(r.statusCode, 200, r.body);
  });
  /** Interviews from 20 January 09:00 to 21 January 17:00. */
  const addSlots = () =>
    sql(`INSERT INTO niw_private.interview_slot(term, starts_at, ends_at)
         SELECT id, s, e FROM niw_private.semester, (VALUES ($1::timestamptz, $2::timestamptz), ($3, $4)) t(s, e) WHERE is_current`,
      [at(20, "09:00"), at(20, "09:30"), at(21, "16:30"), at(21, "17:00")]);

  it("is saved, returned, kept by other changes, and cleared with null", async () => {
    assert.equal((await getSemester()).slotDeadlineAt, iso(18, "23:00"));
    assert.equal((await patchSemester({ opened: false })).json().slotDeadlineAt, iso(18, "23:00"));
    assert.equal((await patchSemester({ slotDeadlineAt: null })).json().slotDeadlineAt, null);
  });

  it("is for Admin only and needs a date and time with an offset", async () => {
    assert.equal((await patchSemester({ slotDeadlineAt: null }, "tech-manager")).statusCode, 403);
    assert.equal((await patchSemester({ slotDeadlineAt: null }, null)).statusCode, 401);
    await refused({ slotDeadlineAt: "2027-01-18" }, /slotDeadlineAt must be a date and time/);
  });

  it("is after the CV result date, whichever of the two changes", async () => {
    await refused({ slotDeadlineAt: at(15, "09:00") }, /slotDeadlineAt.*must be after.*cvResultAt/);
    await refused({ cvResultAt: at(19, "09:00") }, /slotDeadlineAt.*must be after.*cvResultAt/);
    assert.equal((await patchSemester({ slotDeadlineAt: at(15, "09:01") })).statusCode, 200);
    assert.equal((await patchSemester({ cvResultAt: at(16, "09:00"), slotDeadlineAt: at(17, "09:00") })).statusCode, 200);
  });

  it("is before the first slot, and can be moved later (reopened) up to there", async () => {
    await addSlots();
    await refused({ slotDeadlineAt: at(20, "09:00") }, /slotDeadlineAt.*must be before the first interview slot/);
    assert.equal((await patchSemester({ slotDeadlineAt: at(20, "08:59") })).statusCode, 200);
  });

  it("keeps the interview result date at or after the end of the last slot", async () => {
    await addSlots();
    await refused({ interviewResultAt: at(21, "16:59") }, /interviewResultAt.*cannot be before the last interview slot/);
    assert.equal((await patchSemester({ interviewResultAt: at(21, "17:00") })).statusCode, 200);
  });

  it("holds for the older results address as well", async () => {
    await addSlots();
    const older = (body) => call("PATCH", "/staff/semester/results", "admin", body);
    assert.match((await older({ cvResultAt: at(19, "09:00") })).json().error, /slotDeadlineAt/);
    assert.match((await older({ interviewResultAt: at(20, "10:00") })).json().error, /last interview slot/);
    assert.equal((await older({ cvResultAt: at(16, "09:00") })).statusCode, 200);
  });
});
