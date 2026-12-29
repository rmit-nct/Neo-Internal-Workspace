import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { openDatabase } from "./store.mjs";

const directory = new URL("./migrations/", import.meta.url);
const files = (await readdir(directory)).filter(name => name.endsWith(".sql")).sort();
export const latestMigration = files.at(-1);

export async function migrate() {
  const { db, close, embedded } = await openDatabase();
  // A transaction and its advisory lock must stay on a single PostgreSQL connection.
  const client = embedded ? db : await db.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(1313429297)");
    const exec = sql => embedded ? client.exec(sql) : client.query(sql);
    await exec(`
      CREATE SCHEMA IF NOT EXISTS niw_private;
      REVOKE ALL ON SCHEMA niw_private FROM PUBLIC;
      CREATE TABLE IF NOT EXISTS niw_private.schema_migration (
        name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now()
      );
    `);
    const { rows } = await client.query("SELECT name, checksum FROM niw_private.schema_migration ORDER BY name");
    if (rows.some((row, i) => files[i] !== row.name)) throw Error("Migration history diverged from the checkout.");
    for (const [i, name] of files.entries()) {
      const source = (await readFile(new URL(name, directory), "utf8")).replaceAll("\r\n", "\n");
      const checksum = createHash("sha256").update(source).digest("hex");
      if (rows[i]) {
        if (rows[i].checksum !== checksum) throw Error("Applied migration changed: " + name);
        continue;
      }
      await exec(source);
      await client.query("INSERT INTO niw_private.schema_migration(name, checksum) VALUES ($1,$2)", [name, checksum]);
    }
    await client.query("COMMIT");
    return files.slice(rows.length);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    if (!embedded) client.release();
    await close();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const applied = await migrate();
  console.log(applied.length ? "Applied " + applied.join(", ") : "Database is current.");
}
