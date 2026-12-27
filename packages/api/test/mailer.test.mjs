// The mailer keeps below the limit of the email provider. `fetch` is replaced: nothing leaves the test.
import { it } from "node:test";
import assert from "node:assert/strict";

it("starts emails to the provider at least 200 ms apart, also when they are sent at once", async (t) => {
  const { send } = await import("../src/shared/mailer.mjs");
  const starts = [];
  t.mock.method(globalThis, "fetch", async () => { starts.push(performance.now()); return { ok: true }; });
  process.env.RESEND_API_KEY = "test-only";
  try {
    await Promise.all([1, 2, 3].map((n) => send({ to: "demo@example.com", subject: "s", text: "t", key: "k" + n })));
  } finally {
    delete process.env.RESEND_API_KEY;
  }
  assert.equal(starts.length, 3);
  assert.ok(starts[2] - starts[0] >= 370, String(starts[2] - starts[0])); // timers may be a little early
});

it("gives the provider the text, the HTML and the logo, and without HTML the same request as before", async (t) => {
  const { send } = await import("../src/shared/mailer.mjs");
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, options) => { requests.push(options); return { ok: true }; });
  Object.assign(process.env, { RESEND_API_KEY: "test-only", MAIL_FROM: "club@example.org" });
  const email = { to: "demo@example.com", subject: "s", text: "t" };
  const attachments = [{ filename: "logo.png", content: "AAAA", content_type: "image/png", content_id: "logo" }];
  try {
    await send({ ...email, html: "<p>t</p>", attachments, key: "k-1" });
    await send({ ...email, key: "k-2" });
  } finally {
    delete process.env.RESEND_API_KEY;
    delete process.env.MAIL_FROM;
  }
  const bodies = requests.map((r) => JSON.parse(r.body));
  assert.deepEqual(bodies[0], { from: "club@example.org", ...email, html: "<p>t</p>", attachments });
  assert.deepEqual(bodies[1], { from: "club@example.org", ...email });
  assert.deepEqual(requests.map((r) => r.headers["Idempotency-Key"]), ["k-1", "k-2"]);
});
