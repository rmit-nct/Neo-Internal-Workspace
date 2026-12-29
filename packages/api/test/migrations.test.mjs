import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

test("migrations adopt registration data and enforce shared identity and current semester", async () => {
  if (process.env.DATABASE_URL || process.env.NODE_ENV === "production") throw Error("Local tests only.");
  const dir = await mkdtemp(path.join(tmpdir(), "niw-migration-"));
  process.env.NIW_LOCAL_DIR = dir;
  const { openDatabase } = await import("../store.mjs");
  const { connect } = await import("../database.mjs");
  const { migrate } = await import("../migrate.mjs");
  try {
    await assert.rejects(connect(), /migrations pending/);
    const legacy = await openDatabase();
    try {
      await legacy.db.exec("CREATE SCHEMA niw_private");
      await legacy.db.exec(await readFile(new URL("../migrations/001_registration.sql", import.meta.url), "utf8"));
      await legacy.db.exec(`
        INSERT INTO niw_private.semester VALUES ('old', current_date, current_date, false);
        INSERT INTO niw_private.staff VALUES ('existing-reviewer','manager','hr');
        INSERT INTO niw_private.applications(id,term,email,fields,cv)
        VALUES ('00000000-0000-4000-8000-000000000001','old','s1234567@rmit.edu.vn','{"choice1":"hr"}',decode('abcd','hex'));
      `);
    } finally {
      await legacy.close();
    }
    const applied = await migrate();
    assert.ok(applied.includes("001_registration.sql"));
    assert.ok(applied.includes("002_identity_semester.sql"));
    assert.deepEqual(await migrate(), []);
    const { sql, close } = await connect();
    try {
      const [row] = await sql(`SELECT a.term, a.fields->>'choice1' AS choice, encode(a.cv,'hex') AS cv
        FROM niw_private.applications a JOIN niw_private.semester s ON a.term=s.id WHERE s.is_current`);
      assert.deepEqual(row, { term: "old", choice: "hr", cv: "abcd" });
      assert.deepEqual(await sql("SELECT name FROM niw_private.staff"), [{ name: "existing-reviewer" }]);
      const insertUser = (email, role, dept) => sql(
        "INSERT INTO niw_private.app_user(email, role, department_id) VALUES ($1,$2,$3)", [email, role, dept]);
      await insertUser("s0000001@rmit.edu.vn", "admin", null);
      await assert.rejects(insertUser("s0000001@rmit.edu.vn", "admin", null), { code: "23505" });
      await assert.rejects(insertUser("S0000002@rmit.edu.vn", "member", "hr"), { code: "23514" });
      await assert.rejects(insertUser("s0000002@rmit.edu.vn", "manager", null), { code: "23514" });
      await assert.rejects(insertUser("s0000002@rmit.edu.vn", "member", "unknown"), { code: "23503" });
      await assert.rejects(sql(`INSERT INTO niw_private.semester(id,starts,ends,opened,is_current)
        VALUES ('second',current_date,current_date,true,true)`), { code: "23505" });
    } finally {
      await close();
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
