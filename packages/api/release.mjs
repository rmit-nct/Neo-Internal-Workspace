// Result dates, the "is the round ready" check, and sending results (tracker: "scheduled results").
//
//  - A round is released only when its result date has passed AND every application in it is decided.
//    If any is undecided, nothing is sent and the round shows a warning to Admin and managers (T2).
//  - The CV round also needs a booking link for each department that approved someone.
//  - The interview round waits for the CV round to be fully sent.
//  - Each application gets each round's email once: a claim row is taken before sending.

import { timingSafeEqual, createHash } from "node:crypto";
import { chosenDepartments, standing } from "./rounds.mjs";
import { compose, send as sendMail } from "./mail.mjs";

const DEPARTMENTS = ["tech", "hr", "marcom"];
const COLUMN = { cv: "cv_result_at", interview: "interview_result_at" };
const CLAIM_RETRY = "15 minutes";
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

async function currentSemester(sql) {
  const [row] = await sql(
    `SELECT id, cv_result_at AS "cvResultAt", interview_result_at AS "interviewResultAt", booking_links AS "bookingLinks"
       FROM niw_private.semester WHERE is_current`,
  );
  return row ?? null;
}

/** Every application of the term with its standing and what was already sent. */
export async function loadStandings(sql, depts, termId) {
  const applications = await sql(
    `SELECT id, email, fields->>'fullName' AS "fullName", fields->>'choice1' AS choice1, fields->>'choice2' AS choice2
       FROM niw_private.applications WHERE term=$1 ORDER BY verified, id`,
    [termId],
  );
  if (!applications.length) return [];
  const ids = applications.map((a) => a.id);
  const decisions = await sql(
    `SELECT application_id AS id, round, department_id AS department, status
       FROM niw_private.application_decision WHERE application_id = ANY($1::uuid[])`,
    [ids],
  );
  const delivered = await sql(
    `SELECT application_id AS id, round FROM niw_private.result_delivery WHERE application_id = ANY($1::uuid[]) AND sent_at IS NOT NULL`,
    [ids],
  );
  return applications.map((application) => ({
    ...application,
    stand: standing(chosenDepartments(application, depts), decisions.filter((d) => d.id === application.id)),
    sent: new Set(delivered.filter((d) => d.id === application.id).map((d) => d.round)),
  }));
}

const inRound = (round, p) => (round === "cv" ? true : p.stand.cv.state === "passed");
const state = (round, p) => p.stand[round].state;

/** The departments that need a booking link before the CV pass emails can go out. */
function missingLinks(participants, bookingLinks) {
  const needed = new Set(participants.filter((p) => p.stand.cv.state === "passed").flatMap((p) => p.stand.cv.approved));
  return DEPARTMENTS.filter((d) => needed.has(d) && !bookingLinks?.[d]);
}

/** Why a round cannot be released now, or null when it can. Shared by the status route and the job. */
function holdReason(round, participants, semester, allStandings, now) {
  const at = semester[round === "cv" ? "cvResultAt" : "interviewResultAt"];
  if (!at) return { state: "notScheduled" };
  if (new Date(at) > now) return { state: "scheduled" };
  const undecided = participants.filter((p) => state(round, p) === "pending");
  if (undecided.length) return { state: "held", reason: "undecided", undecided: undecided.length };
  if (round === "cv") {
    const missing = missingLinks(participants, semester.bookingLinks);
    if (missing.length) return { state: "held", reason: "missingBookingLinks", missing };
  } else if (!allStandings.filter((p) => inRound("cv", p)).every((p) => p.sent.has("cv"))) {
    return { state: "held", reason: "cvNotSent" };
  }
  return null;
}

