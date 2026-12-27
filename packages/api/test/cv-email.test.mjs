// The email that says a CV passed: the personal interview link, the sign-up deadline, and what holds it.
import { after, afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { addApplication, addInterviewSlot, admin, cleanup, context, openSignUp, reset, sql, techManager } from "./recruitment-store.mjs";
const { saveDecision } = await import("../src/modules/recruitment/decisions.service.mjs");
const { releaseRound } = await import("../src/modules/recruitment/release.service.mjs");
const { roundsStatus } = await import("../src/modules/recruitment/results.service.mjs");
const { loadEmailSettings, saveSignature, saveTemplate } = await import("../src/modules/emails/emails.repository.mjs");
const { interviewToken } = await import("../src/modules/interviews/interview-token.mjs");

const decide = (id, department, status) => saveDecision(context, admin, { id, round: "cv", department }, { status });
const setDeadline = (moment) => sql("UPDATE niw_private.semester SET slot_deadline_at=$1 WHERE is_current", [moment]);
const claims = async () => (await sql("SELECT 1 FROM niw_private.result_delivery")).length;
const cvRound = async (staff) => (await roundsStatus(context, staff)).rounds[0];

describe("the CV pass email", { timeout: 20000 }, () => {
  let mails, id;
  const send = async (mail) => { mails.push(mail); };
  const run = (sender = send) => releaseRound({ ...context, send: sender }, "cv");

  beforeEach(async () => {
    await reset();
    mails = [];
    id = await addApplication("technology", "hr");
    await decide(id, "tech", "approved");
    await decide(id, "hr", "approved");
  });
  afterEach(() => { delete process.env.APP_URL; delete process.env.RESEND_API_KEY; });
  after(cleanup);

  it("has the personal link and the deadline in Vietnam time, and no booking links", async () => {
    await setDeadline("2099-01-05T16:59:00Z");
    await sql("UPDATE niw_private.interview_slot SET starts_at='2099-01-07T02:00Z', ends_at='2099-01-07T02:30Z'");
    process.env.APP_URL = "https://workspace.example.org/";
    assert.equal((await run()).sent, 1);
    const link = `https://workspace.example.org/interview#${interviewToken(context.sign, id)}`;
    assert.equal(mails[0].text.split(link).length, 3); // once in English, once in Vietnamese
    assert.match(mails[0].text, /5 January 2099, 23:59/);
    assert.match(mails[0].text, /05\/01\/2099, 23:59/);
    assert.doesNotMatch(mails[0].text, /example\.org\/t|undefined|null/);
  });

  it("a retry is the same email with the same key, and a new deadline gives a new key", async () => {
    const failing = async (mail) => { mails.push(mail); throw Error("timeout"); };
    await run(failing);
    await run(failing);
    assert.deepEqual(mails[1], mails[0]);
    await openSignUp(48);
    assert.equal((await run()).sent, 1);
    assert.notEqual(mails[2].key, mails[0].key);
    assert.notEqual(mails[2].text, mails[0].text);
  });

  it("a retry after Admin edits the template or the signature has the new text and a new key", async () => {
    const failing = async (mail) => { mails.push(mail); throw Error("timeout"); };
    const settings = await loadEmailSettings(sql);
    try {
      await run(failing);
      await saveTemplate(sql, "cvPassed", { subject: "Changed for {name}", message: "Go to {link} before {deadline}." }, admin.id);
      await run(failing);
      await saveSignature(sql, { ...settings.signature, campus: "Demo Campus" }, admin.id);
      await run(failing);
      assert.equal((await run()).sent, 1);
    } finally {
      await sql("DELETE FROM niw_private.email_template");
      await sql("DELETE FROM niw_private.email_signature");
    }
    assert.equal(mails[1].subject, "Changed for Demo Minh An");
    assert.match(mails[2].html, /Demo Campus/);
    assert.deepEqual(mails[3], mails[2]); // nothing changed in between
    assert.equal(new Set(mails.map((mail) => mail.key)).size, 3);
  });

  it("a template that cannot be filled in is not sent, and the claim is free again", async () => {
    try {
      await saveTemplate(sql, "cvPassed", { subject: "S", message: "{link} {nonsense}" }, admin.id);
      assert.deepEqual([(await run()).failed, mails.length, await claims()], [1, 0, 0]);
    } finally {
      await sql("DELETE FROM niw_private.email_template");
    }
    assert.equal((await run()).sent, 1);
  });

  it("is held without a deadline, or after it, but only while someone still needs the email", async () => {
    for (const moment of [null, new Date(Date.now() - 1000).toISOString()]) {
      await setDeadline(moment);
      assert.deepEqual(await run(), { round: "cv", state: "held", reason: "noSlotDeadline" });
    }
    assert.equal(await claims(), 0);
    await openSignUp();
    assert.equal((await run()).sent, 1);
    await setDeadline(null);
    assert.deepEqual([(await run()).state, (await cvRound(admin)).state], ["sent", "sent"]);
  });

  it("does not need a deadline or slots when nobody passed", async () => {
    await decide(id, "tech", "rejected");
    await decide(id, "hr", "rejected");
    await setDeadline(null);
    await sql("DELETE FROM niw_private.interview_slot");
    assert.equal((await run()).sent, 1);
    assert.match(mails[0].key, new RegExp(`^result-cv-${id}-[0-9a-f]{16}$`));
  });

  it("is held when no slot suits all departments of someone, and a manager sees only their own", async () => {
    await sql("DELETE FROM niw_private.interview_slot");
    await addInterviewSlot({ extra: true }); // a backup slot is not offered
    await addInterviewSlot({ unavailable: ["hr"] });
    await addInterviewSlot({ day: -1 });
    assert.deepEqual(await run(), { round: "cv", state: "held", reason: "noSuitableSlots", withoutSlots: 1 });
    assert.equal(await claims(), 0);
    assert.equal((await cvRound(admin)).withoutSlots, 1);
    assert.equal((await cvRound(techManager)).withoutSlots, 1);
    assert.equal((await cvRound({ role: "manager", dept: "marcom" })).withoutSlots, undefined);
  });

  it("fewer slots than people is a warning for Admin, not a hold", async () => {
    const other = await addApplication("technology");
    await decide(other, "tech", "approved");
    const status = await cvRound(admin);
    assert.deepEqual([status.state, status.slotShortage], ["ready", 1]);
    assert.equal((await cvRound(techManager)).slotShortage, undefined);
    assert.equal((await run()).sent, 2);
  });

  it("after the results are sent, still warns about people who have to choose and cannot", async () => {
    assert.equal((await run()).sent, 1);
    assert.deepEqual([(await cvRound(admin)).state, (await cvRound(admin)).withoutSlots], ["sent", undefined]);

    await sql("DELETE FROM niw_private.interview_slot");
    await addInterviewSlot({ extra: true });
    const status = await cvRound(admin);
    assert.deepEqual([status.state, status.withoutSlots, status.slotShortage], ["sent", 1, 1]);
    const manager = await cvRound(techManager);
    assert.deepEqual([manager.withoutSlots, manager.slotShortage], [1, undefined]);
    assert.equal((await cvRound({ role: "manager", dept: "marcom" })).withoutSlots, undefined);

    // After the deadline staff give out the slots, and they may use the backup ones.
    await openSignUp(-1);
    assert.deepEqual([(await cvRound(admin)).withoutSlots, (await cvRound(admin)).slotShortage], [undefined, undefined]);
  });

  it("does not wait for people who already got theirs and lost their slot", async () => {
    assert.equal((await run()).sent, 1);
    await sql("DELETE FROM niw_private.interview_slot");
    await addInterviewSlot({ unavailable: ["hr"] });
    await decide(await addApplication("technology"), "tech", "approved");
    assert.deepEqual([(await cvRound(admin)).state, (await cvRound(admin)).withoutSlots], ["ready", 1]);
    assert.equal((await run()).sent, 1);
  });

  it("does not warn about someone who has a slot", async () => {
    assert.equal((await run()).sent, 1);
    await sql("INSERT INTO niw_private.interview_booking(application_id, slot_id) SELECT $1, id FROM niw_private.interview_slot", [id]);
    assert.deepEqual([(await cvRound(admin)).withoutSlots, (await cvRound(admin)).slotShortage], [undefined, undefined]);
  });

  it("is held before claiming when real email has no https address for the link", async () => {
    process.env.RESEND_API_KEY = "test-only"; // `send` is replaced, so nothing leaves the test
    for (const url of [undefined, "http://workspace.example.org", "not a url"]) {
      if (url) process.env.APP_URL = url;
      assert.deepEqual(await run(), { round: "cv", state: "held", reason: "appUrlMissing" });
    }
    assert.deepEqual([mails.length, await claims()], [0, 0]);
    process.env.APP_URL = "https://workspace.example.org";
    assert.equal((await run()).sent, 1);
  });

  it("waits when the deadline is removed while the job is running", async () => {
    const other = await addApplication("technology");
    await decide(other, "tech", "approved");
    const result = await run(async (mail) => { mails.push(mail); await setDeadline(null); });
    assert.deepEqual([result.state, result.sent, result.deferred], ["partial", 1, 1]);
  });
});
