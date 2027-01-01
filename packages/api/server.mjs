import { authRoutes } from "./auth.mjs";
import express from "express";
import multer from "multer";
import { rateLimit } from "express-rate-limit";
import { PDFDocument } from "pdf-lib";
import {
  randomInt,
  randomUUID,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { connect, live, localDir } from "./database.mjs";
import { recruitmentRoutes, visibleScope } from "./recruitment.mjs";
import { rosterRoutes } from "./roster.mjs";
import { projectRoutes } from "./projects.mjs";
import { workshopRoutes } from "./workshops.mjs";
import { taskRoutes } from "./tasks.mjs";

const { sql, sign } = await connect();
export const app = express();
app.disable("x-powered-by");
if (process.env.RENDER === "true") app.set("trust proxy", 1);
const api = express.Router();
app.use("/api/phase1", api);
api.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
api.use(express.json({ limit: "16kb" }));
const limiter = (limit) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many requests. Try again later." },
  });
const reject = (message, status = 400) => {
  throw Object.assign(Error(message), { status });
};
const equal = (a, b) =>
  timingSafeEqual(
    ...[a, b].map((v) => createHash("sha256").update(String(v)).digest()),
  );
const emailOf = (s) => {
  const value = String(s ?? "")
    .trim()
    .toLowerCase();
  if (!/^s\d{7}@rmit\.edu\.vn$/.test(value))
    reject("Enter your RMIT student email.");
  return value;
};
const depts = {
  technology: "tech",
  hr: "hr",
  contentWriter: "marcom",
  contentCreator: "marcom",
  graphicDesigner: "marcom",
  videoEditor: "marcom",
};
const semester = async () =>
  (
    await sql(
      "SELECT id, starts::text, ends::text, opened, opens_at, closes_at, accepting FROM niw_private.registration_window",
    )
  )[0] ?? { id: null, starts: null, ends: null, opened: false, accepting: false };
