// The accepted applicants handed to Membership: only after the interview result went out.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { as, cleanup, createApplication, openSemester, request } from "./helpers.mjs";

process.env.CRON_SECRET = "y".repeat(40);
const json = { "content-type": "application/json" };
const put = (who, id, round, department, body) =>
  request("PUT", `/staff/applications/${id}/decisions/${round}/${department}`, JSON.stringify(body), { ...as(who), ...json });
const cron = (round) => request("POST", "/jobs/release-results", JSON.stringify({ round }), { ...json, "x-cron-secret": process.env.CRON_SECRET });
const accepted = async (who = "admin") => request("GET", "/staff/handoff/accepted", null, as(who));
const hours = (h) => new Date(Date.now() + h * 3600_000).toISOString();

describe("handoff to Membership", () => {
  let both, rejected;
  before(async () => {
    await openSemester();
    await request("PATCH", "/staff/semester/results", JSON.stringify({
      cvResultAt: hours(-2), interviewResultAt: hours(-1),
      bookingLinks: { tech: "https://example.org/t", hr: "https://example.org/h" },
    }), { ...as("admin"), ...json });
    both = (await createApplication({ choice1: "hr", choice2: "technology", fullName: "Trần Thị B" })).id;
    rejected = (await createApplication({ choice1: "technology" })).id;
    await put("hr-manager", both, "cv", "hr", { status: "approved" });
    await put("tech-manager", both, "cv", "tech", { status: "approved" });
    await put("tech-manager", rejected, "cv", "tech", { status: "approved" });
  });
  after(cleanup);

  it("is Admin only", async () => {
    assert.equal((await accepted("hr-manager")).statusCode, 403);
    assert.equal((await accepted("tech-member")).statusCode, 403);
    assert.equal((await request("GET", "/staff/handoff/accepted")).statusCode, 401);
  });

  it("lists nobody until the interview result has been sent", async () => {
    await cron("cv");
    await put("hr-manager", both, "interview", "hr", { status: "approved" });
    await put("tech-manager", both, "interview", "tech", { status: "approved" });
    await put("tech-manager", rejected, "interview", "tech", { status: "rejected" });
    assert.deepEqual((await accepted()).json().accepted, []); // decided, but not yet told
    assert.equal((await cron("interview")).json().results[0].state, "sent");
  });

  it("lists the accepted applicant with the 1st choice department, and not the rejected one", async () => {
    const body = (await accepted()).json();
    assert.equal(body.accepted.length, 1);
    const [a] = body.accepted;
    assert.deepEqual([a.applicationId, a.department, a.fullName, a.semesterId], [both, "hr", "Trần Thị B", body.semesterId]);
    assert.match(a.email, /^s\d{7}@rmit\.edu\.vn$/);
    assert.deepEqual(Object.keys(a).sort(), ["applicationId", "department", "email", "fullName", "semesterId"]);
  });
});
