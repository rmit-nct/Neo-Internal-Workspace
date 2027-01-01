// A result date can no longer change once the emails of its round started going out.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { cleanup, createApplication, openSemester } from "./helpers.mjs";
import { call, decide, endRegistration, getSemester, hours, patchSemester, refused, release, sql } from "./admin-desk.mjs";

describe("semester settings after result emails started", () => {
  before(async () => {
    await openSemester();
    await patchSemester({ milestones: null, cvResultAt: null, interviewResultAt: null });
    const { id } = await createApplication({ choice1: "technology" });
    await decide(id, "cv", "tech", "approved");
    await endRegistration();
  });
  after(cleanup);

  it("locks only the date of the round that started", async () => {
    assert.equal((await release("cv")).sent, 1);
    for (const cvResultAt of [hours(-1), hours(5), null]) await refused({ cvResultAt }, /CV result date.*emails/, 409);
    const old = await call("PATCH", "/staff/semester/results", "admin", { cvResultAt: hours(-1) });
    assert.equal(old.statusCode, 409);

    // The same date again is no change, so a form may send everything back.
    const { id, ...form } = await getSemester();
    assert.equal((await patchSemester(form)).statusCode, 200);
    // The interview round has not started.
    assert.equal((await patchSemester({ interviewResultAt: hours(48) })).statusCode, 200);
  });

  it("counts an email that was claimed but not confirmed as started", async () => {
    await sql("UPDATE niw_private.result_delivery SET sent_at=NULL");
    await refused({ cvResultAt: hours(5) }, /CV result date.*emails/, 409);
  });

  it("does not look at the emails of another semester", async () => {
    await sql("INSERT INTO niw_private.semester(id, starts, ends, opened) VALUES ('older', '2026-01-01', '2026-01-02', false)");
    await sql("UPDATE niw_private.applications SET term='older'");
    assert.equal((await patchSemester({ cvResultAt: hours(5) })).statusCode, 200);
  });
});
