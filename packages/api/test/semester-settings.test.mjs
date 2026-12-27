// Admin semester settings: GET and PATCH /staff/semester, and the older PATCH /staff/semester/results.
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { cleanup, createApplication, openSemester, request } from "./helpers.mjs";
import { call, getSemester, patchSemester, refused } from "./admin-desk.mjs";

const FULL = {
  semesterStart: "2027-02-22",
  starts: "2027-01-04",
  ends: "2027-01-10",
  opened: true,
  cvResultAt: "2027-01-15T09:00:00+07:00",
  interviewResultAt: "2027-01-25T09:00:00+07:00",
  bookingLinks: { tech: "https://example.org/tech", hr: "https://example.org/hr" },
  milestones: {
    kickstartAt: "2027-03-01T18:00:00+07:00",
    midtermShowcaseAt: "2027-04-01T18:00:00+07:00",
    demoDayAt: "2027-05-01T18:00:00+07:00",
  },
  firstMeeting: { at: "2027-02-25T18:30:00+07:00", room: " 2.4.12 ", agenda: "Welcome\nMeet your department" },
};
const SAVED = {
  id: "local-dev",
  semesterStart: "2027-02-22",
  starts: "2027-01-04",
  ends: "2027-01-10",
  opened: true,
  cvResultAt: "2027-01-15T02:00:00.000Z",
  slotDeadlineAt: null,
  interviewResultAt: "2027-01-25T02:00:00.000Z",
  bookingLinks: { tech: "https://example.org/tech", hr: "https://example.org/hr" },
  milestones: {
    kickstartAt: "2027-03-01T11:00:00.000Z",
    midtermShowcaseAt: "2027-04-01T11:00:00.000Z",
    demoDayAt: "2027-05-01T11:00:00.000Z",
  },
  firstMeeting: { at: "2027-02-25T11:30:00.000Z", room: "2.4.12", agenda: "Welcome\nMeet your department" },
};

