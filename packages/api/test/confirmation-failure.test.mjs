// A confirmation email when something goes wrong, or when staff change the booking while it is being sent.
import { after, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { addApplication, addInterviewSlot, admin, cleanup, context, openSignUp, reset, sql } from "./recruitment-store.mjs";
const { saveDecision } = await import("../src/modules/recruitment/decisions.service.mjs");
const { bookForPerson, removeBooking } = await import("../src/modules/interviews/bookings.service.mjs");
const { sendConfirmations } = await import("../src/modules/interviews/confirmations.service.mjs");
const { getSchedule } = await import("../src/modules/interviews/schedule.service.mjs");

const { saveTemplate } = await import("../src/modules/emails/emails.repository.mjs");

describe("a confirmation email", { timeout: 20000 }, () => {
  let mails, id, slot;
  const send = async (mail) => { mails.push(mail); };
  const run = (changes) => sendConfirmations({ ...context, send, ...changes }, { all: true });
  const booking = async () => (await getSchedule(context, admin)).slots.find((s) => s.booking)?.booking;

  beforeEach(async () => {
    await reset();
    mails = [];
    id = await addApplication("technology");
    await saveDecision(context, admin, { id, round: "cv", department: "tech" }, { status: "approved" });
    await sql("INSERT INTO niw_private.result_delivery(application_id, round, outcome, sent_at) VALUES ($1, 'cv', 'pass', now())", [id]);
    slot = await addInterviewSlot({ day: 6 });
    await sql("UPDATE niw_private.interview_slot SET room='1.1.1'");
    await bookForPerson(context, admin, id, { slotId: slot });
    await openSignUp(-1);
  });
  after(cleanup);

  it("that was refused is free again, and the retry is the same email with the same key", async () => {
    const refusing = async (mail) => { mails.push(mail); throw Error("Mail rejected"); };
    assert.deepEqual((await run({ send: refusing })).counts, { failed: 1 });
    assert.deepEqual((await run()).counts, { sent: 1 });
    assert.deepEqual(mails[1], mails[0]);
  });

  it("that was refused has a new key when Admin edited the template before the retry", async () => {
    const refusing = async (mail) => { mails.push(mail); throw Error("Mail rejected"); };
    try {
      await run({ send: refusing });
      await saveTemplate(sql, "interviewConfirmation", { subject: "S", message: "{date}, {time}, room {room}" }, admin.id);
      assert.deepEqual((await run()).counts, { sent: 1 });
    } finally {
      await sql("DELETE FROM niw_private.email_template");
    }
    assert.match(mails[1].text, /, \d\d:\d\d to \d\d:\d\d, room 1\.1\.1\n/);
    assert.notEqual(mails[1].key, mails[0].key);
  });

  it("that was accepted but not recorded stays claimed and is not sent again", async () => {
    const cannotRecord = (text, params) => (/SET sent_version/.test(text) ? Promise.reject(Error("connection lost")) : sql(text, params));
    assert.deepEqual((await run({ sql: cannotRecord })).counts, { unconfirmed: 1 });
    await sql("UPDATE niw_private.interview_booking SET claimed_at = now() - interval '1 day'");
    assert.deepEqual((await run()).counts, { unconfirmed: 1 });
    assert.equal(mails.length, 1);
  });

  it("is sent with no transaction open", async () => {
    const querying = async (mail) => { await sql("SELECT 1"); mails.push(mail); };
    assert.deepEqual((await run({ send: querying })).counts, { sent: 1 });
  });

  it("whose booking moved meanwhile counts as sent, and the person needs an update", async () => {
    const other = await addInterviewSlot({ day: 7 });
    await sql("UPDATE niw_private.interview_slot SET room='2.2.2' WHERE id=$1", [other]);
    const moving = async (mail) => { mails.push(mail); await bookForPerson(context, admin, id, { slotId: other }); };
    assert.deepEqual((await run({ send: moving })).counts, { sentButMoved: 1 });
    assert.equal((await booking()).mailNeedsUpdate, true);
    assert.deepEqual((await run()).counts, { sent: 1 });
    assert.match(mails[1].text, /replaces/);
    assert.match(mails[1].text, /2\.2\.2/);
  });

  it("whose booking was removed meanwhile is reported, so staff can tell the person", async () => {
    const removing = async (mail) => { mails.push(mail); await removeBooking(context, id); };
    assert.deepEqual((await run({ send: removing })).results, [{ applicationId: id, outcome: "sentButRemoved" }]);
    assert.equal(await booking(), undefined);
  });
});
