// The interview schedule for staff: adding, changing and deleting slots, and unavailable departments.
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { cleanup, openSemester } from "./helpers.mjs";
import { call, day, patchSemester, sql } from "./admin-desk.mjs";

const DAY = day(5);
const at = (time, on = DAY) => new Date(`${on}T${time}:00+07:00`).toISOString();
const slots = "/staff/interviews/slots";
const bulk = (body, who = "tech-manager") =>
  call("POST", slots + "/bulk", who, { day: DAY, from: "09:00", to: "10:00", minutes: 30, ...body });
const add = (body, who = "admin") => call("POST", slots, who, { startsAt: at("09:00"), endsAt: at("09:30"), ...body });
const edit = (id, body, who = "admin") => call("PATCH", `${slots}/${id}`, who, body);
const mark = (id, department, unavailable, who = "admin") =>
  call("PUT", `${slots}/${id}/unavailable/${department}`, who, { unavailable });
const NOBODY = "00000000-0000-4000-8000-000000000000";

/** Refused with this status and message, and the schedule is as it was. */
async function refused(response, status, message) {
  const r = await response;
  assert.equal(r.statusCode, status, r.body);
  assert.match(r.json().error, message);
}
const count = async () => (await sql("SELECT count(*)::int AS n FROM niw_private.interview_slot"))[0].n;

