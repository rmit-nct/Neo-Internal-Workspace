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
