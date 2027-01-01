// Confirmation emails over HTTP: who may send them, when, to whom, and what the answer says.
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { cleanup, request } from "./helpers.mjs";
import { call, hours, sql } from "./admin-desk.mjs";
import { DAY, addSlot, book, preparePeople, resetInterviews, schedule, setDeadline } from "./interview-desk.mjs";
import { interviewToken } from "../src/modules/interviews/interview-token.mjs";
import { dayInWords } from "../src/shared/vietnam-time.mjs";
const { localDir } = await import("../database.mjs");

const URL = "/staff/interviews/confirmations";
const confirm = (body, who = "admin") => call("POST", URL, who, body);
const resolve = (person, sent, who = "admin") => call("PUT", `/staff/interviews/bookings/${person.id}/confirmation`, who, { sent });
const outcomes = async (body) => Object.fromEntries((await confirm(body)).json().results.map((r) => [r.applicationId, r.outcome]));
const bookingOf = async (person) => (await schedule()).slots.find((s) => s.booking?.applicationId === person.id).booking;
const idOf = async (person) => (await sql("SELECT id FROM niw_private.interview_booking WHERE application_id=$1", [person.id]))[0].id;
/** The name of the file ends with a hash of the content. */
const mail = async (person, version) => {
  const start = `interview-${await idOf(person)}-${version}-`;
  const names = (await readdir(localDir)).filter((name) => name.startsWith(start) && name.endsWith(".mail"));
  assert.equal(names.length, 1);
  return readFile(path.join(localDir, names[0]), "utf8");
};
const mailCount = async () => (await readdir(localDir)).filter((name) => /^interview-.*\.mail$/.test(name)).length;
const claim = (person, age) =>
  sql("UPDATE niw_private.interview_booking SET claimed_version=version, claimed_at=now() - $2::interval WHERE application_id=$1", [person.id, age]);

