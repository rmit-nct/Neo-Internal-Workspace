// Decides whether the demo sign-in (choose a role, no email, no code) may run.
// `bun run dev` asks for it with --demo. It then runs only while the app has nothing real to protect: as soon as a
// database, a Supabase project or an email key is set, or the app runs on a server, the normal sign-in is used again.

const REAL_SETTINGS = ["DATABASE_URL", "SUPABASE_URL", "RESEND_API_KEY", "RENDER"];

export function demoAllowed(env = process.env, argv = process.argv) {
  return argv.includes("--demo") && env.NODE_ENV !== "production" && REAL_SETTINGS.every((name) => !env[name]);
}