export async function releaseRound({ sql, depts, round, now = new Date(), send = sendMail }) {
  const semester = await currentSemester(sql);
  if (!semester) return { round, state: "notScheduled" };
  const all = await loadStandings(sql, depts, semester.id);
  const participants = all.filter((p) => inRound(round, p));
  const hold = holdReason(round, participants, semester, all, now);
  if (hold) return { round, ...hold };

  let sent = 0, skipped = 0, failed = 0;
  for (const p of participants) {
    if (p.sent.has(round)) { skipped++; continue; }
    const passed = state(round, p) === "passed";
    const outcome = round === "cv" ? (passed ? "pass" : "reject") : (passed ? "accept" : "reject");
    const department = round === "interview" && passed ? p.stand.acceptedDepartment : null;
    // Claim first. Nothing returned means it was already sent, or another run is sending it right now.
    const claim = await sql(
      `INSERT INTO niw_private.result_delivery AS r(application_id, round, outcome, department_id)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (application_id, round) DO UPDATE SET claimed_at=now(), outcome=excluded.outcome, department_id=excluded.department_id
         WHERE r.sent_at IS NULL AND r.claimed_at < now() - interval '${CLAIM_RETRY}'
       RETURNING 1`,
      [p.id, round, outcome, department],
    );
    if (!claim.length) { skipped++; continue; }
    try {
      await send({
        to: p.email,
        key: `result-${round}-${p.id}`,
        ...compose({
          round, outcome, fullName: p.fullName ?? "",
          departments: round === "cv" ? p.stand.cv.approved : [],
          bookingLinks: semester.bookingLinks, accepted: department,
        }),
      });
      await sql("UPDATE niw_private.result_delivery SET sent_at=now() WHERE application_id=$1 AND round=$2", [p.id, round]);
      sent++;
    } catch {
      // Free the claim so the next run tries again.
      await sql("DELETE FROM niw_private.result_delivery WHERE application_id=$1 AND round=$2 AND sent_at IS NULL", [p.id, round]);
      failed++;
    }
  }
  return { round, state: failed ? "partial" : "sent", sent, skipped, failed };
}

const same = (a, b) =>
  timingSafeEqual(...[a, b].map((v) => createHash("sha256").update(String(v)).digest()));

