// The applicant's own page: a personal link instead of an account, and choosing a slot until the deadline.
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFile } from "node:fs/promises";
import { cleanup, request } from "./helpers.mjs";
import { call, day, decide, hours, sql } from "./admin-desk.mjs";
import { addSlot, at, book, preparePeople, resetInterviews, schedule, setDeadline } from "./interview-desk.mjs";
import { applicationIdFrom, interviewToken } from "../src/modules/interviews/interview-token.mjs";

let sign; // the same signer as the server
const as = (person) => interviewToken(sign, person.id);
const send = (method, route, token, body) =>
  request(method, route, body && JSON.stringify(body), { "content-type": "application/json", ...(token !== undefined && { "x-interview-token": token }) });
const look = async (person) => (await send("GET", "/interview", as(person))).json();
const choose = (person, slotId) => send("PUT", "/interview/slot", as(person), { slotId });
const stored = () => sql("SELECT application_id, slot_id, booked_by, version FROM niw_private.interview_booking ORDER BY application_id");

/** Refused with this status and message, and every booking is as it was. */
async function refused(send, status, message) {
  const earlier = await stored();
  const r = await send();
  assert.equal(r.statusCode, status, r.body);
  assert.match(r.json().error, message);
  assert.deepEqual(await stored(), earlier);
}

describe("interview token", () => {
  const signer = (purpose, value) => createHmac("sha256", "test").update(purpose + "\0" + value).digest("hex");
  const id = "00000000-0000-4000-8000-000000000001";

  it("is the same every time for one application, and belongs to that application only", () => {
    const token = interviewToken(signer, id);
    assert.equal(token, interviewToken(signer, id));
    assert.equal(applicationIdFrom(signer, token), id);
    assert.equal(applicationIdFrom(signer, token.replace(/1\./, "2.")), null);
    for (const wrong of [undefined, "", id, id + ".", token + "0", token.slice(0, -1), token.toUpperCase(), `${id}.${"0".repeat(64)}`])
      assert.equal(applicationIdFrom(signer, wrong), null, String(wrong));
  });
});

