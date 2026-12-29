// Exercises the actual Express handlers with a complete multipart request and a local test inbox.
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { randomInt } from "node:crypto";
import { inject } from "light-my-request";
import { PDFDocument } from "pdf-lib";

if (
  process.env.NODE_ENV === "production" ||
  process.env.DATABASE_URL ||
  process.env.RESEND_API_KEY
)
  throw Error("Use an isolated local test store.");
process.env.APPLICANT_MAIL_PROVIDER = "file";
process.env.NIW_ENV = "development";
process.env.API_ONLY = "1";
process.env.NIW_IN_PROCESS_TEST = "1";
process.env.NIW_LOCAL_DIR = await mkdtemp(path.join(tmpdir(), "niw-verify-"));
const { migrate } = await import("./migrate.mjs");
const { seedDevelopment } = await import("./seed-dev.mjs");
await migrate();
await seedDevelopment();
const { prepareAuthFixture } = await import("./test/auth-fixture.mjs");
const fixture = await prepareAuthFixture();
const { app } = await import("./server.mjs");
const req = (method, route, body, extra = {}) =>
  inject(app, {
    method,
    url: "/api/phase1" + route,
    headers: extra,
    payload: body,
  });
const auth = fixture.as;
const json = { "content-type": "application/json" };
const doc = await PDFDocument.create();
doc.addPage().drawText("NCT staging | Synthetic applicant CV");
const cv = Buffer.from(await doc.save());
const email = "s" + randomInt(1000000, 10000000) + "@rmit.edu.vn";
const fields = {
  email,
  fullName: "Demo Minh An",
  dateOfBirth: "2006-03-14",
  phone: "0900000000",
  school: "SSET",
  major: "Computer Science",
  semester: "2",
  choice1: "technology",
  choice2: "graphicDesigner",
  portfolioUrl: "https://example.org/demo-portfolio",
  facebook: "https://www.facebook.com/niw.synthetic",
  questions: "When does onboarding begin?",
  motivation: "Build a club registration form.",
  expectations: "Learn team development.",
  consent: "yes",
};
async function submit(overrides = {}, pdf = cv, name = "demo.pdf") {
  const form = new FormData();
  for (const [k, v] of Object.entries({ ...fields, ...overrides }))
    form.set(k, v);
  form.set("cv", new Blob([pdf], { type: "application/pdf" }), name);
  const request = new Request("http://localhost/", {
    method: "POST",
    body: form,
  });
  return req(
    "POST",
    "/applications",
    Buffer.from(await request.arrayBuffer()),
    { "content-type": request.headers.get("Content-Type") },
  );
}
function check(r, expected) {
  assert.equal(r.statusCode, expected, r.body.slice(0, 350));
  return r;
}
check(await req("GET", "/health"), 200);
for (const name of Object.keys(fixture.users).slice(0,7))
  check(await req("GET", "/staff/me", null, auth(name)), 200);
const term = check(await req("GET", "/semester"), 200).json();
const update = (opened, user) =>
  req(
    "PUT",
    "/staff/semester",
    JSON.stringify({ starts: term.starts, ends: term.ends, opened }),
    { ...auth(user), ...json },
  );
const changeWindow = (opens_at, closes_at) => req("PUT", "/staff/semester",
  JSON.stringify({ starts: term.starts, ends: term.ends, opened: true, opens_at, closes_at }), { ...auth("admin"), ...json });
const at = delta => new Date(Date.now() + delta).toISOString();
for (const [start, end] of [[60000,120000],[-120000,-60000]]) {
  assert.equal(check(await changeWindow(at(start),at(end)),200).json().accepting,false);
  check(await req("POST","/codes",JSON.stringify({ email, botToken:"fixture-proof" }),json),409);
}
check(await changeWindow(at(60000),at(-60000)),400);
assert.equal(check(await changeWindow(null,null),200).json().accepting,true);
check(await update(false, "tech-manager"), 403);
check(await update(false, "admin"), 200);
try {
  check(await req("POST", "/codes", JSON.stringify({ email, botToken: "fixture-proof" }), json), 409);
} finally {
  check(await update(true, "admin"), 200);
}
check(
  await req(
    "POST",
    "/codes",
    JSON.stringify({ email: "tester@example.org" }),
    json,
  ),
  400,
);
check(await req("POST", "/codes", JSON.stringify({ email, botToken: "invalid" }), json), 400);
check(await req("POST", "/codes", JSON.stringify({ email, botToken: "fixture-proof" }), json), 202);
fields.code = await readFile(
  path.join(process.env.NIW_LOCAL_DIR, email + ".mail"),
  "utf8",
);
check(await submit({ facebook: "" }), 400);
check(await submit({ facebook: "https://example.org/profile" }), 400);
check(await submit({ questions: "   " }), 400);
check(await submit({ portfolioUrl: "" }), 400);
check(await submit({ consent: "no" }), 400);
check(await submit({}, Buffer.from("fake file"), "wrong.docx"), 400);
check(await submit({}, Buffer.from("not a PDF"), "resume.pdf"), 400);
check(await submit({}, Buffer.alloc(10 * 1024 * 1024 + 1)), 413);
check(
  await submit({ code: fields.code === "000000" ? "111111" : "000000" }),
  401,
);
const maxSizeCv = Buffer.alloc(10 * 1024 * 1024, 0x20);
cv.copy(maxSizeCv);
const simultaneous = await Promise.all([submit({}, maxSizeCv), submit({}, maxSizeCv)]);
const result = check(simultaneous.find(r => r.statusCode === 201), 201).json();
assert.equal(simultaneous.filter(r => r.statusCode === 201).length, 1);
assert.ok(simultaneous.some(r => [401,409].includes(r.statusCode)));
check(await submit(), 401);
const detail = "/staff/applications/" + result.id;
check(await req("PUT", detail + "/spam", null, auth("hr-manager")), 404);
check(await req("PUT", detail + "/spam", null, auth("tech-member")), 403);
check(await req("PUT", detail + "/spam", null, auth("marcom-manager")), 200);
const saved = check(await req("GET", detail, null, auth("admin")), 200).json();
assert.equal(saved.spam, true);
assert.equal(saved.email, email);
assert.equal(saved.fields.facebook, fields.facebook);
assert.equal(saved.fields.questions, fields.questions);
for (const who of ["admin", "tech-manager", "marcom-manager"])
  assert.deepEqual(
    check(await req("GET", detail + "/cv", null, auth(who)), 200).rawPayload,
    maxSizeCv,
  );
check(await req("GET", detail + "/cv"), 401);
check(await req("GET", detail + "/cv", null, auth("hr-manager")), 404);
check(await req("GET", detail + "/cv", null, auth("tech-member")), 403);
let last;
for (let i=0; i<26; i++) last = await req("POST","/codes",JSON.stringify({email}),json);
check(last,429);
console.log(
  "PASS: seven seeded accounts, semester controls, student email challenge, form and upload validation, OTP replay rejection, application persistence and role-scoped private CV. Local test inbox only.",
);
await rm(process.env.NIW_LOCAL_DIR, { recursive: true, force: true, maxRetries: 3 });
