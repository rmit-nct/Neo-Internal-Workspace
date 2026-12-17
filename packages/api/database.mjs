import { mkdir, readFile, writeFile } from "node:fs/promises";
import { randomBytes, createHmac } from "node:crypto";
import path from "node:path";
import pg from "pg";
import { PGlite } from "@electric-sql/pglite";

export const live = process.env.NODE_ENV === "production";
export const localDir = path.resolve(
  process.env.NIW_LOCAL_DIR || ".niw-local/demo",
);
export async function connect() {
  if (
    live &&
    (!process.env.DATABASE_URL ||
      !process.env.RESEND_API_KEY ||
      !process.env.MAIL_FROM ||
      (process.env.APP_SECRET || "").length < 32)
  )
    throw Error(
      "Set staging DATABASE_URL, APP_SECRET (32+ characters), MAIL_FROM and RESEND_API_KEY.",
    );
  if (!live) await mkdir(localDir, { recursive: true });
  let secret = process.env.APP_SECRET;
  if (!secret) {
    const file = path.join(localDir, "secret");
    try {
      await writeFile(file, randomBytes(48).toString("hex"), {
        flag: "wx",
        mode: 0o600,
      });
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
    }
    secret = await readFile(file, "utf8");
  }
  const db = process.env.DATABASE_URL
    ? new pg.Pool({ connectionString: process.env.DATABASE_URL })
    : new PGlite(path.join(localDir, "pg"));
  const sql = async (q, p = []) => (await db.query(q, p)).rows;
  for (const q of [
    "CREATE SCHEMA IF NOT EXISTS niw_private",
    "REVOKE ALL ON SCHEMA niw_private FROM PUBLIC",
    "CREATE TABLE IF NOT EXISTS niw_private.semester (id text PRIMARY KEY, starts date NOT NULL, ends date NOT NULL, opened boolean NOT NULL, CHECK(starts<=ends))",
    "INSERT INTO niw_private.semester VALUES ('2026-C','2026-10-01','2027-01-31',true) ON CONFLICT DO NOTHING",
    "CREATE TABLE IF NOT EXISTS niw_private.staff (name text PRIMARY KEY,role text NOT NULL,dept text)",
    "CREATE TABLE IF NOT EXISTS niw_private.codes (email text PRIMARY KEY, digest text NOT NULL, expires timestamptz NOT NULL, tries int NOT NULL, sent timestamptz NOT NULL)",
    "CREATE TABLE IF NOT EXISTS niw_private.applications (id uuid PRIMARY KEY,term text REFERENCES niw_private.semester, email text NOT NULL,fields jsonb NOT NULL,cv bytea NOT NULL,verified timestamptz NOT NULL DEFAULT now(), UNIQUE(term,email))",
  ])
    await sql(q);
  const accounts = [
    ["admin", "admin", null],
    ...["tech", "hr", "marcom"].flatMap((d) => [
      [d + "-manager", "manager", d],
      [d + "-member", "member", d],
    ]),
  ];
  const sign = (purpose, value) =>
    createHmac("sha256", secret)
      .update(purpose + "\0" + value)
      .digest("hex");
  for (const account of accounts)
    await sql(
      "INSERT INTO niw_private.staff VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",
      account,
    );
  if (!live)
    await writeFile(
      path.join(localDir, "test-accounts.txt"),
      accounts
        .map(([name]) => name + " " + sign("staff", name).slice(0, 32))
        .join("\n"),
      { mode: 0o600 },
    );
  return { sql, sign };
}
