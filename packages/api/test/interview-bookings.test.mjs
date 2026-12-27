// Staff book, move and remove people in the interview schedule, and note who came.
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { cleanup } from "./helpers.mjs";
import { call, day, hours, sql } from "./admin-desk.mjs";
import { addSlot, at, book, preparePeople, resetInterviews, schedule, setDeadline } from "./interview-desk.mjs";

const bookings = "/staff/interviews/bookings";
const NOBODY = "00000000-0000-4000-8000-000000000000";
const attend = (person, attendance, who = "admin") => call("PATCH", `${bookings}/${person.id}`, who, { attendance });
const remove = (person, who = "admin") => call("DELETE", `${bookings}/${person.id}`, who);
const mark = (slotId, department) => call("PUT", `/staff/interviews/slots/${slotId}/unavailable/${department}`, "admin", { unavailable: true });
const edit = (slotId, body) => call("PATCH", `/staff/interviews/slots/${slotId}`, "admin", body);
const stored = () => sql("SELECT application_id, slot_id, version FROM niw_private.interview_booking ORDER BY application_id");

/** Refused with this status and message, and every booking is as it was. */
async function refused(send, status, message) {
  const earlier = await stored();
  const r = await send();
  assert.equal(r.statusCode, status, r.body);
  assert.match(r.json().error, message);
  assert.deepEqual(await stored(), earlier);
}

