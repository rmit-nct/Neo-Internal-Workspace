// Migration 008 on a database that already holds data at 007: everything stays, and the database itself
// refuses a second person in a slot, a second slot for a person, and deleting a booked slot.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

const TABLES = ["semester", "applications", "application_decision", "result_delivery", "app_user"];
const id = (n) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");

test("migration 008 keeps the data of a database at 007 and guards the bookings", async () => {
  if (process.env.DATABASE_URL || process.env.NODE_ENV === "production") throw Error("Local tests only.");
  const dir = await mkdtemp(path.join(tmpdir(), "niw-migration-008-"));
  process.env.NIW_LOCAL_DIR = dir;
  const { openDatabase } = await import("../store.mjs");
  const { migrate } = await import("../migrate.mjs");
  const read = async (db) => {
    const all = {};
    for (const table of TABLES) all[table] = (await db.query(`SELECT * FROM niw_private.${table}`)).rows;
    return all;
  };
  try {
    // Build a database that stopped at 007, with the same ledger that migrate.mjs writes.
    const old = await openDatabase();
    await old.db.exec("CREATE SCHEMA niw_private; CREATE TABLE niw_private.schema_migration (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())");
    const folder = new URL("../migrations/", import.meta.url);
    for (const name of (await readdir(folder)).sort().filter((file) => file < "008")) {
      const source = (await readFile(new URL(name, folder), "utf8")).replaceAll("\r\n", "\n");
      await old.db.exec(source);
      await old.db.query("INSERT INTO niw_private.schema_migration(name, checksum) VALUES ($1, $2)", [name, createHash("sha256").update(source).digest("hex")]);
    }
    await old.db.exec(`
      INSERT INTO niw_private.semester(id, starts, ends, opened, is_current, cv_result_at, booking_links, kickstart_at, first_meeting)
        VALUES ('2027-A', '2027-01-04', '2027-01-10', true, true, '2027-01-15T02:00:00Z', '{"tech": "https://example.org/t"}', '2027-03-01T11:00:00Z', '{"room": "1.1.1"}');
      INSERT INTO niw_private.app_user(id, email, role) VALUES ('${id(1)}', 's0000001@rmit.edu.vn', 'admin');
      INSERT INTO niw_private.applications(id, term, email, fields, cv) VALUES
        ('${id(2)}', '2027-A', 's0000002@rmit.edu.vn', '{"choice1": "hr"}', decode('abcd', 'hex')),
        ('${id(3)}', '2027-A', 's0000003@rmit.edu.vn', '{"choice1": "technology"}', decode('abcd', 'hex'));
      INSERT INTO niw_private.application_decision(application_id, round, department_id, status, decided_by, decided_by_role)
        VALUES ('${id(2)}', 'cv', 'hr', 'approved', '${id(1)}', 'admin');
      INSERT INTO niw_private.result_delivery(application_id, round, outcome, sent_at) VALUES ('${id(2)}', 'cv', 'pass', now());
    `);
    const earlier = await read(old.db);
    await old.close();

    assert.equal((await migrate())[0], "008_interview_slots.sql");
    assert.deepEqual(await migrate(), []);

    const { db, close } = await openDatabase();
    try {
      const later = await read(db);
      assert.deepEqual(later, { ...earlier, semester: [{ ...earlier.semester[0], slot_deadline_at: null }] });

      await db.exec(`
        INSERT INTO niw_private.interview_slot(id, term, starts_at, ends_at) VALUES
          ('${id(11)}', '2027-A', '2027-01-20T02:00:00Z', '2027-01-20T02:30:00Z'),
          ('${id(12)}', '2027-A', '2027-01-20T03:00:00Z', '2027-01-20T03:30:00Z');
        INSERT INTO niw_private.interview_booking(application_id, slot_id) VALUES ('${id(2)}', '${id(11)}')`);
      const book = (person, slot) =>
        db.query("INSERT INTO niw_private.interview_booking(application_id, slot_id) VALUES ($1, $2)", [person, slot]);
      await assert.rejects(book(id(3), id(11)), { code: "23505" }); // two people, one slot
      await assert.rejects(book(id(2), id(12)), { code: "23505" }); // one person, two slots
      await assert.rejects(db.query("DELETE FROM niw_private.interview_slot WHERE id=$1", [id(11)]), { code: "23503" });
      await assert.rejects(db.query("UPDATE niw_private.interview_slot SET ends_at=starts_at"), { code: "23514" });

      // Deleting the person removes the booking, and the slot stays and is free.
      await db.query("DELETE FROM niw_private.applications WHERE id=$1", [id(2)]);
      await book(id(3), id(11));
    } finally {
      await close();
    }
  } finally {
    await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  }
});
