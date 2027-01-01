import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, test } from "node:test";
import { sql } from "./admin-desk.mjs";
import { fixture, request, as, cleanup } from "./helpers.mjs";
import { configureFeeReferenceSeries, ensureMemberFee } from "../member-fee.mjs";
import { readTestWebhookKey } from "../member-fee-payment.mjs";

after(cleanup);
const sandbox = {
  SEPAY_TEST_MODE: "1", SEPAY_TEST_BANK_BIN: "970416",
  SEPAY_TEST_ACCOUNT: "0000000000", SEPAY_TEST_VA: "SBSEPAY000000000001",
  SEPAY_WEBHOOK_KEY: randomBytes(32).toString("hex"),
};
test("hosted sandbox requires a matching isolated project, explicit stage, sandbox VA and credentials", () => {
  const ref = "grukonjscohehdwvunln";
  const env = { ...sandbox, NIW_ENV: "staging", NODE_ENV: "production",
    SUPABASE_URL: `https://${ref}.supabase.co`,
    DATABASE_URL: `postgresql://niw_runtime.${ref}@aws-0-eu-west-1.pooler.supabase.com/postgres?sslmode=require` };
  assert.equal(readTestWebhookKey(env), sandbox.SEPAY_WEBHOOK_KEY);
  for (const changes of [{ NIW_ENV: "production" }, { SUPABASE_URL: "" }, { SEPAY_TEST_MODE: "0" },
    { DATABASE_URL: env.DATABASE_URL.replace(ref, "other") }, { DATABASE_URL: "" },
    { DATABASE_URL: env.DATABASE_URL + "&host=elsewhere" }, { SEPAY_WEBHOOK_KEY: "" }, { SEPAY_TEST_VA: "123456" }]) {
    assert.equal(readTestWebhookKey({ ...env, ...changes }), null);
  }
});

test("member OTP, semester roster, sandbox QR, payment receipt and authenticated fee refresh", async () => {
  Object.assign(process.env, sandbox, { NIW_FEE_DEMO: "1" });
  const { email } = fixture.users["tech-member"];
  const json = { "content-type": "application/json" };
  const post = (url, body, headers = {}) => request("POST", url, JSON.stringify(body), { ...json, ...headers });
  assert.equal((await request("GET", "/staff/member-fee")).statusCode, 401);
  assert.equal((await post("/auth/otp", { email })).statusCode, 202);
  const signin = await post("/auth/verify", { email, code: fixture.codes.get(email) });
  assert.equal(signin.statusCode, 200);
  const session = { cookie: signin.headers["set-cookie"].map(c => c.split(";")[0]).join("; ") };
  const me = (await request("GET", "/staff/me", null, session)).json();
  assert.notEqual(me.id, fixture.users["tech-member"].id);
  const [{ id: semesterId }] = await sql("SELECT id FROM niw_private.semester WHERE is_current");
  await configureFeeReferenceSeries(sql, { semesterId, semesterCode: "C" });
  await assert.rejects(ensureMemberFee(sql, { userId: me.id, semesterId }), /roster/);
  const member = await post("/staff/members", { fullName: "Synthetic member", email, dept: "tech" }, as("tech-manager"));
  assert.ok([200,201].includes(member.statusCode), member.body);
  const fee = await ensureMemberFee(sql, { userId: me.id, semesterId });
  const get = async () => (await request("GET", "/staff/member-fee", null, session)).json();
  const before = await get();
  assert.equal(before.fee.status, "unpaid");
  assert.match(before.payment.qrDataUrl, /^data:image\/png;base64,/);
  assert.equal((await request("GET", "/staff/member-fee?userId=" + me.id, null, as("hr-member"))).json().fee, null);
  const event = { id: 800, gateway: "ACB", accountNumber: sandbox.SEPAY_TEST_ACCOUNT,
    subAccount: sandbox.SEPAY_TEST_VA, referenceCode: "SBTEST800", content: fee.transferRef,
    transferType: "in", transferAmount: 150000 };
  const sent = await post("/webhooks/sepay/member-fee", event, { authorization: "Apikey " + sandbox.SEPAY_WEBHOOK_KEY });
  assert.equal(sent.statusCode, 200);
  const afterPayment = await get();
  assert.equal(afterPayment.fee.status, "paid");
  assert.ok(afterPayment.fee.paidAt);
  assert.equal(afterPayment.payment, null);
  assert.equal((await request("DELETE", "/staff/members/" + me.id, null, as("admin"))).statusCode, 409);
});
