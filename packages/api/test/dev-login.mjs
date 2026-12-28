// Try the app by hand without Supabase: node packages/api/test/dev-login.mjs
// Synthetic accounts, sign-in codes printed here, and a new empty database on every run. Never for staging.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

if (process.env.NODE_ENV === "production" || process.env.DATABASE_URL || process.env.RESEND_API_KEY)
  throw Error("dev-login only runs on a throwaway local database.");

const dir = await mkdtemp(path.join(tmpdir(), "niw-dev-login-"));
process.env.NIW_LOCAL_DIR = dir;
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, async () => {
    await rm(dir, { recursive: true, force: true });
    process.exit(0);
  });

const { migrate } = await import("../migrate.mjs");
const { seedDevelopment } = await import("../seed-dev.mjs");
await migrate();
await seedDevelopment();
const { prepareAuthFixture } = await import("./auth-fixture.mjs");
const { users, codes } = await prepareAuthFixture();

// The fixture forgets an account once it signs out. Skip that here, so you can switch accounts and come back.
const fixtureFetch = globalThis.fetch;
globalThis.fetch = async (url, options) =>
  String(url).startsWith(process.env.SUPABASE_URL + "/auth/v1/logout")
    ? new Response(null, { status: 204 })
    : fixtureFetch(url, options);

// Where a real run sends an email, print the code.
const keep = codes.set.bind(codes);
codes.set = (email, code) => {
  console.log(`\nSign-in code for ${email}: ${code}\n`);
  return keep(email, code);
};

await import("../server.mjs");
console.log(`\nOpen http://localhost:${process.env.PORT || 3000}/admin/members and sign in with one of these:`);
for (const name of ["admin", "tech-manager", "hr-manager", "tech-member"])
  console.log(`  ${name.padEnd(13)} ${users[name].email}`);
console.log("Press Ctrl + C to stop. All data from this run is then deleted.\n");
