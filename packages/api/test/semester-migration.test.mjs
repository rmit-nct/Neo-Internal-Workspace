// Migration 007 on a database that already holds data at 006: everything stays, the new columns are empty.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

const TABLES = ["semester", "applications", "application_decision", "result_delivery", "app_user", "codes"];

test("migration 007 keeps the data of a database at 006", async () => {
  if (process.env.DATABASE_URL || process.env.NODE_ENV === "production") throw Error("Local tests only.");
  const dir = await mkdtemp(path.join(tmpdir(), "niw-migration-007-"));
  process.env.NIW_LOCAL_DIR = dir;
  const { openDatabase } = await import("../store.mjs");
  const { migrate } = await import("../migrate.mjs");
  const read = async (db) => {
    const all = {};
    for (const table of TABLES) all[table] = (await db.query(`SELECT * FROM niw_private.${table}`)).rows;
    return all;
  };
  try {
    // Build a database that stopped at 006, with the same ledger that migrate.mjs writes.
    const old = await openDatabase();
    await old.db.exec("CREATE SCHEMA niw_private; CREATE TABLE niw_private.schema_migration (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())");
    const folder = new URL("../migrations/", import.meta.url);
    for (const name of (await readdir(folder)).sort().filter((file) => file < "007")) {
      const source = (await readFile(new URL(name, folder), "utf8")).replaceAll("\r\n", "\n");
      await old.db.exec(source);
      await old.db.query("INSERT INTO niw_private.schema_migration(name, checksum) VALUES ($1, $2)", [name, createHash("sha256").update(source).digest("hex")]);
    }
    await old.db.exec(`
      INSERT INTO niw_private.semester(id, starts, ends, opened, is_current, semester_start, cv_result_at, booking_links)
        VALUES ('2027-A', '2027-01-04', '2027-01-10', true, true, '2027-02-22', '2027-01-15T02:00:00Z', '{"tech": "https://example.org/t"}');
      INSERT INTO niw_private.app_user(id, email, role) VALUES ('00000000-0000-4000-8000-000000000001', 's0000001@rmit.edu.vn', 'admin');
      INSERT INTO niw_private.applications(id, term, email, fields, cv)
        VALUES ('00000000-0000-4000-8000-000000000002', '2027-A', 's0000002@rmit.edu.vn', '{"choice1": "hr"}', decode('abcd', 'hex'));
      INSERT INTO niw_private.application_decision(application_id, round, department_id, status, note, decided_by, decided_by_role)
        VALUES ('00000000-0000-4000-8000-000000000002', 'cv', 'hr', 'rejected', 'A note', '00000000-0000-4000-8000-000000000001', 'admin');
      INSERT INTO niw_private.result_delivery(application_id, round, outcome) VALUES ('00000000-0000-4000-8000-000000000002', 'cv', 'reject');
      INSERT INTO niw_private.codes VALUES ('s0000003@rmit.edu.vn', 'digest', now(), 5, now());
    `);
    const earlier = await read(old.db);
    await old.close();

    assert.equal((await migrate())[0], "007_semester_settings.sql");
    assert.deepEqual(await migrate(), []);

    const now = await openDatabase();
    const later = await read(now.db);
    await now.close();
    const added = { kickstart_at: null, midterm_showcase_at: null, demo_day_at: null, first_meeting: {}, slot_deadline_at: null };
    assert.deepEqual(later, { ...earlier, semester: [{ ...earlier.semester[0], ...added }] });
  } finally {
    await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  }
});
