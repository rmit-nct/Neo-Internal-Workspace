// Two things happening at the same moment: two reviewers, or a reviewer and the result emails.
//
// What this can prove: the check and the write of a decision are one unit, and the release looks at the
// decisions again before it sends. What it cannot prove: PGlite has one connection and runs whole
// transactions one after the other, so the row lock never has to make anyone wait here. With PostgreSQL
// it does. The last test only checks that the lock is asked for, not that PostgreSQL honours it.
import { after, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { addApplication, admin, cleanup, context, interrupted, reset, sql, techManager, withTransaction } from "./recruitment-store.mjs";
const { saveDecision } = await import("../src/modules/recruitment/decisions.service.mjs");
const { releaseRound } = await import("../src/modules/recruitment/release.service.mjs");

const save = (ctx, staff, id, round, department, status) => saveDecision(ctx, staff, { id, round, department }, { status });
const decision = async (id, round) =>
  (await sql("SELECT status FROM niw_private.application_decision WHERE application_id=$1 AND round=$2", [id, round]))[0]?.status;
const outcome = async (id) => (await sql("SELECT outcome FROM niw_private.result_delivery WHERE application_id=$1", [id]))[0]?.outcome;

describe("acting at the same moment", { timeout: 20000 }, () => {
  let mails, id;
  const send = async (mail) => { mails.push(mail); };
  beforeEach(async () => {
    await reset();
    mails = [];
    id = await addApplication("technology");
    await save(context, techManager, id, "cv", "tech", "approved");
  });
  after(cleanup);

  it("a release between the check and the write of a decision cannot send the old result", async () => {
    const run = interrupted(/result_delivery/, () => releaseRound({ ...context, send }, "cv"));
    await save(run.context, techManager, id, "cv", "tech", "rejected");
    await run.other();
    assert.equal(mails.length, 1);
    assert.deepEqual([await decision(id, "cv"), await outcome(id)], ["rejected", "reject"]);
    assert.match(mails[0].text, /ends here/);
  });

  it("a decision changed while the release is running is used for the email", async () => {
    const run = interrupted(/result_delivery/, () => save(context, techManager, id, "cv", "tech", "rejected"));
    const result = await releaseRound({ ...run.context, send }, "cv");
    assert.equal((await run.other()).error, undefined);
    assert.equal(result.sent, 1);
    assert.deepEqual([await decision(id, "cv"), await outcome(id)], ["rejected", "reject"]);
  });

  it("a decision set back to pending while the release is running stops that email", async () => {
    const run = interrupted(/result_delivery/, () => save(context, techManager, id, "cv", "tech", null));
    const result = await releaseRound({ ...run.context, send }, "cv");
    assert.equal(mails.length, 0);
    assert.deepEqual([result.state, result.sent, result.deferred], ["partial", 0, 1]);
    assert.equal(await outcome(id), undefined); // not claimed, so the decision can still be made
  });

  it("the CV round cannot be changed while someone saves the first interview decision", async () => {
    const run = interrupted(/result_delivery/, () => save(context, techManager, id, "interview", "tech", "approved"));
    await save(run.context, admin, id, "cv", "tech", "rejected");
    const other = await run.other();
    assert.equal(other.error?.status, 409);
    assert.deepEqual([await decision(id, "cv"), await decision(id, "interview")], ["rejected", undefined]);
  });

  it("asks for a lock on the application before anything else, when saving and when releasing", async () => {
    const queries = [];
    const recording = {
      ...context,
      send,
      withTransaction: (fn) => withTransaction((tx) => fn((text, params) => { queries.push(text); return tx(text, params); })),
    };
    await save(recording, techManager, id, "cv", "tech", "approved");
    assert.match(queries[0] ?? "", /niw_private\.applications[\s\S]*FOR UPDATE/);
    queries.length = 0;
    await releaseRound(recording, "cv");
    assert.match(queries[0] ?? "", /niw_private\.applications[\s\S]*FOR UPDATE/);
  });
});