api.get("/health", async (req, res) => {
  await sql("SELECT 1");
  res.json({ ok: true });
});
api.get("/semester", async (req, res) => res.json(await semester()));
api.post("/codes", limiter(25), async (req, res) => {
  const email = emailOf(req.body?.email);
  if (!(await semester()).accepting) reject("Registration is closed.", 409);
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) reject("Bot verification is unavailable.", 503);
  const token = req.body?.botToken;
  if (typeof token !== "string" || !token || token.length > 2048)
    reject("Complete the bot check.", 400);
  let proof;
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw Error();
    proof = await response.json();
  } catch { reject("Bot verification is unavailable.", 503); }
  if (proof?.success !== true || proof.action !== "registration") reject("Repeat the bot check.", 400);
  const code = String(randomInt(0, 1000000)).padStart(6, "0");
  const digest = sign("otp", email + code);
  const rows = await sql(
    `INSERT INTO niw_private.codes AS c VALUES ($1,$2,now()+interval '10 minutes',5,now())
    ON CONFLICT(email) DO UPDATE SET digest=excluded.digest,expires=excluded.expires,tries=5,sent=now()
    WHERE c.sent<now()-interval '60 seconds' RETURNING email`,
    [email, digest],
  );
  if (!rows.length)
    reject("Wait one minute before requesting another code.", 429);
  try {
    if (process.env.RESEND_API_KEY) {
      const sent = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + process.env.RESEND_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.MAIL_FROM,
          to: email,
          subject: "Your NCT application verification code",
          text: "Your code is " + code + ". It expires in 10 minutes.",
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!sent.ok) throw Error("Mail rejected");
    } else if (!live)
      await writeFile(path.join(localDir, email + ".mail"), code, {
        mode: 0o600,
      });
    else throw Error("Email unavailable");
  } catch {
    await sql("DELETE FROM niw_private.codes WHERE email=$1 AND digest=$2", [
      email,
      digest,
    ]);
    reject("Could not send the verification email. Try again.", 503);
  }
  res.sendStatus(202);
});
const maxCvBytes = 10 * 1024 * 1024;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 1,
    fields: 18,
    parts: 20,
    fileSize: maxCvBytes + 1,
    fieldSize: 8192,
  },
}).single("cv");
api.post("/applications", limiter(30), upload, async (req, res) => {
  const b = req.body,
    email = emailOf(b.email),
    fields = {};
  for (const k of [
    "fullName",
    "dateOfBirth",
    "phone",
    "school",
    "major",
    "semester",
    "choice1",
    "motivation",
    "expectations",
    "facebook",
    "questions",
  ]) {
    const s = b[k];
    if (
      typeof s !== "string" ||
      !s.trim() ||
      s.length > (["motivation", "expectations", "facebook", "questions"].includes(k) ? 2000 : 160)
    )
      reject("Check " + k + ".");
    fields[k] = s.trim();
  }
  for (const k of ["choice2", "portfolioUrl"]) {
    if (b[k] !== undefined && (typeof b[k] !== "string" || b[k].length > 2000))
      reject("Check " + k + ".");
    fields[k] = b[k]?.trim() || null;
  }
  if (
    !Object.hasOwn(depts, fields.choice1) ||
    (fields.choice2 &&
      (!Object.hasOwn(depts, fields.choice2) ||
        fields.choice2 === fields.choice1))
  )
    reject("Select distinct, valid position choices.");
  if (
    !["TBS", "SSET", "SCD"].includes(fields.school) ||
    !/^([1-9]|[12]\d)$/.test(fields.semester)
  )
    reject("Check school and semester.");
  const dob = new Date(fields.dateOfBirth);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(fields.dateOfBirth) ||
    !Number.isFinite(+dob) ||
    dob.toISOString().slice(0, 10) !== fields.dateOfBirth ||
    dob >= new Date() ||
    dob.getUTCFullYear() < 1900
  )
    reject("Check date of birth.");
  if (
    !/^\+?[\d ()-]{8,20}$/.test(fields.phone) ||
    fields.phone.replace(/\D/g, "").length < 8
  )
    reject("Check phone number.");
  if (
    [fields.choice1, fields.choice2].includes("graphicDesigner") &&
    !fields.portfolioUrl
  )
    reject("Graphic Designer requires a portfolio URL.");
  for (const k of ["portfolioUrl", "facebook"])
    if (
      fields[k] &&
      !/^https?:$/.test(
        URL.canParse(fields[k]) ? new URL(fields[k]).protocol : "",
      )
    )
      reject("Enter a valid " + k + " URL.");
  if (!/(^|\.)(facebook\.com|fb\.com|fb\.me)$/.test(new URL(fields.facebook).hostname))
    reject("Enter a Facebook profile link.");
  if (b.consent !== "yes") reject("Consent is required.");
  fields.consentOn = new Date().toISOString();
  const file = req.file;
  if (file && file.size > maxCvBytes) reject("Upload a PDF CV up to 10 MB.", 413);
  if (
    !file ||
    !file.originalname.toLowerCase().endsWith(".pdf") ||
    file.mimetype !== "application/pdf" ||
    file.buffer.subarray(0, 5).toString() !== "%PDF-"
  )
    reject("Upload a PDF CV up to 10 MB.");
  try {
    if (!(await PDFDocument.load(file.buffer)).getPageCount()) throw Error();
  } catch {
    reject("The CV must be a readable PDF.");
  }
  fields.cvName = path.basename(file.originalname).slice(0, 160);
  if (!/^\d{6}$/.test(b.code || "")) reject("Enter the six-digit code.");
  const term = await semester();
  if (!term.accepting) reject("Registration is closed.", 409);
  const digest = sign("otp", email + b.code);
  const [attempt] = await sql(
    "UPDATE niw_private.codes SET tries=tries-1 WHERE email=$1 AND expires>now() AND tries>0 RETURNING digest",
    [email],
  );
  if (!attempt || !equal(attempt.digest, digest))
    reject("Invalid or expired code.", 401);
  const id = randomUUID();
  const saved = await sql(
    `WITH verified AS (DELETE FROM niw_private.codes WHERE email=$1 AND digest=$2 AND expires>now() RETURNING email)
    INSERT INTO niw_private.applications(id,term,email,fields,cv) SELECT $3,s.id,v.email,$4::jsonb,$5 FROM verified v JOIN niw_private.registration_window s ON s.id=$6 WHERE s.accepting
    ON CONFLICT(term,email) DO NOTHING RETURNING id`,
    [email, digest, id, JSON.stringify(fields), file.buffer, term.id],
  );
  if (!saved.length)
    reject("Already submitted, code used, or registration closed.", 409);
  res.status(201).json({ id, status: "Pending review" });
});
authRoutes(api, { sql, limiter });
api.get("/staff/me", (req, res) => res.json(req.staff));
recruitmentRoutes(api, { sql, reject, depts, sign, limiter });
rosterRoutes(api, { sql, reject });
projectRoutes(api, { sql, reject });
workshopRoutes(api, { sql, reject });
taskRoutes(api, { sql, reject, limiter });
api.put("/staff/semester", async (req, res) => {
  if (req.staff.role !== "admin") reject("Admin access required.", 403);
  const { starts, ends, opened } = req.body;
  const valid = (d) =>
    typeof d === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().slice(0, 10) === d;
  if (
    !valid(starts) ||
    !valid(ends) ||
    ends < starts ||
    typeof opened !== "boolean"
  )
    reject("Check semester dates and open status.");
  const { opens_at, closes_at } = req.body;
  const validInstant = value => value == null || (typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(value) &&
    valid(value.slice(0, 10)) && Number.isFinite(Date.parse(value)));
  if (![opens_at, closes_at].every(validInstant)) reject("Check registration timestamps and offsets.");
  try {
    await sql(`UPDATE niw_private.semester SET starts=$1, ends=$2, opened=$3,
      registration_opens_at=CASE WHEN $4 THEN $5::timestamptz ELSE registration_opens_at END,
      registration_closes_at=CASE WHEN $6 THEN $7::timestamptz ELSE registration_closes_at END
      WHERE is_current`, [starts, ends, opened, opens_at !== undefined, opens_at ?? null,
      closes_at !== undefined, closes_at ?? null]);
  } catch (error) {
    if (["23514","22008","22007"].includes(error.code)) reject("Check the registration window.");
    throw error;
  }
  res.json(await semester());
});
api.get(
  ["/staff/applications/:id", "/staff/applications/:id/cv"],
  async (req, res) => {
    if (req.staff.role === "member") reject("Reviewer access required.", 403);
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(req.params.id))
      reject("Unknown application.", 404);
    const cv = req.path.endsWith("/cv");
    const { all, choices } = visibleScope(req.staff, depts);
    const [row] = await sql(
      "SELECT " +
        (cv ? "cv" : "id,term,email,fields,verified,spam") +
        " FROM niw_private.applications WHERE id=$1 AND ($2 OR fields->>'choice1'=ANY($3::text[]) OR fields->>'choice2'=ANY($3::text[]))",
      [req.params.id, all, choices],
    );
    if (!row) reject("Unknown application.", 404);
    if (cv)
      return res
        .set({
          "Content-Type": "application/pdf",
          "Content-Disposition": 'attachment; filename="cv.pdf"',
          "X-Content-Type-Options": "nosniff",
        })
        .send(Buffer.from(row.cv));
    res.json({ ...row, status: "Pending review" });
  },
);
api.use((err, req, res, next) => {
  const status = err instanceof multer.MulterError ? 413 : err.status || 500;
  res
    .status(status)
    .json({
      error:
        status === 500
          ? "Request failed."
          : status === 413
            ? "Upload one PDF up to 10 MB."
            : err.message,
    });
});
const port = Number(process.env.PORT || 3000);
if (process.env.API_ONLY !== "1") {
  const next = createRequire(
    new URL("../frontend/package.json", import.meta.url),
  )("next");
  const frontendDir = fileURLToPath(new URL("../frontend/", import.meta.url));
  process.chdir(frontendDir); // next-intl resolves its request config from the working directory.
  const web = next({
    dev: !live && process.env.NIW_USE_BUILD !== "1",
    dir: frontendDir,
  });
  await web.prepare();
  app.use((req, res) => web.getRequestHandler()(req, res));
}
if (process.env.NIW_IN_PROCESS_TEST !== "1" || live)
  app.listen(port, live ? "0.0.0.0" : "127.0.0.1", () =>
    console.log("NCT ready on port " + port),
  );