describe("interview confirmations", () => {
  let people, slot;
  before(async () => { people = await preparePeople(); });
  beforeEach(async () => {
    await resetInterviews();
    slot = await addSlot("09:00", { room: "2.4.11" });
    await book(people.both, slot);
    await setDeadline(hours(-1));
  });
  after(cleanup);

  it("is for managers and Admin, and only Admin resolves an unconfirmed one", async () => {
    assert.equal((await confirm({ all: true }, null)).statusCode, 401);
    assert.equal((await confirm({ all: true }, "tech-member")).statusCode, 403);
    assert.equal((await confirm({ all: true }, "marcom-manager")).statusCode, 200);
    assert.equal((await resolve(people.both, true, null)).statusCode, 401);
    for (const who of ["tech-member", "tech-manager"]) assert.equal((await resolve(people.both, true, who)).statusCode, 403);
  });

  it("shows the applicant the room only after it was confirmed by email", async () => {
    const secret = process.env.APP_SECRET || (await readFile(path.join(localDir, "secret"), "utf8"));
    const sign = (purpose, value) => createHmac("sha256", secret).update(purpose + "\0" + value).digest("hex");
    const token = interviewToken(sign, people.both.id);
    const room = async () => (await request("GET", "/interview", undefined, { "x-interview-token": token })).json().mySlot.room;
    assert.equal(await room(), null);
    await claim(people.both, "5 minutes");
    assert.equal(await room(), null); // nobody knows whether that email arrived
    await resolve(people.both, false);

    await confirm({ all: true });
    assert.equal(await room(), "2.4.11");
    await call("PATCH", "/staff/interviews/slots/" + slot, "admin", { room: "3.1.02" });
    assert.equal(await room(), null); // the update was not sent yet
    await confirm({ all: true });
    assert.equal(await room(), "3.1.02");
  });

  it("checks the body", async () => {
    const bad = [{}, { all: false }, { all: true, applicationIds: [people.both.id] }, { applicationIds: [] }, { applicationIds: ["x"] },
      { applicationIds: Array(201).fill(people.both.id) }, { everyone: true }];
    for (const body of bad) assert.equal((await confirm(body)).statusCode, 400, JSON.stringify(body).slice(0, 80));
    assert.equal((await resolve(people.both, "yes")).statusCode, 400);
  });

  it("sends nothing before the deadline has passed", async () => {
    const before = await mailCount();
    for (const deadline of [null, hours(1)]) {
      await setDeadline(deadline);
      assert.equal((await confirm({ all: true })).statusCode, 409);
    }
    assert.equal(await mailCount(), before);
  });

  it("sends name, departments, time in Vietnam and room once, and answers without emails", async () => {
    const r = await confirm({ all: true });
    assert.deepEqual(r.json(), { counts: { sent: 1 }, results: [{ applicationId: people.both.id, outcome: "sent" }] });
    const text = await mail(people.both, 1);
    for (const part of ["Demo Both", "Tech / HR", "09:00", "09:30", "2.4.11", dayInWords(DAY + "T00:00:00+07:00"), "contact the recruitment team"])
      assert.ok(text.includes(part), part);
    assert.doesNotMatch(text, /replaces/);
    const booking = await bookingOf(people.both);
    assert.ok(booking.mailSentAt);
    assert.deepEqual([booking.mailNeedsUpdate, booking.mailUnconfirmed], [false, false]);
    assert.deepEqual((await confirm({ all: true })).json(), { counts: {}, results: [] });
    assert.deepEqual(await outcomes({ applicationIds: [people.both.id] }), { [people.both.id]: "alreadySent" });
  });

  it("says that an update replaces the earlier message", async () => {
    await confirm({ all: true });
    await call("PATCH", `/staff/interviews/slots/${slot}`, "admin", { room: "9.9.99" });
    assert.equal((await bookingOf(people.both)).mailNeedsUpdate, true);
    assert.deepEqual(await outcomes({ all: true }), { [people.both.id]: "sent" });
    const text = await mail(people.both, 2);
    assert.match(text, /^\[Updated\] /); // the subject
    assert.match(text, /\n\nYour interview has changed\. This message replaces the earlier one\.\n\nHi /);
    assert.match(text, /9\.9\.99/);
    assert.equal((await bookingOf(people.both)).mailNeedsUpdate, false);
  });

  it("gives each person their own outcome", async () => {
    await book(people.tech, await addSlot("10:00"));
    await book(people.marcom, await addSlot("11:00", { room: "1.1.1" }));
    await sql("UPDATE niw_private.interview_slot SET starts_at=now()-interval '2 hours', ends_at=now()-interval '1 hour' WHERE room='1.1.1'");
    const stranger = randomUUID();
    const ids = [people.tech.id, people.marcom.id, people.rejected.id, stranger, people.both.id, people.both.id];
    const r = (await confirm({ applicationIds: ids })).json();
    assert.deepEqual(r.results.map((x) => x.outcome), ["noRoom", "slotPassed", "noSlot", "unknown", "sent"]);
    assert.deepEqual(r.counts, { noRoom: 1, slotPassed: 1, noSlot: 1, unknown: 1, sent: 1 });
  });

  it("two staff at once send one email", async () => {
    const before = await mailCount();
    const answers = await Promise.all([confirm({ all: true }), confirm({ all: true }, "tech-manager")]);
    assert.equal(answers.reduce((sum, r) => sum + (r.json().counts.sent ?? 0), 0), 1);
    assert.equal(await mailCount(), before + 1);
  });

  it("an unconfirmed email is shown and never sent again until Admin says what happened", async () => {
    await claim(people.both, "1 day");
    assert.equal((await bookingOf(people.both)).mailUnconfirmed, true);
    assert.deepEqual(await outcomes({ all: true }), { [people.both.id]: "unconfirmed" });

    const marked = await resolve(people.both, true);
    assert.equal(marked.statusCode, 200);
    assert.deepEqual([marked.json().booking.mailUnconfirmed, marked.json().booking.mailNeedsUpdate], [false, false]);
    assert.ok(marked.json().booking.mailSentAt);
    assert.equal((await resolve(people.both, true)).statusCode, 409); // nothing left to resolve
    assert.equal((await resolve(people.rejected, true)).statusCode, 404);

    await sql("UPDATE niw_private.interview_booking SET sent_version=NULL, sent_at=NULL");
    await claim(people.both, "1 day");
    assert.equal((await resolve(people.both, false)).json().booking.mailSentAt, null);
    assert.deepEqual(await outcomes({ all: true }), { [people.both.id]: "sent" });
  });

  it("leaves an email that is being sent right now alone", async () => {
    await claim(people.both, "1 second");
    assert.deepEqual(await outcomes({ all: true }), { [people.both.id]: "beingSent" });
    assert.equal((await resolve(people.both, false)).statusCode, 409);
  });
});