describe("semester settings", () => {
  before(openSemester);
  after(cleanup);
  beforeEach(async () => {
    const r = await patchSemester(FULL);
    assert.equal(r.statusCode, 200, r.body);
  });

  it("is for Admin only", async () => {
    for (const [method, route] of [["GET", "/staff/semester"], ["PATCH", "/staff/semester"], ["PATCH", "/staff/semester/results"]]) {
      const body = method === "GET" ? undefined : { cvResultAt: null };
      for (const who of ["tech-manager", "tech-member"]) {
        const r = await call(method, route, who, body);
        assert.deepEqual([r.statusCode, r.json().error], [403, "Admin access required."]);
      }
      assert.equal((await call(method, route, null, body)).statusCode, 401);
    }
    assert.deepEqual(await getSemester(), SAVED);
  });

  it("saves every setting and returns them all, and the read answer is the same", async () => {
    assert.deepEqual((await patchSemester(FULL)).json(), SAVED);
    assert.deepEqual(await getSemester(), SAVED);
  });

  it("accepts its own answer again, so a form can send everything back", async () => {
    const { id, ...form } = await getSemester();
    assert.deepEqual((await patchSemester(form)).json(), SAVED);
  });

  it("changes only what was sent, also inside bookingLinks, milestones and firstMeeting", async () => {
    await patchSemester({ opened: false });
    await patchSemester({ bookingLinks: { marcom: "https://example.org/m" } });
    await patchSemester({ milestones: { demoDayAt: "2027-05-02T18:00:00+07:00" } });
    await patchSemester({ firstMeeting: { room: "Hall" } });
    assert.deepEqual(await getSemester(), {
      ...SAVED,
      opened: false,
      bookingLinks: { ...SAVED.bookingLinks, marcom: "https://example.org/m" },
      milestones: { ...SAVED.milestones, demoDayAt: "2027-05-02T11:00:00.000Z" },
      firstMeeting: { ...SAVED.firstMeeting, room: "Hall" },
    });
    await patchSemester({ bookingLinks: { marcom: null } });
  });

  it("clears optional values with null, one by one or a whole group", async () => {
    const one = await patchSemester({
      semesterStart: null, cvResultAt: null, interviewResultAt: null,
      bookingLinks: { tech: null }, milestones: { midtermShowcaseAt: null }, firstMeeting: { agenda: null, room: "  " },
    });
    assert.deepEqual(one.json(), {
      ...SAVED,
      semesterStart: null, cvResultAt: null, interviewResultAt: null,
      bookingLinks: { hr: "https://example.org/hr" },
      milestones: { ...SAVED.milestones, midtermShowcaseAt: null },
      firstMeeting: { at: SAVED.firstMeeting.at, room: null, agenda: null },
    });
    const all = (await patchSemester({ bookingLinks: null, milestones: null, firstMeeting: null })).json();
    assert.deepEqual(all.bookingLinks, {});
    assert.deepEqual(all.milestones, { kickstartAt: null, midtermShowcaseAt: null, demoDayAt: null });
    assert.deepEqual(all.firstMeeting, { at: null, room: null, agenda: null });
  });

  it("refuses unknown keys, wrong types and empty changes, and names the field", async () => {
    await refused({}, /at least one setting/);
    await refused([], /at least one setting|object/);
    await refused({ name: "x" }, /Unknown setting: name/);
    await refused({ milestones: { kickoffAt: null } }, /Unknown setting: milestones\.kickoffAt/);
    await refused({ firstMeeting: { place: "x" } }, /Unknown setting: firstMeeting\.place/);
    await refused({ bookingLinks: { finance: "https://example.org" } }, /Unknown department: finance/);
    await refused({ milestones: "soon" }, /milestones must be an object/);
    await refused({ opened: "yes" }, /opened/);
    await refused({ opened: null }, /opened/);
    await refused({ firstMeeting: { room: 5 } }, /firstMeeting\.room/);
    await refused({ firstMeeting: { agenda: "x".repeat(2001) } }, /firstMeeting\.agenda.*2000/);
    for (const name of ["starts", "ends"]) await refused({ [name]: null }, new RegExp(name));
    for (const name of ["starts", "ends", "semesterStart"])
      for (const value of ["2027-02-30", "05/01/2027", "2027-01-05T00:00:00Z", 5])
        await refused({ [name]: value }, new RegExp(name));
  });

  it("needs a real instant with an offset", async () => {
    for (const value of ["2027-01-20", "2027-01-20T09:00:00", "2027-02-30T09:00:00+07:00", "0000-01-01T00:00:00Z", "soon", 5]) {
      await refused({ cvResultAt: value }, /cvResultAt must be a date and time with an offset/);
      await refused({ milestones: { kickstartAt: value } }, /milestones\.kickstartAt must be/);
    }
    await refused({ firstMeeting: { at: "2027-02-25T18:30" } }, /firstMeeting\.at must be/);
  });

  it("refuses links that are not https", async () => {
    await refused({ bookingLinks: { tech: "http://example.org" } }, /https/);
    await refused({ bookingLinks: { tech: "javascript:alert(1)" } }, /https/);
    await refused({ bookingLinks: { tech: "example" } }, /web addresses/);
  });

  it("checks the dates as they would be after the change", async () => {
    await refused({ starts: "2027-01-11" }, /Registration start.*registration end/); // against the saved end
    await refused({ ends: "2027-01-03" }, /Registration start.*registration end/);
    await refused({ ends: "2027-01-15" }, /CV result date.*registration/); // against the saved CV date
    await refused({ interviewResultAt: "2027-01-15T08:59:59+07:00" }, /interview result date.*CV result date/);
    await refused({ cvResultAt: "2027-01-25T09:00:01+07:00" }, /interview result date.*CV result date/);
    // Moving both together is fine, although each alone would not be.
    const r = await patchSemester({ starts: "2027-06-01", ends: "2027-06-05", cvResultAt: "2027-06-08T09:00:00+07:00", interviewResultAt: null });
    assert.equal(r.statusCode, 200);
  });

  it("counts the last registration day in full, in Vietnam time", async () => {
    await refused({ cvResultAt: "2027-01-10T23:59:59+07:00" }, /CV result date/);
    await refused({ cvResultAt: "2027-01-10T16:59:59Z" }, /CV result date/);
    assert.equal((await patchSemester({ cvResultAt: "2027-01-11T00:00:00+07:00" })).statusCode, 200);
    assert.equal((await patchSemester({ cvResultAt: "2027-01-10T17:00:00Z" })).statusCode, 200);
    assert.equal((await patchSemester({ starts: "2027-01-10" })).statusCode, 200); // one day of registration
  });

  it("keeps the milestones in order, and skips the ones that are not set", async () => {
    await refused({ milestones: { midtermShowcaseAt: "2027-02-28T18:00:00+07:00" } }, /kick-start.*midterm showcase/i);
    await refused({ milestones: { demoDayAt: "2027-03-31T18:00:00+07:00" } }, /midterm showcase.*demo day/i);
    await refused({ milestones: { midtermShowcaseAt: null, demoDayAt: "2027-02-01T18:00:00+07:00" } }, /kick-start.*demo day/i);
    const same = FULL.milestones.kickstartAt;
    assert.equal((await patchSemester({ milestones: { midtermShowcaseAt: same, demoDayAt: same } })).statusCode, 200);
  });

  it("changes what the public registration answer says", async () => {
    await patchSemester({ opened: false });
    const { starts, ends, opened, accepting } = (await request("GET", "/semester")).json();
    assert.deepEqual({ starts, ends, opened, accepting }, { starts: "2027-01-04", ends: "2027-01-10", opened: false, accepting: false });
  });

  it("keeps the older results address working, and it saves into the same record", async () => {
    const r = await call("PATCH", "/staff/semester/results", "admin", { cvResultAt: "2027-01-16T09:00:00+07:00", bookingLinks: { hr: null } });
    assert.equal(r.statusCode, 200);
    const { cvResultAt, interviewResultAt, bookingLinks } = r.json();
    assert.deepEqual(
      { cvResultAt, interviewResultAt, bookingLinks },
      { cvResultAt: "2027-01-16T02:00:00.000Z", interviewResultAt: SAVED.interviewResultAt, bookingLinks: { tech: "https://example.org/tech" } },
    );
    assert.deepEqual((await getSemester()).milestones, SAVED.milestones);
  });
});
