// The shared middleware, through the real app where possible.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { inject } from "light-my-request";
import { as, cleanup, createApplication, openSemester, request } from "./helpers.mjs";
import { limiter } from "../src/middleware/rate-limit.mjs";
import { logUnexpectedErrors, requestId } from "../src/middleware/request-id.mjs";

process.env.CRON_SECRET = "z".repeat(40);
const json = { "content-type": "application/json" };

describe("middleware", () => {
  let id;
  before(async () => {
    await openSemester();
    id = (await createApplication({ choice1: "technology" })).id;
  });
  after(cleanup);

  const decide = (headers) =>
    request("PUT", `/staff/applications/${id}/decisions/cv/tech`, JSON.stringify({ note: "Hello" }), { ...as("tech-manager"), ...json, ...headers });

  it("refuses a staff change sent by another website, and allows our own pages and other clients", async () => {
    const refused = await decide({ "sec-fetch-site": "cross-site" });
    assert.equal(refused.statusCode, 403);
    assert.deepEqual(refused.json(), { error: "Cross-site request refused." });
    assert.equal((await decide({ "sec-fetch-site": "same-origin" })).statusCode, 200);
    assert.equal((await decide({})).statusCode, 200);
  });

  it("lets reading and the scheduled job through, whatever the header says", async () => {
    const cross = { "sec-fetch-site": "cross-site" };
    assert.equal((await request("GET", "/staff/rounds", null, { ...as("admin"), ...cross })).statusCode, 200);
    const job = await request("POST", "/jobs/release-results", "{}", { ...json, ...cross, "x-cron-secret": process.env.CRON_SECRET });
    assert.equal(job.statusCode, 200);
  });

  it("keeps the job closed when no secret is configured", async () => {
    const secret = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "too short";
    try {
      const r = await request("POST", "/jobs/release-results", "{}", { ...json, "x-cron-secret": "too short" });
      assert.equal(r.statusCode, 503);
    } finally {
      process.env.CRON_SECRET = secret;
    }
  });

  it("adds the security headers and a new request id to every answer, also to errors", async () => {
    const answers = [await request("GET", "/semester"), await request("GET", "/staff/me")];
    assert.deepEqual(answers.map((r) => r.statusCode), [200, 401]);
    for (const { headers } of answers) {
      assert.equal(headers["x-content-type-options"], "nosniff");
      assert.equal(headers["referrer-policy"], "no-referrer");
      assert.equal(headers["x-frame-options"], "SAMEORIGIN");
      assert.match(headers["x-request-id"], /^[0-9a-f-]{36}$/);
    }
    assert.notEqual(answers[0].headers["x-request-id"], answers[1].headers["x-request-id"]);
  });

  it("serves the CV link as a PDF that our own pages may show", async () => {
    const link = await request("POST", `/staff/applications/${id}/cv-link`, "{}", { ...as("admin"), ...json });
    const r = await request("GET", link.json().url.replace("/api/phase1", ""), null, { ...as("admin"), "sec-fetch-site": "same-origin" });
    assert.equal(r.statusCode, 200);
    assert.equal(r.headers["content-type"], "application/pdf");
    assert.equal(r.headers["content-disposition"], 'inline; filename="cv.pdf"');
    assert.equal(r.headers["x-frame-options"], "SAMEORIGIN");
    assert.equal(r.rawPayload.subarray(0, 5).toString(), "%PDF-");
  });

  it("logs an unexpected error with the request id and without personal data", async (t) => {
    const log = t.mock.method(console, "error", () => {});
    const app = express();
    app.use(requestId);
    app.get("/broken", () => { throw Error("value s1234567@rmit.edu.vn is wrong"); });
    app.get("/missing", () => { throw Object.assign(Error("Not here"), { status: 404 }); });
    app.use(logUnexpectedErrors);
    app.use((err, req, res, next) => res.status(err.status ?? 500).end());

    await inject(app, { method: "GET", url: "/missing" });
    assert.equal(log.mock.callCount(), 0);
    const r = await inject(app, { method: "GET", url: "/broken?sig=secret-signature" });
    assert.equal(log.mock.callCount(), 1);
    const entry = JSON.stringify(log.mock.calls[0].arguments);
    assert.ok(entry.includes(r.headers["x-request-id"]));
    assert.equal(/s1234567|secret-signature/.test(entry), false);
  });

  it("counts requests per signed-in person, and per address before the sign-in", async () => {
    const app = express();
    app.use((req, res, next) => { if (req.get("who")) req.staff = { id: req.get("who") }; next(); });
    app.use(limiter(1), (req, res) => res.end());
    const get = async (who, remoteAddress) =>
      (await inject(app, { method: "GET", url: "/", headers: who ? { who } : {}, remoteAddress })).statusCode;
    assert.deepEqual([await get("a", "10.0.0.1"), await get("a", "10.0.0.2")], [200, 429]); // one person, two addresses
    assert.equal(await get("b", "10.0.0.1"), 200); // another person on the same address
    assert.deepEqual([await get(null, "10.0.0.1"), await get(null, "10.0.0.1")], [200, 429]);
    assert.deepEqual([await get(null, "2001:db8::1"), await get(null, "2001:db8::2")], [200, 429]); // one IPv6 network
  });
});
