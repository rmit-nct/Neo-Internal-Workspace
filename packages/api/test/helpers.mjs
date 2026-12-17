// Shared set-up for the API tests. Runs the real Express app in-process against an isolated,
// throwaway local store (never `.niw-local/demo`), and creates applications through the real
// form flow: email code, then multipart upload. Synthetic data only.
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomInt } from "node:crypto";
import { inject } from "light-my-request";
import { PDFDocument } from "pdf-lib";

if (
  process.env.NODE_ENV === "production" ||
  process.env.DATABASE_URL ||
  process.env.RESEND_API_KEY
)
  throw Error("Use an isolated local test store.");

// NIW_SEED_DIR lets a seed script reuse this flow on a chosen local store; tests always use a throwaway one.
const dir = process.env.NIW_SEED_DIR ?? (await mkdtemp(path.join(tmpdir(), "niw-api-test-")));
process.env.API_ONLY = "1";
process.env.NIW_IN_PROCESS_TEST = "1";
process.env.NIW_LOCAL_DIR = dir;
const { migrate } = await import("../migrate.mjs");
const { seedDevelopment } = await import("../seed-dev.mjs");
await migrate();
await seedDevelopment();
const { app } = await import("../server.mjs");

const accounts = Object.fromEntries(
  (await readFile(path.join(dir, "test-accounts.txt"), "utf8"))
    .trim()
    .split("\n")
    .map((line) => line.split(" ")),
);

export const request = (method, route, body, headers = {}) =>
  inject(app, {
    method,
    url: "/api/phase1" + route,
    headers,
    payload: body,
  });

/** Basic-auth header for a seeded staff account such as "admin" or "tech-manager". */
export const as = (name) => ({
  authorization:
    "Basic " + Buffer.from(name + ":" + accounts[name]).toString("base64"),
});

const jsonHeaders = { "content-type": "application/json" };

/** Keep the semester open and covering today, so tests do not depend on the calendar. */
export async function openSemester() {
  const today = new Date();
  const day = (offset) =>
    new Date(today.getTime() + offset * 86400000).toISOString().slice(0, 10);
  const r = await request(
    "PUT",
    "/staff/semester",
    JSON.stringify({ starts: day(-30), ends: day(365), opened: true }),
    { ...as("admin"), ...jsonHeaders },
  );
  if (r.statusCode !== 200) throw Error("Could not open the semester: " + r.body);
}

export const sampleCv = async (label = "Synthetic applicant CV") => {
  const doc = await PDFDocument.create();
  doc.addPage().drawText("NCT staging | " + label);
  return Buffer.from(await doc.save());
};

/** Submit one synthetic application and return its id. `overrides` change the form fields. */
export async function createApplication(overrides = {}, cv) {
  const email = "s" + randomInt(1000000, 10000000) + "@rmit.edu.vn";
  const code = await (async () => {
    const r = await request(
      "POST",
      "/codes",
      JSON.stringify({ email }),
      jsonHeaders,
    );
    if (r.statusCode !== 202) throw Error("Code request failed: " + r.body);
    return readFile(path.join(dir, email + ".mail"), "utf8");
  })();
  const fields = {
    email,
    code,
    fullName: "Demo Minh An",
    dateOfBirth: "2006-03-14",
    phone: "0900000000",
    school: "SSET",
    major: "Computer Science",
    semester: "2",
    choice1: "technology",
    choice2: "",
    portfolioUrl: "",
    facebook: "",
    questions: "",
    motivation: "Build a club registration form.",
    expectations: "Learn team development.",
    consent: "yes",
    ...overrides,
  };
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  form.set(
    "cv",
    new Blob([cv ?? (await sampleCv())], { type: "application/pdf" }),
    "demo.pdf",
  );
  const encoded = new Request("http://localhost/", { method: "POST", body: form });
  const r = await request(
    "POST",
    "/applications",
    Buffer.from(await encoded.arrayBuffer()),
    { "content-type": encoded.headers.get("Content-Type") },
  );
  if (r.statusCode !== 201) throw Error("Submit failed: " + r.body.slice(0, 300));
  return { id: r.json().id, email, fields };
}

export const cleanup = () => process.env.NIW_SEED_DIR ? undefined : rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
