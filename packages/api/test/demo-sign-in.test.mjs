// The demo sign-in, with the server started the way `bun run dev` starts it. No Supabase stand-in is set up here.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { inject } from "light-my-request";
import { demoAllowed } from "../src/config/demo.mjs";

const dir = await mkdtemp(path.join(tmpdir(), "niw-api-test-"));
for (const name of ["DATABASE_URL", "SUPABASE_URL", "RESEND_API_KEY", "RENDER"]) delete process.env[name];
Object.assign(process.env, { API_ONLY: "1", NIW_IN_PROCESS_TEST: "1", NIW_LOCAL_DIR: dir });
process.argv.push("--demo");
await (await import("../migrate.mjs")).migrate();
await (await import("../seed-dev.mjs")).seedDevelopment();
const { app } = await import("../server.mjs");
after(() => rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {}));

const call = (method, route, { body, headers } = {}) =>
  inject(app, {
    method, url: "/api/phase1" + route,
    headers: { host: "localhost:3000", ...(body && { "content-type": "application/json" }), ...headers },
    payload: body && JSON.stringify(body),
  });
const signIn = async (as) => {
  const answer = await call("POST", "/auth/demo", { body: { as } });
  assert.equal(answer.statusCode, 204, answer.body);
  return { cookie: String(answer.headers["set-cookie"]).split(";")[0] };
};

test("the demo is off as soon as anything real is set, or without --demo", () => {
  const argv = ["node", "server.mjs", "--demo"];
  assert.equal(demoAllowed({}, argv), true);
  assert.equal(demoAllowed({ DATABASE_URL: "", SUPABASE_URL: "" }, argv), true, "blank lines of .env.example");
  assert.equal(demoAllowed({}, ["node", "server.mjs"]), false);
  for (const env of [{ DATABASE_URL: "x" }, { SUPABASE_URL: "x" }, { RESEND_API_KEY: "x" }, { RENDER: "true" }, { NODE_ENV: "production" }])
    assert.equal(demoAllowed(env, argv), false, JSON.stringify(env));
});

test("nobody is signed in until a role is chosen, and signing out ends it", async () => {
  assert.equal((await call("GET", "/staff/me")).statusCode, 401);
  assert.deepEqual((await call("GET", "/sign-in-options")).json(), { demo: ["admin", "tech", "hr", "marcom"] });
  const headers = await signIn("admin");
  const me = (await call("GET", "/staff/me", { headers })).json();
  assert.deepEqual([me.role, me.dept], ["admin", null]);
  const out = await call("POST", "/auth/logout", { body: {}, headers });
  assert.equal(out.statusCode, 204);
  assert.match(String(out.headers["set-cookie"]), /niw_demo=;.*Expires=Thu, 01 Jan 1970/);
});

test("the role rules still apply: a head cannot open what only Admin may", async () => {
  const [admin, tech] = [await signIn("admin"), await signIn("tech")];
  assert.equal((await call("GET", "/staff/overview", { headers: admin })).statusCode, 200);
  assert.equal((await call("GET", "/staff/overview", { headers: tech })).statusCode, 403);
  const me = (await call("GET", "/staff/me", { headers: tech })).json();
  assert.deepEqual([me.role, me.dept], ["manager", "tech"]);
});

test("unknown roles, other websites and other host names are refused", async () => {
  for (const as of ["member", "constructor", "", null, 1])
    assert.equal((await call("POST", "/auth/demo", { body: { as } })).statusCode, 400, String(as));
  assert.equal((await call("GET", "/staff/me", { headers: { cookie: "niw_demo=constructor" } })).statusCode, 401);
  assert.equal((await call("POST", "/auth/demo", { body: { as: "admin" }, headers: { "sec-fetch-site": "cross-site" } })).statusCode, 403);
  const headers = { ...(await signIn("admin")), host: "demo.example.org" };
  assert.equal((await call("GET", "/staff/me", { headers })).statusCode, 403);
  assert.equal((await call("POST", "/auth/demo", { body: { as: "admin" }, headers })).statusCode, 403);
});
