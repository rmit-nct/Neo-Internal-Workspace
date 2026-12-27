// Migration 009 on a database that already holds data at 008: everything stays, and the new tables take
// only the known templates and one signature.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

const TABLES = ["semester", "applications", "result_delivery", "app_user", "interview_slot", "interview_booking"];
const id = (n) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");

test("migration 009 keeps the data of a database at 008", async () => {
  if (process.env.DATABASE_URL || process.env.NODE_ENV === "production") throw Error("Local tests only.");
  const dir = await mkdtemp(path.join(tmpdir(), "niw-migration-009-"));
  process.env.NIW_LOCAL_DIR = dir;
  const { openDatabase } = await import("../store.mjs");
  const { migrate } = await import("../migrate.mjs");
  const read = async (db) => {
    const all = {};
    for (const table of TABLES) all[table] = (await db.query(`SELECT * FROM niw_private.${table}`)).rows;
    return all;
  };
  try {
    // Build a database that stopped at 008, with the same ledger that migrate.mjs writes.
    const old = await openDatabase();
    await old.db.exec("CREATE SCHEMA niw_private; CREATE TABLE niw_private.schema_migration (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())");
    const folder = new URL("../migrations/", import.meta.url);
    for (const name of (await readdir(folder)).sort().filter((file) => file < "009")) {
      const source = (await readFile(new URL(name, folder), "utf8")).replaceAll("\r\n", "\n");
      await old.db.exec(source);
      await old.db.query("INSERT INTO niw_private.schema_migration(name, checksum) VALUES ($1, $2)", [name, createHash("sha256").update(source).digest("hex")]);
    }
    await old.db.exec(`
      INSERT INTO niw_private.semester(id, starts, ends, opened, is_current) VALUES ('2027-A', '2027-01-04', '2027-01-10', true, true);
      INSERT INTO niw_private.app_user(id, email, role) VALUES ('${id(1)}', 's0000001@rmit.edu.vn', 'admin');
      INSERT INTO niw_private.applications(id, term, email, fields, cv) VALUES ('${id(2)}', '2027-A', 's0000002@rmit.edu.vn', '{"choice1": "hr"}', decode('abcd', 'hex'));
      INSERT INTO niw_private.result_delivery(application_id, round, outcome, sent_at) VALUES ('${id(2)}', 'cv', 'pass', now());
      INSERT INTO niw_private.interview_slot(id, term, starts_at, ends_at, room) VALUES ('${id(3)}', '2027-A', '2027-01-20T02:00:00Z', '2027-01-20T02:30:00Z', '1.1.1');
      INSERT INTO niw_private.interview_booking(application_id, slot_id, sent_version, sent_at) VALUES ('${id(2)}', '${id(3)}', 1, now());
    `);
    const earlier = await read(old.db);
    await old.close();

    assert.equal((await migrate())[0], "009_email_templates.sql");
    assert.deepEqual(await migrate(), []);

    const { db, close } = await openDatabase();
    try {
      assert.deepEqual(await read(db), earlier);
      const add = (key, subject = "S", message = "M") =>
        db.query("INSERT INTO niw_private.email_template(key, subject, message, updated_by) VALUES ($1, $2, $3, $4)", [key, subject, message, id(1)]);
      await add("accepted");
      await assert.rejects(add("accepted"), { code: "23505" });
      await assert.rejects(add("other"), { code: "23514" });
      await assert.rejects(add("cvPassed", "two\nlines"), { code: "23514" });
      const sign = () => db.query("INSERT INTO niw_private.email_signature(content) VALUES ('{}')");
      await sign();
      await assert.rejects(sign(), { code: "23505" });

      // Removing the account of the person who saved a template keeps the template.
      await db.query("DELETE FROM niw_private.app_user WHERE id=$1", [id(1)]);
      assert.equal((await db.query("SELECT updated_by FROM niw_private.email_template")).rows[0].updated_by, null);
    } finally {
      await close();
    }
  } finally {
    await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  }
});
