// With the normal sign-in, the demo sign-in does not exist, even when the server is started with --demo.
import test, { after } from "node:test";
import assert from "node:assert/strict";
process.argv.push("--demo");
const { request, as, cleanup } = await import("./helpers.mjs"); // sets SUPABASE_URL
after(cleanup);

test("no demo roles, no demo route, and the demo cookie opens nothing", async () => {
  assert.deepEqual((await request("GET", "/sign-in-options")).json(), { demo: [] });
  const attempt = await request("POST", "/auth/demo", JSON.stringify({ as: "admin" }), { "content-type": "application/json" });
  assert.equal(attempt.statusCode, 404);
  assert.equal((await request("GET", "/staff/me", null, { cookie: "niw_demo=admin" })).statusCode, 401);
  assert.equal((await request("GET", "/staff/me", null, as("admin"))).statusCode, 200);
});
