import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";
import { inject } from "light-my-request";

test("fee API requires staff authentication and returns only the current actor's fee", async () => {
  if (process.env.NODE_ENV === "production" || process.env.DATABASE_URL) throw Error("Local tests only.");
  const dir = await mkdtemp(path.join(tmpdir(), "niw-fee-routes-"));
  process.env.NIW_LOCAL_DIR = dir;
  process.env.NIW_FEE_DEMO = "1";
  process.env.NIW_FEE_DEMO_SEMESTER_CODE = "C";
  process.env.API_ONLY = "1";
  process.env.NIW_IN_PROCESS_TEST = "1";
  process.env.SEPAY_TEST_MODE = "0";
  try {
    const { migrate } = await import("../migrate.mjs");
    const { seedDevelopment } = await import("../seed-dev.mjs");
    const { seedMemberFeeDemo } = await import("../seed-member-fee-demo.mjs");
    await migrate();
    await seedDevelopment();
    await seedMemberFeeDemo();
    const { app } = await import("../server.mjs");
    assert.equal((await inject(app, { method: "POST", url: "/api/phase1/webhooks/sepay/member-fee" })).statusCode, 503);
    const accounts = Object.fromEntries((await readFile(path.join(dir,"test-accounts.txt"), "utf8")).split("\n").map(line => line.split(" ")));
    const request = (name, query = "") => inject(app, {
      method: "GET", url: "/api/phase1/staff/member-fee" + query,
      headers: name ? { authorization: "Basic " + Buffer.from(`${name}:${accounts[name]}`).toString("base64") } : {},
    });
    assert.equal((await request()).statusCode, 401);
    const tech = await request("tech-member");
    assert.equal(tech.statusCode, 200);
    const unpaid = tech.json();
    assert.equal(unpaid.demo, true);
    assert.equal(unpaid.fee.status, "unpaid");
    assert.equal(unpaid.fee.amountVnd, 150000);
    assert.match(unpaid.fee.transferRef, /^NCTSEMC[0-9]{4}T00001$/);
    assert.equal(unpaid.payment, null);
    const hr = (await request("hr-member")).json();
    assert.equal(hr.fee.status, "paid");
    assert.match(hr.fee.transferRef, /^NCTSEMC[0-9]{4}HR00001$/);
    assert.notEqual(hr.fee.feeId, unpaid.fee.feeId);
    assert.deepEqual((await request("tech-member", "?userId=" + hr.fee.userId)).json(), unpaid);
    assert.deepEqual((await request("admin")).json(), { fee: null, demo: false, payment: null });
    assert.deepEqual((await request("marcom-member")).json(), { fee: null, demo: false, payment: null });
    Object.assign(process.env, {
      SEPAY_TEST_MODE: "1", SEPAY_TEST_BANK_BIN: "970448",
      SEPAY_TEST_ACCOUNT: "0000000000", SEPAY_TEST_VA: "0000000001",
      SEPAY_TEST_ACCOUNT_NAME: "TEST FIXTURE",
    });
    const configured = (await request("tech-member")).json();
    assert.deepEqual(configured.fee, unpaid.fee);
    assert.equal(configured.payment.testMode, true);
    assert.equal(configured.payment.accountNumber, "0000000001");
    assert.match(configured.payment.qrDataUrl, /^data:image\/png;base64,/);
    assert.equal(Object.hasOwn(configured.payment, "account"), false);
    assert.equal((await request("hr-member")).json().payment, null);
    assert.equal((await request("admin")).json().payment, null);
    assert.equal((await request()).statusCode, 401);
    process.env.NIW_FEE_DEMO = "0";
    assert.deepEqual((await request("tech-member")).json(), { fee: null, demo: false, payment: null });
  } finally {
    await rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
  }
});
