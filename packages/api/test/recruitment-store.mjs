// Set-up for tests that call the recruitment services directly, without HTTP. Uses its own throwaway
// PGlite database. Synthetic data only, and `send` is always replaced, so no email leaves the test.
import { randomInt, randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

if (process.env.NODE_ENV === "production" || process.env.DATABASE_URL || process.env.RESEND_API_KEY)
  throw Error("Use an isolated local test store.");

const dir = await mkdtemp(path.join(tmpdir(), "niw-api-store-"));
process.env.NIW_LOCAL_DIR = dir;
const { migrate } = await import("../migrate.mjs");
const { seedDevelopment } = await import("../seed-dev.mjs");
await migrate();
await seedDevelopment();
const { connect } = await import("../src/config/database.mjs");
const { sql, withTransaction, close } = await connect();

export { sql, withTransaction };
export const context = { sql, withTransaction, depts: { technology: "tech", hr: "hr", contentWriter: "marcom" } };

const studentEmail = () => "s" + randomInt(1000000, 10000000) + "@rmit.edu.vn";

async function addStaff(role, dept) {
  const [row] = await sql(
    "INSERT INTO niw_private.app_user(email, role, department_id) VALUES ($1, $2, $3) RETURNING id",
    [studentEmail(), role, dept],
  );
  return { id: row.id, role, dept };
}
export const admin = await addStaff("admin", null);
export const techManager = await addStaff("manager", "tech");

/** Remove all applications (their decisions and deliveries go with them) and open both result dates. */
export async function reset() {
  await sql("DELETE FROM niw_private.applications");
  await sql(
    `UPDATE niw_private.semester SET cv_result_at = now() - interval '2 hours', interview_result_at = now() - interval '1 hour',
            booking_links = '{"tech": "https://example.org/t", "hr": "https://example.org/h"}' WHERE is_current`,
  );
}

export async function addApplication(choice1, choice2 = null) {
  const id = randomUUID();
  await sql(
    `INSERT INTO niw_private.applications(id, term, email, fields, cv)
     SELECT $1, id, $2, $3::jsonb, '\\x00' FROM niw_private.semester WHERE is_current`,
    [id, studentEmail(), JSON.stringify({ fullName: "Demo Minh An", choice1, choice2 })],
  );
  return id;
}

/**
 * A context in which someone else acts at the worst moment: right after the first query that matches
 * `pattern`, `action` starts and gets a short time to finish. If it has to wait for a transaction, the
 * code under test goes on and `action` finishes later. Await `other()` for its outcome.
 */
export function interrupted(pattern, action) {
  let other;
  const wrap = (query) => async (text, params) => {
    const rows = await query(text, params);
    if (!other && pattern.test(text)) {
      other = action().then((value) => ({ value }), (error) => ({ error }));
      await Promise.race([other, new Promise((resolve) => setTimeout(resolve, 300))]);
    }
    return rows;
  };
  return {
    context: { ...context, sql: wrap(sql), withTransaction: (fn) => withTransaction((tx) => fn(wrap(tx))) },
    other: () => other,
  };
}

export async function cleanup() {
  await close();
  await rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
}
