// Shortcuts for the Admin tests (semester settings, overview, retention): real HTTP through helpers.mjs,
// plus `sql` for what no address can do, such as moving registration into the past.
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { as, request } from "./helpers.mjs";
import { dayOf } from "../src/shared/vietnam-time.mjs";

// PGlite allows one connection and the app keeps it to itself. So remember the one the app used last.
let connection;
const query = PGlite.prototype.query;
PGlite.prototype.query = function (...args) {
  connection = this;
  return query.apply(this, args);
};
/** Use it after the first request, for example after openSemester(). */
export const sql = async (text, params = []) => (await query.call(connection, text, params)).rows;

process.env.CRON_SECRET = "a".repeat(40);
const json = { "content-type": "application/json" };

/** One request. `who` is an account of auth-fixture.mjs, or null for no session. */
export const call = (method, route, who, body) =>
  request(method, route, body === undefined ? undefined : JSON.stringify(body), { ...(who && as(who)), ...json });

export const patchSemester = (body, who = "admin") => call("PATCH", "/staff/semester", who, body);
export const getSemester = async () => (await call("GET", "/staff/semester", "admin")).json();

/** This change of the semester is refused with this message, and nothing was saved. */
export async function refused(body, message, status = 400) {
  const saved = () => sql("SELECT * FROM niw_private.semester"); // not over HTTP: a test file has 200 staff requests
  const earlier = await saved();
  const r = await patchSemester(body);
  assert.equal(r.statusCode, status, JSON.stringify(body) + " " + r.body);
  assert.match(r.json().error, message);
  assert.deepEqual(await saved(), earlier);
}

export async function decide(id, round, department, status) {
  const r = await call("PUT", `/staff/applications/${id}/decisions/${round}/${department}`, "admin", { status });
  if (r.statusCode !== 200) throw Error("Could not decide: " + r.body);
}

/** Runs the job. The CV round needs a deadline and a slot, so a test that has none gets them for this run only. */
export async function release(round) {
  const [semester] = await sql("SELECT id FROM niw_private.semester WHERE is_current AND slot_deadline_at IS NULL");
  const id = semester?.id;
  let slot;
  if (id && round === "cv") {
    await sql("UPDATE niw_private.semester SET slot_deadline_at=now() + interval '1 day' WHERE id=$1", [id]);
    [slot] = await sql(
      `INSERT INTO niw_private.interview_slot(term, starts_at, ends_at)
       VALUES ($1, now() + interval '5 days', now() + interval '5 days 30 minutes') RETURNING id`,
      [id],
    );
  }
  const r = await request("POST", "/jobs/release-results", JSON.stringify({ round }), { ...json, "x-cron-secret": process.env.CRON_SECRET });
  if (slot) {
    await sql("DELETE FROM niw_private.interview_slot WHERE id=$1", [slot.id]);
    await sql("UPDATE niw_private.semester SET slot_deadline_at=NULL WHERE id=$1", [id]);
  }
  return r.json().results[0];
}

/** A Vietnam calendar day, such as day(-1) for yesterday. */
export const day = (offset) => dayOf(new Date(Date.now() + offset * 86400_000));
export const hours = (offset) => new Date(Date.now() + offset * 3600_000).toISOString();

/** Registration ended two days ago, and both result dates have passed. */
export const endRegistration = () =>
  sql(
    `UPDATE niw_private.semester SET starts=$1, ends=$2, cv_result_at=now() - interval '10 minutes',
            interview_result_at=now() - interval '5 minutes'
      WHERE is_current`,
    [day(-10), day(-2)],
  );
