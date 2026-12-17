import { writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { connect, live, localDir } from "./database.mjs";

export async function seedDevelopment() {
  if (live || process.env.DATABASE_URL) throw Error("Development fixtures require a local PGlite database.");
  const { sql, sign, close } = await connect();
  const accounts = [
    ["admin", "admin", null],
    ...["tech", "hr", "marcom"].flatMap(dept =>
      ["manager", "member"].map(role => [dept + "-" + role, role, dept])),
  ];
  try {
    await sql("BEGIN");
    // Only an empty database receives a sample semester. Preserve all existing settings.
    await sql(`INSERT INTO niw_private.semester(id, starts, ends, opened, is_current)
      SELECT 'local-dev', current_date, current_date + 90, true, true
      WHERE NOT EXISTS (SELECT 1 FROM niw_private.semester)`);
    for (const account of accounts) {
      await sql("INSERT INTO niw_private.staff(name,role,dept) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING", account);
    }
    await sql("COMMIT");
    await writeFile(path.join(localDir, "test-accounts.txt"),
      accounts.map(([name]) => name + " " + sign("staff", name).slice(0, 32)).join("\n"),
      { mode: 0o600 });
  } finally {
    await close();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await seedDevelopment();
  console.log("Local development fixtures ready.");
}