describe("interview slots", () => {
  before(openSemester);
  after(cleanup);
  beforeEach(() => sql("DELETE FROM niw_private.interview_slot"));

  it("is for managers and Admin", async () => {
    const id = (await add()).json().id;
    const routes = [
      ["GET", "/staff/interviews"], ["POST", slots, {}], ["POST", slots + "/bulk", {}], ["PATCH", `${slots}/${id}`, {}],
      ["DELETE", `${slots}/${id}`], ["PUT", `${slots}/${id}/unavailable/tech`, { unavailable: true }],
    ];
    for (const [method, route, body] of routes) {
      const member = await call(method, route, "tech-member", body);
      assert.deepEqual([member.statusCode, member.json().error], [403, "Reviewer access required."], route);
      assert.equal((await call(method, route, null, body)).statusCode, 401, route);
    }
    assert.equal(await count(), 1);
  });

  it("adds many slots around lunch, in Vietnam time, and everyone sees the same schedule", async () => {
    const r = await bulk({ from: "11:00", to: "14:15", skipFrom: "12:00", skipTo: "13:00", room: " 2.4.11 " });
    assert.equal(r.statusCode, 201, r.body);
    assert.equal(r.json().created, 4);
    for (const who of ["admin", "tech-manager", "hr-manager"]) {
      const { slots: list, semesterId, slotDeadlineAt, deadlinePassed, waiting } = (await call("GET", "/staff/interviews", who)).json();
      // 14:00 to 14:30 does not fit before 14:15.
      assert.deepEqual(list.map((s) => s.startsAt), ["11:00", "11:30", "13:00", "13:30"].map((t) => at(t)));
      const { id, ...first } = list[0];
      assert.deepEqual(first, {
        startsAt: at("11:00"), endsAt: at("11:30"), room: "2.4.11", note: null, extra: false, unavailable: [], booking: null,
      });
      assert.deepEqual([semesterId, slotDeadlineAt, deadlinePassed, waiting], ["local-dev", null, false, []]);
    }
  });

  it("skips a slot that would run into lunch, and continues after it", async () => {
    await bulk({ from: "11:00", to: "14:00", minutes: 45, skipFrom: "12:00", skipTo: "13:00" });
    const list = (await call("GET", "/staff/interviews", "admin")).json().slots;
    assert.deepEqual(list.map((s) => s.startsAt), [at("11:00"), at("13:00")]); // 11:45 would end at 12:30
  });

  it("can fill the day from midnight to midnight in Vietnam", async () => {
    assert.equal((await bulk({ from: "00:00", to: "24:00", minutes: 240 })).json().created, 6);
    const [{ first, last }] = await sql("SELECT min(starts_at) AS first, max(ends_at) AS last FROM niw_private.interview_slot");
    assert.equal(first.toISOString(), at("00:00"));
    assert.equal(last.toISOString(), at("00:00", day(6)));
  });

  it("refuses a bulk request that is not clear, and saves none of it", async () => {
    await refused(bulk({ day: "2027-02-30" }), 400, /^day must be a date/);
    await refused(bulk({ from: "9:00" }), 400, /^from must be a time/);
    await refused(bulk({ from: "24:00" }), 400, /^from must be a time/);
    await refused(bulk({ from: "10:00", to: "09:00" }), 400, /from must be before to/);
    await refused(bulk({ minutes: 4 }), 400, /minutes must be a whole number from 5 to 240/);
    await refused(bulk({ minutes: "30" }), 400, /minutes must be/);
    await refused(bulk({ skipFrom: "12:00" }), 400, /skipFrom and skipTo/);
    await refused(bulk({ skipFrom: "13:00", skipTo: "12:00" }), 400, /skipFrom must be before skipTo/);
    await refused(bulk({ minutes: 90 }), 400, /No slot fits/);
    await refused(bulk({ room: "x".repeat(101) }), 400, /room must be text of at most 100/);
    await refused(bulk({ room: "a\u0000b" }), 400, /room must be text/);
    await refused(bulk({ minute: 30 }), 400, /Unknown field: minute/);
    await refused(bulk({ day: day(-1) }), 400, /already in the past/);
    assert.equal(await count(), 0);
  });

  it("adds one slot, also a backup slot over midnight", async () => {
    const r = await add({ startsAt: at("23:45"), endsAt: at("00:15", day(6)), extra: true, note: "Bring a laptop" });
    assert.equal(r.statusCode, 201, r.body);
    assert.deepEqual([r.json().extra, r.json().note, r.json().room], [true, "Bring a laptop", null]);
    await refused(add({ endsAt: at("09:00") }), 400, /from 5 to 240 minutes/);
    await refused(add({ startsAt: undefined }), 400, /startsAt/);
    await refused(add({ startsAt: "2027-01-05" }), 400, /startsAt must be a date and time with an offset/);
    await refused(add({ extra: "yes" }), 400, /extra must be true or false/);
  });

  it("allows two slots at the same time only in two different rooms", async () => {
    await bulk({ room: "2.4.11" });
    assert.equal((await bulk({ room: "2.4.12" })).statusCode, 201);
    await refused(bulk({ room: "2.4.11" }), 409, /09:00.*different room/);
    await refused(add({ startsAt: at("09:15"), endsAt: at("09:45") }), 409, /different room/); // no room
    await refused(add({ startsAt: at("09:15"), endsAt: at("09:45"), room: "2.4.12" }), 409, /different room/);
    assert.equal((await add({ startsAt: at("10:00"), endsAt: at("10:30") })).statusCode, 201); // right after is fine
    assert.equal(await count(), 5);
  });

  it("keeps slots after the sign-up deadline and before the interview results", async () => {
    const dates = { cvResultAt: null, slotDeadlineAt: at("08:00"), interviewResultAt: at("17:00") };
    assert.equal((await patchSemester(dates)).statusCode, 200);
    await refused(add({ startsAt: at("08:00"), endsAt: at("08:30") }), 400, /after the sign-up deadline/);
    await refused(add({ startsAt: at("16:45"), endsAt: at("17:15") }), 400, /before the interview result date/);
    assert.equal((await add({ startsAt: at("16:30"), endsAt: at("17:00") })).statusCode, 201);
    await sql("DELETE FROM niw_private.interview_slot");
    await patchSemester({ slotDeadlineAt: null, interviewResultAt: null });
  });

  it("changes only what was sent, with the same rules", async () => {
    const id = (await add({ room: "2.4.11", note: "A" })).json().id;
    await add({ startsAt: at("10:00"), endsAt: at("10:30"), room: "2.4.11" });
    const r = await edit(id, { room: "2.4.12", extra: true }, "hr-manager");
    assert.equal(r.statusCode, 200, r.body);
    assert.deepEqual([r.json().room, r.json().note, r.json().extra, r.json().startsAt], ["2.4.12", "A", true, at("09:00")]);
    assert.equal((await edit(id, { note: " " })).json().note, null);
    await refused(edit(id, { endsAt: at("10:15"), room: null }), 409, /different room/);
    await refused(edit(id, { endsAt: at("08:00") }), 400, /from 5 to 240 minutes/);
    await refused(edit(id, {}), 400, /at least one/);
    await refused(edit(NOBODY, { room: "1" }), 404, /Unknown slot/);
    await refused(edit("abc", { room: "1" }), 404, /Unknown slot/);
  });

  it("sets one room for many slots, and says why a slot was refused", async () => {
    const rooms = (body, who = "tech-manager") => call("PUT", "/staff/interviews/rooms", who, body);
    const [first, clashing, later] = [(await add()).json().id, (await add({ room: "B", startsAt: at("09:15"), endsAt: at("09:45") }, "admin")), (await add({ startsAt: at("10:00"), endsAt: at("10:30") })).json().id];
    assert.equal(clashing.statusCode, 409); // the first slot has no room yet
    assert.equal((await edit(first, { room: "A" })).statusCode, 200);
    const second = (await add({ room: "B", startsAt: at("09:15"), endsAt: at("09:45") })).json().id;

    const r = await rooms({ slotIds: [second, later, NOBODY], room: " a " });
    assert.equal(r.statusCode, 200, r.body);
    const [refusedClash, saved, unknown] = r.json().results;
    assert.deepEqual([refusedClash.slotId, saved, unknown], [second, { slotId: later, problem: null }, { slotId: NOBODY, problem: "Unknown slot." }]);
    assert.match(refusedClash.problem, /already a slot at/);
    const list = (await call("GET", "/staff/interviews", "admin")).json().slots;
    assert.deepEqual(list.map((slot) => slot.room), ["A", "B", "a"]);

    await refused(rooms({ slotIds: [first], room: "  " }), 400, /room is required/);
    for (const slotIds of [undefined, [], ["x"], Array(201).fill(first)]) await refused(rooms({ slotIds, room: "A" }), 400, /slotIds/);
    await refused(rooms({ slotIds: [first], room: "A" }, "tech-member"), 403, /Reviewer/);
  });

  it("deletes a free slot", async () => {
    const id = (await add()).json().id;
    assert.equal((await call("DELETE", `${slots}/${id}`, "tech-manager")).statusCode, 204);
    await refused(call("DELETE", `${slots}/${id}`, "admin"), 404, /Unknown slot/);
  });

  it("lets a manager mark only their own department unavailable, and Admin any", async () => {
    const id = (await add()).json().id;
    assert.deepEqual((await mark(id, "tech", true, "tech-manager")).json().unavailable, ["tech"]);
    assert.deepEqual((await mark(id, "tech", true, "tech-manager")).json().unavailable, ["tech"]); // again is fine
    await refused(mark(id, "hr", true, "tech-manager"), 403, /your own department/);
    assert.deepEqual((await mark(id, "hr", true)).json().unavailable, ["hr", "tech"]);
    assert.deepEqual((await mark(id, "tech", false)).json().unavailable, ["hr"]);
    await refused(mark(id, "finance", true), 404, /Unknown department/);
    await refused(mark(id, "tech", "yes"), 400, /unavailable must be true or false/);
    await refused(mark(NOBODY, "tech", true), 404, /Unknown slot/);
  });
});
