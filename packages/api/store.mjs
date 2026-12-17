import { mkdir } from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import { PGlite } from "@electric-sql/pglite";

export const live = process.env.NODE_ENV === "production";
export const localDir = path.resolve(
  process.env.NIW_LOCAL_DIR || ".niw-local/demo",
);
export async function openDatabase() {
  if (process.env.DATABASE_URL) {
    const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
    return { db, embedded: false, close: () => db.end() };
  }
  if (live) throw Error("Set DATABASE_URL for staging.");
  await mkdir(localDir, { recursive: true });
  const db = new PGlite(path.join(localDir, "pg"));
  return { db, embedded: true, close: () => db.close() };
}