describe("the applicant's interview slot", () => {
  let people;
  before(async () => {
    people = await preparePeople();
    // database.mjs makes the signer, but opening it would need a second connection, which PGlite does not allow.
    const secret = process.env.APP_SECRET || (await readFile(process.env.NIW_LOCAL_DIR + "/secret", "utf8"));
    sign = (purpose, value) => createHmac("sha256", secret).update(purpose + "\0" + value).digest("hex");
  });
  after(cleanup);
  beforeEach(resetInterviews);

  it("gives one same answer to every link that does not work", async () => {
    const slot = await addSlot("09:00");
    const unknown = { id: "00000000-0000-4000-8000-000000000009" };
    const wrong = as(people.tech).slice(0, -4) + "0000";
    const mixed = people.both.id + as(people.tech).slice(36);
    for (const token of [undefined, "", "abc", wrong, mixed, as(unknown), as(people.rejected)])
      for (const [method, route, body] of [["GET", "/interview"], ["PUT", "/interview/slot", { slotId: slot }], ["PUT", "/interview/slot", {}]]) {
        const r = await send(method, route, token, body);
        assert.deepEqual([r.statusCode, r.json()], [404, { error: "This link does not work." }]);
      }
    // The token does not count in the address, and a staff session does not replace it.
    assert.equal((await send("GET", "/interview?token=" + as(people.tech))).statusCode, 404);
    assert.equal((await call("GET", "/interview", "admin")).statusCode, 404);
    assert.deepEqual(await stored(), []);
  });

  it("does not work before the CV result email is confirmed as sent", async () => {
    await sql("UPDATE niw_private.result_delivery SET sent_at=NULL WHERE application_id=$1", [people.tech.id]);
    assert.equal((await send("GET", "/interview", as(people.tech))).statusCode, 404);
    await sql("UPDATE niw_private.result_delivery SET sent_at=now() WHERE application_id=$1", [people.tech.id]);
    assert.equal((await send("GET", "/interview", as(people.tech))).statusCode, 200);
  });

  it("shows free times that suit all departments, and other times only as taken", async () => {
    const free = await addSlot("09:00");
    await addSlot("10:00", { unavailable: ["hr"] });
    await addSlot("11:00", { extra: true });
    await addSlot("09:00", { on: day(-1) });
    await book(people.marcom, await addSlot("12:00"));
    const r = await send("GET", "/interview", as(people.both));
    assert.equal(r.statusCode, 200, r.body);
    assert.ok(r.headers.ratelimit || r.headers["ratelimit-limit"], "rate limited");
    const { slotDeadlineAt, ...rest } = r.json();
    assert.ok(new Date(slotDeadlineAt) > new Date());
    assert.deepEqual(rest, {
      name: "Demo Both", departments: ["tech", "hr"], canChange: true, closedReason: null, mySlot: null,
      freeSlots: [{ id: free, startsAt: at("09:00"), endsAt: at("09:30") }],
      takenSlots: [{ startsAt: at("10:00"), endsAt: at("10:30") }, { startsAt: at("12:00"), endsAt: at("12:30") }],
    });
    assert.ok(!r.body.includes("Marcom") && !r.body.includes(people.marcom.id) && !r.body.includes(people.marcom.email));
    assert.equal((await look(people.tech)).freeSlots.length, 2); // HR does not matter for this person
  });

  it("lets the person choose and change, and frees the earlier slot", async () => {
    const [first, second] = [await addSlot("09:00", { room: "2.4.11" }), await addSlot("10:00")];
    const r = await choose(people.tech, first);
    assert.equal(r.statusCode, 200, r.body);
    // The room is told in the confirmation email, because staff may still change it.
    assert.deepEqual(r.json().mySlot, { id: first, startsAt: at("09:00"), endsAt: at("09:30"), room: null });
    assert.equal((await choose(people.tech, second)).json().mySlot.id, second);
    assert.deepEqual((await look(people.both)).freeSlots.map((s) => s.id), [first]);
    assert.equal((await schedule()).slots[1].booking.bookedBy, "applicant");
    assert.equal((await stored()).length, 1);
  });

  it("gives a slot to one of two people who choose it at the same moment", async () => {
    const slot = await addSlot("09:00");
    const answers = await Promise.all([choose(people.tech, slot), choose(people.both, slot)]);
    assert.deepEqual(answers.map((r) => r.statusCode).sort(), [200, 409]);
    assert.equal((await stored()).length, 1);
  });

  it("refuses every slot that is not offered, with one same answer", async () => {
    const taken = await addSlot("09:00");
    await book(people.marcom, taken);
    const notOffered = [
      taken, await addSlot("10:00", { unavailable: ["hr"] }), await addSlot("11:00", { extra: true }),
      await addSlot("09:00", { on: day(-1) }), "00000000-0000-4000-8000-000000000009",
    ];
    for (const slot of notOffered) await refused(() => choose(people.both, slot), 409, /^This time is not free any more\. Choose another one\.$/);
    await refused(() => choose(people.both, "abc"), 400, /slotId/);
  });

  it("closes at the deadline and opens again when Admin moves it", async () => {
    const [first, second] = [await addSlot("09:00"), await addSlot("10:00")];
    await setDeadline(new Date(Date.now() + 5000).toISOString());
    assert.equal((await choose(people.tech, first)).statusCode, 200);

    await sql("UPDATE niw_private.semester SET slot_deadline_at=clock_timestamp() WHERE is_current"); // this very moment
    await refused(() => choose(people.tech, second), 409, /sign-up deadline has passed/);
    const closed = await look(people.tech);
    assert.deepEqual([closed.canChange, closed.closedReason, closed.mySlot.id], [false, "deadlinePassed", first]);
    assert.deepEqual([closed.freeSlots, closed.takenSlots], [[], []]);

    await setDeadline(null);
    await refused(() => choose(people.tech, second), 409, /not open/);
    assert.equal((await look(people.tech)).closedReason, "noDeadline");

    await setDeadline(hours(1));
    assert.equal((await choose(people.tech, second)).statusCode, 200);
  });

  it("shows a slot that staff gave after the deadline", async () => {
    const backup = await addSlot("11:00", { extra: true });
    await setDeadline(hours(-1));
    await book(people.tech, backup);
    assert.equal((await look(people.tech)).mySlot.id, backup);
  });

  it("is read only once a department decided about the interview, and does not say what", async () => {
    const [first, second] = [await addSlot("09:00"), await addSlot("10:00")];
    await choose(people.marcom, first);
    await decide(people.marcom.id, "interview", "marcom", "rejected");
    await refused(() => choose(people.marcom, second), 409, /already being reviewed/);
    const r = await send("GET", "/interview", as(people.marcom));
    assert.deepEqual([r.json().closedReason, r.json().mySlot.id], ["interviewReviewed", first]);
    assert.ok(!/reject/i.test(r.body));
  });
});