export function releaseRoutes(api, { sql, reject, depts, limiter, send = sendMail }) {
  // The external cron calls this. It is not a staff route, so it has its own secret (CRON_SECRET, 32+ characters).
  api.post("/jobs/release-results", limiter(60), async (req, res) => {
    const secret = process.env.CRON_SECRET;
    if (!secret || secret.length < 32) reject("Scheduled jobs are not configured.", 503);
    if (!same(req.get("x-cron-secret") ?? "", secret)) reject("Unauthorised.", 401);
    const requested = req.body?.round;
    if (requested !== undefined && !(requested in COLUMN)) reject("Unknown round.");
    const rounds = requested ? [requested] : ["cv", "interview"];
    const results = [];
    for (const round of rounds) results.push(await releaseRound({ sql, depts, round, send }));
    res.json({ results });
  });

  // Where each round stands, for the banner. A manager sees counts for their own department only.
  api.get("/staff/rounds", async (req, res) => {
    const { staff } = req;
    if (!["admin", "manager"].includes(staff.role)) reject("Reviewer access required.", 403);
    const semester = await currentSemester(sql);
    if (!semester) return res.json({ semesterId: null, rounds: [] });
    const all = await loadStandings(sql, depts, semester.id);
    const admin = staff.role === "admin";
    const now = new Date();
    const rounds = ["cv", "interview"].map((round) => {
      const participants = all.filter((p) => inRound(round, p));
      const hold = holdReason(round, participants, semester, all, now);
      const mine = admin ? participants : participants.filter((p) => p.stand[round].departments.includes(staff.dept));
      const undecided = admin
        ? participants.filter((p) => state(round, p) === "pending").length
        : mine.filter((p) => p.stand[round].pending.includes(staff.dept)).length;
      const delivered = participants.length > 0 && participants.every((p) => p.sent.has(round));
      const shown = round === "cv" && hold?.reason === "missingBookingLinks"
        ? hold.missing.filter((d) => admin || d === staff.dept) : [];
      const missing = shown.length ? shown : undefined;
      return {
        round,
        resultAt: semester[round === "cv" ? "cvResultAt" : "interviewResultAt"],
        state: delivered ? "sent" : (hold?.state ?? "ready"),
        held: hold?.state === "held",
        reason: hold?.reason,
        total: mine.length,
        undecided,
        ...(missing && { missingBookingLinks: missing }),
      };
    });
    res.json({ semesterId: semester.id, rounds });
  });

  api.get("/staff/semester", async (req, res) => {
    if (req.staff.role !== "admin") reject("Admin access required.", 403);
    const [row] = await sql(
      `SELECT id, starts::text, ends::text, opened, cv_result_at AS "cvResultAt",
              interview_result_at AS "interviewResultAt", booking_links AS "bookingLinks"
         FROM niw_private.semester WHERE is_current`,
    );
    if (!row) reject("No current semester.", 404);
    res.json(row);
  });

  // Partial update of the result dates and booking links (Admin). Dates are instants with an offset.
  api.patch("/staff/semester/results", async (req, res) => {
    if (req.staff.role !== "admin") reject("Admin access required.", 403);
    const b = req.body ?? {};
    const instant = (name) => {
      if (b[name] === null) return null;
      if (typeof b[name] !== "string" || !INSTANT.test(b[name]) || !Number.isFinite(Date.parse(b[name])))
        reject(`${name} must be a date and time with an offset, such as 2027-01-05T09:00:00+07:00.`);
      return new Date(b[name]).toISOString();
    };
    const hasCv = "cvResultAt" in b, hasInterview = "interviewResultAt" in b, hasLinks = "bookingLinks" in b;
    if (!hasCv && !hasInterview && !hasLinks) reject("Send cvResultAt, interviewResultAt or bookingLinks.");
    const cv = hasCv ? instant("cvResultAt") : null;
    const interview = hasInterview ? instant("interviewResultAt") : null;
    let links = null;
    if (hasLinks) {
      if (typeof b.bookingLinks !== "object" || b.bookingLinks === null || Array.isArray(b.bookingLinks))
        reject("bookingLinks must be an object keyed by department.");
      links = {};
      for (const [department, url] of Object.entries(b.bookingLinks)) {
        if (!DEPARTMENTS.includes(department)) reject("Unknown department: " + department);
        if (url === null) { links[department] = null; continue; }
        let parsed;
        try { parsed = new URL(url); } catch { reject("Booking links must be web addresses."); }
        if (parsed.protocol !== "https:" || String(url).length > 500) reject("Booking links must be https addresses.");
        links[department] = String(url);
      }
    }
    // Check the dates as they would be after this change, before anything is written.
    const current = await currentSemester(sql);
    if (!current) reject("No current semester.", 404);
    const finalCv = hasCv ? cv : current.cvResultAt;
    const finalInterview = hasInterview ? interview : current.interviewResultAt;
    if (finalCv && finalInterview && new Date(finalInterview) < new Date(finalCv))
      reject("The interview result date cannot be before the CV result date.");
    const [row] = await sql(
      `UPDATE niw_private.semester SET
         cv_result_at = CASE WHEN $1::boolean THEN $2::timestamptz ELSE cv_result_at END,
         interview_result_at = CASE WHEN $3::boolean THEN $4::timestamptz ELSE interview_result_at END,
         booking_links = CASE WHEN $5::boolean THEN
           (SELECT COALESCE(jsonb_object_agg(k, v), '{}'::jsonb) FROM jsonb_each(booking_links || $6::jsonb) AS e(k, v) WHERE v <> 'null'::jsonb)
           ELSE booking_links END
       WHERE is_current
       RETURNING cv_result_at AS "cvResultAt", interview_result_at AS "interviewResultAt", booking_links AS "bookingLinks"`,
      [hasCv, cv, hasInterview, interview, hasLinks, JSON.stringify(links ?? {})],
    );
    res.json(row);
  });
}