describe("interview bookings by staff", () => {
  let people;
  before(async () => { people = await preparePeople(); });
  after(cleanup);
  beforeEach(resetInterviews);

  it("is for managers and Admin", async () => {
    const slot = await addSlot("09:00");
    for (const [method, body] of [["PUT", { slotId: slot }], ["PATCH", { attendance: "present" }], ["DELETE"]]) {
      const route = `${bookings}/${people.tech.id}`;
      assert.equal((await call(method, route, "tech-member", body)).statusCode, 403);
      assert.equal((await call(method, route, null, body)).statusCode, 401);
    }
    assert.deepEqual(await stored(), []);
  });

  it("books a person, and every manager sees who it is but not the application", async () => {
    const slot = await addSlot("09:00", { room: "2.4.11" });
    const r = await book(people.both, slot, "marcom-manager");
    assert.equal(r.statusCode, 200, r.body);
    assert.deepEqual(r.json(), {
      id: slot, startsAt: at("09:00"), endsAt: at("09:30"), room: "2.4.11", note: null, extra: false, unavailable: [],
      booking: {
        applicationId: people.both.id, name: "Demo Both", sid: people.both.email.slice(0, 8), departments: ["tech", "hr"],
        canOpen: false, attendance: "unknown", bookedBy: "staff", mailSentAt: null, mailNeedsUpdate: false, mailUnconfirmed: false,
      },
    });
    const canOpen = async (who) => (await schedule(who)).slots[0].booking.canOpen;
    assert.deepEqual([await canOpen("hr-manager"), await canOpen("admin")], [true, true]);
    assert.equal((await call("GET", "/staff/applications/" + people.both.id, "marcom-manager")).statusCode, 404);
  });

  it("does not undo what someone else changed since the page was loaded", async () => {
    const [first, second] = [await addSlot("09:00"), await addSlot("10:00")];
    const route = `${bookings}/${people.tech.id}`;
    const move = (slotId, fromSlotId) => call("PUT", route, "admin", { slotId, fromSlotId });
    assert.equal((await move(first, null)).statusCode, 200);
    // The page still shows this person without a slot, or in the other one.
    await refused(() => move(second, null), 409, /has another slot/);
    await refused(() => move(second, second), 409, /has another slot/);
    await refused(() => call("DELETE", `${route}?fromSlotId=${second}`, "admin"), 409, /has another slot/);
    for (const wrong of ["", "x"]) await refused(() => call("DELETE", `${route}?fromSlotId=${wrong}`, "admin"), 400, /fromSlotId/);
    await refused(() => move(second, "x"), 400, /fromSlotId/);

    assert.equal((await move(second, first)).statusCode, 200);
    assert.equal((await call("DELETE", `${route}?fromSlotId=${second}`, "admin")).statusCode, 204);
    await refused(() => move(first, second), 409, /has another slot/); // removed meanwhile
  });

  it("gives one slot to one person, also when two are booked at the same moment", async () => {
    const slot = await addSlot("09:00");
    const answers = await Promise.all([book(people.tech, slot), book(people.both, slot)]);
    assert.deepEqual(answers.map((r) => r.statusCode).sort(), [200, 409]);
    await refused(() => book(people.marcom, slot), 409, /already taken/);
    assert.equal((await stored()).length, 1);
  });

  it("moves a person instead of giving them a second slot, also after the deadline", async () => {
    const [first, second] = [await addSlot("09:00"), await addSlot("10:00")];
    await book(people.tech, first);
    await setDeadline(hours(-1));
    assert.equal((await schedule()).deadlinePassed, true);
    assert.equal((await book(people.tech, second, "hr-manager")).statusCode, 200);
    assert.deepEqual((await schedule()).slots.map((s) => s.booking?.name ?? null), [null, "Demo Tech"]);
    assert.equal((await book(people.tech, second)).statusCode, 200); // the same slot again changes nothing
    assert.equal((await stored())[0].version, 2);
  });

  it("needs a slot where all departments of the person are available", async () => {
    const slot = await addSlot("09:00", { unavailable: ["hr"] });
    await refused(() => book(people.both, slot), 409, /not available for all departments/);
    assert.equal((await book(people.tech, slot)).statusCode, 200);
    await refused(() => mark(slot, "tech"), 409, /has an interview with this department/);
    assert.deepEqual((await mark(slot, "marcom")).json().unavailable, ["hr", "marcom"]);
  });

  it("refuses people and slots that do not fit", async () => {
    const slot = await addSlot("09:00");
    await refused(() => book(people.rejected, slot), 409, /did not pass the CV round/);
    await refused(() => book({ id: NOBODY }, slot), 404, /Unknown application/);
    await refused(() => book({ id: "abc" }, slot), 404, /Unknown application/);
    await refused(() => book(people.tech, NOBODY), 404, /Unknown slot/);
    await refused(() => book(people.tech, "abc"), 400, /slotId/);
    const yesterday = await addSlot("09:00", { on: day(-1) });
    await refused(() => book(people.tech, yesterday), 409, /already started/);
    // The CV email is not confirmed as sent, so the decision may not be known to the person yet.
    await sql("UPDATE niw_private.result_delivery SET sent_at=NULL WHERE application_id=$1", [people.tech.id]);
    await refused(() => book(people.tech, slot), 409, /CV result email/);
    await sql("UPDATE niw_private.result_delivery SET sent_at=now() WHERE application_id=$1", [people.tech.id]);
  });

  it("protects a booked slot until the person is moved or removed", async () => {
    const slot = await addSlot("09:00");
    await book(people.tech, slot);
    await refused(() => call("DELETE", `/staff/interviews/slots/${slot}`, "admin"), 409, /Move or remove the booking first/);
    assert.equal((await remove(people.tech, "hr-manager")).statusCode, 204);
    await refused(() => remove(people.tech), 404, /has no slot/);
    assert.equal((await call("DELETE", `/staff/interviews/slots/${slot}`, "admin")).statusCode, 204);
  });

  it("notes who came, and forgets it when the person moves", async () => {
    const [first, second] = [await addSlot("09:00"), await addSlot("10:00")];
    await refused(() => attend(people.tech, "present"), 404, /has no slot/);
    await book(people.tech, first);
    for (const value of ["present", "absent", "unknown", "present"])
      assert.equal((await attend(people.tech, value, "marcom-manager")).json().booking.attendance, value);
    await refused(() => attend(people.tech, "late"), 400, /attendance must be/);
    assert.equal((await book(people.tech, second)).json().booking.attendance, "unknown");
  });

  it("shows that an emailed person needs an update after a new time, room or slot, and only then", async () => {
    const [first, second] = [await addSlot("09:00", { room: "A" }), await addSlot("10:00", { room: "A" })];
    const markSent = () => sql("UPDATE niw_private.interview_booking SET sent_version=version, sent_at=now()");
    const changed = (r) => r.json().booking.mailNeedsUpdate;
    await book(people.tech, first);
    await markSent();
    const same = await edit(first, { note: "Bring a laptop", extra: true, room: "A", startsAt: at("09:00") });
    assert.equal(changed(same), false);
    assert.ok(same.json().booking.mailSentAt);
    assert.equal(changed(await edit(first, { room: "B" })), true);
    await markSent();
    assert.equal(changed(await edit(first, { endsAt: at("09:45") })), true);
    await markSent();
    assert.equal(changed(await book(people.tech, second)), true);
  });

  it("lists who has no slot, and for whom no free slot suits all departments", async () => {
    const taken = await addSlot("09:00");
    await addSlot("10:00", { unavailable: ["hr"] });
    await addSlot("11:00", { extra: true });
    await addSlot("09:00", { on: day(-1) }); // over, so it does not count
    await book(people.marcom, taken);
    const { waiting } = await schedule("tech-manager");
    assert.deepEqual(waiting.map((p) => [p.name, p.freeSlots, p.freeBackupSlots]), [["Demo Tech", 1, 1], ["Demo Both", 0, 1]]);
    assert.deepEqual(waiting[1], {
      applicationId: people.both.id, name: "Demo Both", sid: people.both.email.slice(0, 8), departments: ["tech", "hr"],
      canOpen: true, cvResultSent: true, freeSlots: 0, freeBackupSlots: 1,
    });
  });
});
