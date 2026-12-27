// What happens to a result email when something fails: before the provider accepted it, it is tried
// again; after, it is never sent a second time by itself, and the job's answer shows it.
import { after, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { addApplication, cleanup, context, reset, sql, techManager } from "./recruitment-store.mjs";
const { saveDecision } = await import("../src/modules/recruitment/decisions.service.mjs");
const { releaseRound } = await import("../src/modules/recruitment/release.service.mjs");

describe("a result email that fails", { timeout: 20000 }, () => {
  let mails, id;
  const send = async (mail) => { mails.push(mail); };
  // The database stops answering exactly when the sent time is being saved.
  const cannotRecord = (text, params) =>
    /SET sent_at/.test(text) ? Promise.reject(Error("connection lost")) : sql(text, params);
  const claims = () => sql("SELECT sent_at FROM niw_private.result_delivery WHERE application_id=$1", [id]);

  beforeEach(async () => {
    await reset();
    mails = [];
    id = await addApplication("technology");
    await saveDecision(context, techManager, { id, round: "cv", department: "tech" }, { status: "approved" });
  });
  after(cleanup);

  it("after it was accepted: keeps the claim, does not send again, and reports it", async () => {
    const first = await releaseRound({ ...context, sql: cannotRecord, send }, "cv");
    assert.deepEqual([first.state, first.sent, first.failed, first.unconfirmed], ["partial", 0, 0, 1]);
    assert.equal((await claims()).length, 1);

    const second = await releaseRound({ ...context, send }, "cv");
    assert.deepEqual([second.state, second.sent, second.unconfirmed], ["partial", 0, 1]);

    // Not the next day either.
    await sql("UPDATE niw_private.result_delivery SET claimed_at = now() - interval '1 day'");
    const nextDay = await releaseRound({ ...context, send }, "cv");
    assert.deepEqual([nextDay.sent, nextDay.unconfirmed], [0, 1]);
    assert.equal(mails.length, 1);
  });

  it("before it was accepted: frees the claim, and the next run sends it", async () => {
    const failing = async () => { throw Error("Mail rejected"); };
    const first = await releaseRound({ ...context, send: failing }, "cv");
    assert.deepEqual([first.state, first.sent, first.failed, first.unconfirmed], ["partial", 0, 1, undefined]);
    assert.equal((await claims()).length, 0);
    const second = await releaseRound({ ...context, send }, "cv");
    assert.deepEqual([second.state, second.sent, second.failed], ["sent", 1, 0]);
    assert.equal(mails.length, 1);
  });

  it("one unconfirmed email does not stop the others", async () => {
    const other = await addApplication("technology");
    await saveDecision(context, techManager, { id: other, round: "cv", department: "tech" }, { status: "rejected" });
    await sql("INSERT INTO niw_private.result_delivery(application_id, round, outcome) VALUES ($1, 'cv', 'pass')", [id]);
    const result = await releaseRound({ ...context, send }, "cv");
    assert.deepEqual([result.state, result.sent, result.unconfirmed], ["partial", 1, 1]);
    assert.equal(mails.length, 1);
    assert.ok(mails[0].key.startsWith(`result-cv-${other}-`));
  });

  it("never sends while a database transaction is open", async () => {
    // With PGlite this query would wait forever (and the test time out) if a transaction were open.
    const querying = async (mail) => { await sql("SELECT 1"); mails.push(mail); };
    assert.equal((await releaseRound({ ...context, send: querying }, "cv")).sent, 1);
  });
});
