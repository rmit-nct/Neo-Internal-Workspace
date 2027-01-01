import assert from "node:assert/strict";
import { after, test } from "node:test";
import { sql } from "./admin-desk.mjs";
import { cleanup, fixture, request } from "./helpers.mjs";

after(cleanup);
test("only the trusted caller can read bounds for a matching active session", async () => {
  await request("GET", "/semester");
  const subject = fixture.users.admin.id;
  const [{ id }] = await sql("SELECT id FROM auth.sessions WHERE user_id=$1", [subject]);
  await sql("ALTER TABLE auth.sessions ENABLE ROW LEVEL SECURITY");
  await sql("CREATE ROLE runtime_probe");
  await sql("GRANT USAGE ON SCHEMA niw_private TO runtime_probe");
  const bounds = (user) => sql("SELECT * FROM niw_private.session_bounds($1,$2)", [user, id]);
  await sql("SET ROLE runtime_probe");
  try {
    await assert.rejects(bounds(subject), { code: "42501" });
    await sql("RESET ROLE");
    await sql("GRANT EXECUTE ON FUNCTION niw_private.session_bounds(uuid,uuid) TO runtime_probe");
    await sql("SET ROLE runtime_probe");
    await assert.rejects(sql("SELECT id FROM auth.sessions"), { code: "42501" });
    assert.equal((await bounds(subject)).length, 1);
    assert.deepEqual(await bounds(fixture.users["tech-member"].id), []);
  } finally {
    await sql("RESET ROLE");
  }
});
