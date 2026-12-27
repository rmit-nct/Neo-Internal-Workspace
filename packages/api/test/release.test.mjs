// Result dates, the hold rule, and sending each result once (tracker: "scheduled results", "email results on the set date").
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdir, readdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { as, cleanup, createApplication, openSemester, request } from "./helpers.mjs";
// Loaded after the helper has pointed the store at its throwaway folder (a static import would run first).
const { localDir } = await import("../database.mjs");

const SECRET = "x".repeat(40);
process.env.CRON_SECRET = SECRET;
const json = { "content-type": "application/json" };
const put = (who, id, round, department, body) =>
  request("PUT", `/staff/applications/${id}/decisions/${round}/${department}`, JSON.stringify(body), { ...as(who), ...json });
const cron = (body = {}, secret = SECRET) =>
  request("POST", "/jobs/release-results", JSON.stringify(body), { ...json, "x-cron-secret": secret });
const settings = (body) => request("PATCH", "/staff/semester/results", JSON.stringify(body), { ...as("admin"), ...json });
const rounds = async (who) => (await request("GET", "/staff/rounds", null, as(who))).json().rounds;
const mails = async () => (await readdir(localDir, { withFileTypes: true })).filter((e) => e.isFile() && /^result-.*\.mail$/.test(e.name)).map((e) => e.name);
const mailFor = async (round, id) => readFile(path.join(localDir, `result-${round}-${id}.mail`), "utf8");
const past = () => new Date(Date.now() - 3600_000).toISOString();
const future = () => new Date(Date.now() + 86400_000).toISOString();
const LINKS = { tech: "https://example.org/book/tech", hr: "https://example.org/book/hr" };

