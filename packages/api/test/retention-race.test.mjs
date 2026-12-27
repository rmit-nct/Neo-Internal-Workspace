// The deletion looks at the database again after it has locked everything. As in decision-race.test.mjs,
// PGlite cannot show that a lock makes someone wait. This only checks what is locked, and in which order.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { addApplication, admin, cleanup, context, reset, sql, techManager, withTransaction } from "./recruitment-store.mjs";
const { saveDecision } = await import("../src/modules/recruitment/decisions.service.mjs");
const { releaseRound } = await import("../src/modules/recruitment/release.service.mjs");
const { deleteRejected, retentionStatus } = await import("../src/modules/recruitment/retention.service.mjs");

describe("deleting while something else happens", { timeout: 20000 }, () => {
  let id;
  before(async () => {
    await reset();
    await sql("UPDATE niw_private.semester SET starts = current_date - 10, ends = current_date - 5 WHERE is_current");
    id = await addApplication("technology");
    await saveDecision(context, techManager, { id, round: "cv", department: "tech" }, { status: "rejected" });
    await releaseRound({ ...context, send: async () => {} }, "cv");
  });
  after(cleanup);

  it("uses what is true at the moment of deleting, not what was shown before", async () => {
    assert.deepEqual(await retentionStatus(context), { closed: true, reasons: [], eligible: 1 });
    const late = await addApplication("technology"); // undecided, arrives after Admin looked
    await assert.rejects(deleteRejected(context, 1), { status: 409 });
    assert.equal((await sql("SELECT id FROM niw_private.applications")).length, 2);
    await saveDecision(context, admin, { id: late, round: "cv", department: "tech" }, { status: "approved" });
    await assert.rejects(deleteRejected(context, 1), { status: 409 });
    await sql("DELETE FROM niw_private.applications WHERE id=$1", [late]);
  });

  it("locks the semester, then its applications, before it reads anything else", async () => {
    const queries = [];
    const recording = { ...context, withTransaction: (fn) => withTransaction((tx) => fn((text, params) => { queries.push(text); return tx(text, params); })) };
    assert.deepEqual(await deleteRejected(recording, 1), { deleted: 1 });
    assert.match(queries[0], /niw_private\.semester[\s\S]*FOR UPDATE/);
    assert.match(queries[1], /niw_private\.applications[\s\S]*ORDER BY id FOR UPDATE/);
    assert.equal((await sql("SELECT 1 FROM niw_private.applications WHERE id=$1", [id])).length, 0);
  });
});
