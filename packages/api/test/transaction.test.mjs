// withTransaction: everything is saved, or nothing. PGlite is tested for real. No PostgreSQL server is
// available to the tests, so for PostgreSQL a stand-in pool checks which steps are taken, in which order.
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { cleanup, sql, withTransaction } from "./recruitment-store.mjs";
const { transactionsFor } = await import("../src/config/database.mjs");

const add = (query, id) => query("INSERT INTO niw_private.department VALUES ($1)", [id]);
const count = async (id) => (await sql("SELECT 1 FROM niw_private.department WHERE id=$1", [id])).length;

describe("withTransaction on PGlite", { timeout: 20000 }, () => {
  after(cleanup);

  it("saves everything and returns the result", async () => {
    const result = await withTransaction(async (tx) => { await add(tx, "one"); await add(tx, "two"); return "done"; });
    assert.equal(result, "done");
    assert.deepEqual([await count("one"), await count("two")], [1, 1]);
  });

  it("saves nothing when a later step fails, passes the error on, and keeps working", async () => {
    await assert.rejects(withTransaction(async (tx) => { await add(tx, "three"); throw Error("stop"); }), /stop/);
    await assert.rejects(withTransaction(async (tx) => { await add(tx, "three"); await add(tx, "tech"); }), /duplicate key/);
    assert.equal(await count("three"), 0);
    await withTransaction((tx) => add(tx, "three"));
    assert.equal(await count("three"), 1);
  });
});

describe("withTransaction on a PostgreSQL pool (stand-in)", () => {
  function fakePool(failOn = []) {
    const steps = [];
    const client = {
      query: async (text) => {
        steps.push(text);
        if (failOn.includes(text)) throw Error(text + " failed");
        return { rows: [{ text }] };
      },
      release: (error) => steps.push(error ? "release broken" : "release"),
    };
    return { steps, run: transactionsFor({ embedded: false, db: { connect: async () => client } }) };
  }

  it("commits on one connection and gives it back", async () => {
    const pool = fakePool();
    assert.deepEqual(await pool.run((tx) => tx("WORK")), [{ text: "WORK" }]);
    assert.deepEqual(pool.steps, ["BEGIN", "WORK", "COMMIT", "release"]);
  });

  it("rolls back when a step fails and gives the connection back", async () => {
    const pool = fakePool(["WORK"]);
    await assert.rejects(pool.run((tx) => tx("WORK")), /WORK failed/);
    assert.deepEqual(pool.steps, ["BEGIN", "WORK", "ROLLBACK", "release"]);
  });

  it("throws a broken connection away and reports the first error", async () => {
    const pool = fakePool(["WORK", "ROLLBACK"]);
    await assert.rejects(pool.run((tx) => tx("WORK")), /WORK failed/);
    assert.deepEqual(pool.steps, ["BEGIN", "WORK", "ROLLBACK", "release broken"]);
  });
});