describe("result release", () => {
  let A, B, C, D, E, F;

  before(async () => {
    await openSemester();
    A = (await createApplication({ choice1: "technology", choice2: "hr", fullName: "Nguyễn Văn A" })).id; // both approve
    B = (await createApplication({ choice1: "technology" })).id; // tech only
    C = (await createApplication({ choice1: "contentWriter" })).id; // marcom rejects
    D = (await createApplication({ choice1: "technology", choice2: "contentWriter" })).id; // marcom undecided at first
    await put("tech-manager", A, "cv", "tech", { status: "approved" });
    await put("hr-manager", A, "cv", "hr", { status: "approved" });
    await put("tech-manager", B, "cv", "tech", { status: "approved" });
    await put("marcom-manager", C, "cv", "marcom", { status: "rejected" });
    await put("tech-manager", D, "cv", "tech", { status: "approved" });
  });
  after(cleanup);

  it("is closed to anyone without the cron secret", async () => {
    assert.equal((await cron({}, "wrong".repeat(10))).statusCode, 401);
    assert.equal((await request("POST", "/jobs/release-results", "{}", json)).statusCode, 401);
    assert.equal((await request("POST", "/staff/semester/results", "{}", { ...as("admin"), ...json })).statusCode, 404);
    assert.equal((await settings({ cvResultAt: future() })).statusCode, 200);
    assert.equal((await request("PATCH", "/staff/semester/results", JSON.stringify({ cvResultAt: future() }), { ...as("tech-manager"), ...json })).statusCode, 403);
  });

  it("validates the settings", async () => {
    assert.equal((await settings({})).statusCode, 400);
    assert.equal((await settings({ cvResultAt: "2027-01-05" })).statusCode, 400); // no time and offset
    assert.equal((await settings({ bookingLinks: { tech: "http://example.org" } })).statusCode, 400); // not https
    assert.equal((await settings({ bookingLinks: { finance: "https://example.org" } })).statusCode, 400);
    assert.equal((await settings({ interviewResultAt: past(), cvResultAt: future() })).statusCode, 400); // interview before cv
    // The rejected change was not saved.
    const saved = (await request("GET", "/staff/semester", null, as("admin"))).json();
    assert.equal(saved.interviewResultAt, null);
  });

  it("sends nothing before the result date", async () => {
    assert.equal((await rounds("admin")).find((r) => r.round === "cv").state, "scheduled");
    assert.equal((await cron({ round: "cv" })).json().results[0].state, "scheduled");
    assert.deepEqual(await mails(), []);
  });

  it("holds the whole round while any application is undecided, and warns Admin and the right manager", async () => {
    await settings({ cvResultAt: past(), bookingLinks: LINKS });
    const result = (await cron({ round: "cv" })).json().results[0];
    assert.deepEqual([result.state, result.reason, result.undecided], ["held", "undecided", 1]);
    assert.deepEqual(await mails(), []); // not even for the applications that are decided

    const admin = (await rounds("admin")).find((r) => r.round === "cv");
    assert.deepEqual([admin.state, admin.held, admin.undecided], ["held", true, 1]);
    // Marcom still has to decide D; Tech has nothing left to do.
    assert.equal((await rounds("marcom-manager")).find((r) => r.round === "cv").undecided, 1);
    assert.equal((await rounds("tech-manager")).find((r) => r.round === "cv").undecided, 0);
    assert.equal((await request("GET", "/staff/rounds", null, as("tech-member"))).statusCode, 403);
  });

  it("sends each applicant one result once everything is decided, and never repeats", async () => {
    await put("marcom-manager", D, "cv", "marcom", { status: "rejected" });
    const first = (await cron({ round: "cv" })).json().results[0];
    assert.deepEqual([first.state, first.sent, first.skipped, first.failed], ["sent", 4, 0, 0]);
    assert.equal((await mails()).length, 4);

    const pass = await mailFor("cv", A);
    assert.match(pass, /Nguyễn Văn A/);
    assert.ok(pass.includes(LINKS.tech) && pass.includes(LINKS.hr)); // both approving departments' links
    assert.match(await mailFor("cv", C), /ends here/); // rejection
    const forD = await mailFor("cv", D); // D passed through Tech only: Tech's link, not HR's
    assert.ok(forD.includes(LINKS.tech) && !forD.includes(LINKS.hr));

    const again = (await cron({ round: "cv" })).json().results[0];
    assert.deepEqual([again.state, again.sent, again.skipped], ["sent", 0, 4]);
    assert.equal((await mails()).length, 4);
    assert.equal((await rounds("admin")).find((r) => r.round === "cv").state, "sent");
  });

  it("locks decisions once the result went out", async () => {
    assert.equal((await put("tech-manager", A, "cv", "tech", { status: "rejected" })).statusCode, 409);
  });

  it("holds the round when an approving department has no booking link", async () => {
    E = (await createApplication({ choice1: "graphicDesigner", portfolioUrl: "https://example.org/p" })).id;
    await put("marcom-manager", E, "cv", "marcom", { status: "approved" });
    const held = (await cron({ round: "cv" })).json().results[0];
    assert.deepEqual([held.state, held.reason, held.missing], ["held", "missingBookingLinks", ["marcom"]]);
    assert.equal((await mails()).length, 4); // nothing for E
    assert.deepEqual((await rounds("admin")).find((r) => r.round === "cv").missingBookingLinks, ["marcom"]);
    assert.equal((await rounds("tech-manager")).find((r) => r.round === "cv").missingBookingLinks, undefined);

    await settings({ bookingLinks: { marcom: "https://example.org/book/marcom" } });
    const sent = (await cron({ round: "cv" })).json().results[0];
    assert.deepEqual([sent.state, sent.sent, sent.skipped], ["sent", 1, 4]);
    assert.ok((await mailFor("cv", E)).includes("book/marcom"));
  });

  it("retries a failed send instead of losing or repeating it", async () => {
    F = (await createApplication({ choice1: "hr" })).id;
    await put("hr-manager", F, "cv", "hr", { status: "approved" });
    // Make the mail file impossible to write: a directory sits where it would go.
    await mkdir(path.join(localDir, `result-cv-${F}.mail`));
    const failed = (await cron({ round: "cv" })).json().results[0];
    assert.deepEqual([failed.state, failed.sent, failed.failed], ["partial", 0, 1]);
    await rm(path.join(localDir, `result-cv-${F}.mail`), { recursive: true });
    const retry = (await cron({ round: "cv" })).json().results[0];
    assert.deepEqual([retry.state, retry.sent, retry.failed], ["sent", 1, 0]);
    assert.ok((await mailFor("cv", F)).includes(LINKS.hr));
    await put("hr-manager", F, "interview", "hr", { status: "rejected" }); // F leaves the interview round decided
  });

  it("runs the interview round: waits for decisions, then accepts into the right department", async () => {
    await settings({ interviewResultAt: past() });
    // A, B, D (Tech) and E (Marcom) interview; F already decided. Tech has not decided yet.
    const open = (await cron({ round: "interview" })).json().results[0];
    assert.deepEqual([open.state, open.reason], ["held", "undecided"]);
    assert.equal((await mails()).filter((n) => n.startsWith("result-interview")).length, 0);

    await put("tech-manager", A, "interview", "tech", { status: "approved" });
    await put("hr-manager", A, "interview", "hr", { status: "approved" }); // both approve: 1st choice (Tech)
    await put("tech-manager", B, "interview", "tech", { status: "rejected" });
    await put("tech-manager", D, "interview", "tech", { status: "approved" });
    const sent = (await cron({ round: "interview" })).json().results[0];
    assert.equal(sent.state, "held"); // E (Marcom) has not decided
    await put("marcom-manager", E, "interview", "marcom", { status: "approved" });

    const result = (await cron({ round: "interview" })).json().results[0];
    assert.deepEqual([result.state, result.sent], ["sent", 5]); // A, B, D, E and F
    assert.match(await mailFor("interview", A), /accepted into Tech/);
    assert.match(await mailFor("interview", E), /accepted into Marcom/);
    assert.match(await mailFor("interview", B), /ends here/);
    assert.match(await mailFor("interview", F), /ends here/); // F passed the CV, then was rejected at the interview
    assert.equal((await rounds("admin")).find((r) => r.round === "interview").state, "sent");
  });
});
