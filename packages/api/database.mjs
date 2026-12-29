import { mkdir, readFile, writeFile } from "node:fs/promises";
import { randomBytes, createHmac } from "node:crypto";
import path from "node:path";
import { openDatabase, live, localDir } from "./store.mjs";
import { latestMigration } from "./migrate.mjs";

export { live, localDir };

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
  const { db, close } = await openDatabase();
  const sql = async (query, params = []) => (await db.query(query, params)).rows;
  try {
    const [state] = await sql("SELECT to_regclass('niw_private.schema_migration') AS ledger");
    if (!state.ledger || !(await sql("SELECT 1 FROM niw_private.schema_migration WHERE name=$1", [latestMigration])).length)
      throw Error("Database migrations pending. Run bun run db:migrate before startup.");
    const sign = await loadSigner();
    return { sql, sign, close };
  } catch (error) {
    await close();
    throw error;
  }
}

async function loadSigner() {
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
  return (purpose, value) =>
    createHmac("sha256", secret).update(purpose + "\0" + value).digest("hex");
}
