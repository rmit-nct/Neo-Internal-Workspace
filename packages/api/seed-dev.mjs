import { pathToFileURL } from "node:url";
import { connect, live } from "./database.mjs";

export async function seedDevelopment() {
  if (live || process.env.DATABASE_URL) throw Error("Development fixtures require a local PGlite database.");
  const { sql, close } = await connect();
  try {
    await sql("BEGIN");
    // Only an empty database receives a sample semester. Preserve all existing settings.
    await sql(`INSERT INTO niw_private.semester(id, starts, ends, opened, is_current)
      SELECT 'local-dev', current_date, current_date + 90, true, true
      WHERE NOT EXISTS (SELECT 1 FROM niw_private.semester)`);
    await sql("COMMIT");
  } finally {
    await close();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await seedDevelopment();
  console.log("Local development fixtures ready.");
}
