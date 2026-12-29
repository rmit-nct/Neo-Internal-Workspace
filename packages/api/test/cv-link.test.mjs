// T5: short-lived signed links for the CV (preview and download), tracker task 1 step 4.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { as, cleanup, createApplication, openSemester, request, sampleCv } from "./helpers.mjs";

const issue = (who, id, disposition = "inline") =>
  request("POST", `/staff/applications/${id}/cv-link`, JSON.stringify({ disposition }), {
    ...(who ? as(who) : {}),
    "content-type": "application/json",
  });
// The link comes back as a full path; the test helper adds the /api/phase1 prefix itself.
const follow = (url, who = "admin") => request("GET", url.replace("/api/phase1", ""), null, who ? as(who) : {});

describe("CV links", () => {
  let tech, hr, cv;

  before(async () => {
    await openSemester();
    cv = await sampleCv("Link test CV");
    tech = await createApplication({ choice1: "technology" }, cv);
    hr = await createApplication({ choice1: "hr" }, cv);
  });
  after(cleanup);

  it("gives Admin an inline link that serves the PDF for the signed-in reviewer", async () => {
    const r = await issue("admin", tech.id);
    assert.equal(r.statusCode, 200);
    const { url, expiresAt } = r.json();
    assert.ok(Date.parse(expiresAt) > Date.now() && Date.parse(expiresAt) <= Date.now() + 61000);
    assert.equal((await follow(url, null)).statusCode, 401);
    assert.equal((await follow(url, "hr-manager")).statusCode, 404);
    const file = await follow(url);
    assert.equal(file.statusCode, 200);
    assert.equal(file.headers["content-type"], "application/pdf");
    assert.match(file.headers["content-disposition"], /^inline;/);
    assert.equal(file.headers["cache-control"], "no-store");
    assert.equal(file.headers["x-content-type-options"], "nosniff");
    assert.equal(file.headers["referrer-policy"], "no-referrer");
    assert.deepEqual(file.rawPayload, cv);
  });

  it("gives an attachment link for download", async () => {
    const { url } = (await issue("admin", tech.id, "attachment")).json();
    assert.match((await follow(url)).headers["content-disposition"], /^attachment;/);
  });

  it("applies the same role rule as the record itself", async () => {
    assert.equal((await issue("tech-manager", tech.id)).statusCode, 200);
    assert.equal((await issue("hr-manager", tech.id)).statusCode, 404);
    assert.equal((await issue("hr-manager", hr.id)).statusCode, 200);
    assert.equal((await issue("tech-member", tech.id)).statusCode, 403);
    assert.equal((await issue(null, tech.id)).statusCode, 401);
    assert.equal((await issue("admin", "not-an-id")).statusCode, 404);
  });

  it("rejects a link that was changed", async () => {
    const { url } = (await issue("admin", tech.id)).json();
    const tamper = (fn) => follow(fn(new URL(url, "http://x")));
    const swapParam = (key, value) => (u) => (u.searchParams.set(key, value), u.pathname + u.search);
    assert.equal((await tamper(swapParam("exp", String(Date.now() + 3600000)))).statusCode, 403);
    assert.equal((await tamper(swapParam("d", "attachment"))).statusCode, 403);
    assert.equal((await tamper(swapParam("sig", "0".repeat(64)))).statusCode, 403);
    assert.equal((await tamper((u) => u.pathname.replace(tech.id, hr.id) + u.search)).statusCode, 403);
    assert.equal((await follow(url.split("?")[0])).statusCode, 403);
  });

  it("stops working after it expires", async () => {
    process.env.NIW_CV_LINK_SECONDS = "-1";
    try {
      const { url } = (await issue("admin", tech.id)).json();
      const r = await follow(url);
      assert.equal(r.statusCode, 410);
      assert.ok(!r.body.includes("%PDF"));
    } finally {
      delete process.env.NIW_CV_LINK_SECONDS;
    }
  });
});
