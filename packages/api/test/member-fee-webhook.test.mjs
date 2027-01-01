import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import express from "express";
import { inject } from "light-my-request";
import { memberFeeWebhookRoutes, extractTransferReference } from "../member-fee-webhook.mjs";
import { configureFeeReferenceSeries, ensureMemberFee, readCurrentMemberFee } from "../member-fee.mjs";

test("transfer reference parser requires a complete unambiguous reference", () => {
  assert.equal(extractTransferReference("pay NCTSEMC2026T00001 thanks"), "NCTSEMC2026T00001");
  assert.equal(extractTransferReference("NCT0123456789ABCDEFABCD"), "NCT0123456789ABCDEFABCD");
  assert.equal(extractTransferReference("NCTSEMC2026T000010"), null);
  assert.equal(extractTransferReference("NCTSEMC2026T00001 NCTSEMC2026HR00001"), null);
});

test("SePay sandbox webhook checks authentication, routes payments by semester, and is idempotent", async () => {
  if (process.env.DATABASE_URL || process.env.NODE_ENV === "production") throw Error("Local tests only.");
  const dir = await mkdtemp(path.join(tmpdir(), "niw-sepay-"));
  const key = "test-only-webhook-key-with-32-characters";
  Object.assign(process.env, {
    NIW_LOCAL_DIR: dir, NIW_FEE_DEMO: "1", SEPAY_TEST_MODE: "1",
    SEPAY_TEST_BANK_BIN: "970416", SEPAY_TEST_ACCOUNT: "0000000000",
    SEPAY_TEST_VA: "SBSEPAY000000000001", SEPAY_WEBHOOK_KEY: key,
  });
  const { migrate } = await import("../migrate.mjs");
  const { connect } = await import("../database.mjs");
  try {
    await migrate();
    const { sql, close } = await connect();
    try {
      await sql(`INSERT INTO niw_private.semester(id,starts,ends,opened,is_current) VALUES
        ('first','2026-02-01','2026-05-31',false,false),('second','2026-10-01','2027-01-31',true,true)`);
      await configureFeeReferenceSeries(sql, { semesterId: "first", semesterCode: "A" });
      await configureFeeReferenceSeries(sql, { semesterId: "second", semesterCode: "C" });
      const [user] = await sql(`INSERT INTO niw_private.app_user(email,role,department_id)
        VALUES ('s0000001@rmit.edu.vn','member','tech') RETURNING id`);
      await sql(`INSERT INTO niw_private.roster_member(user_id, semester_id, department_id, full_name)
        SELECT u.id,s.id,u.department_id,'Synthetic member' FROM niw_private.app_user u
        CROSS JOIN niw_private.semester s WHERE u.role='member' ON CONFLICT DO NOTHING`);
      const oldFee = await ensureMemberFee(sql, { userId: user.id, semesterId: "first" });
      const fee = await ensureMemberFee(sql, { userId: user.id, semesterId: "second" });
      const app = express();
      app.use(express.json());
      memberFeeWebhookRoutes(app, { sql });
      const event = { id: 100, gateway: "ACB", accountNumber: process.env.SEPAY_TEST_ACCOUNT,
        subAccount: process.env.SEPAY_TEST_VA, referenceCode: "SBTEST100", code: null,
        content: fee.transferRef, transferType: "in", transferAmount: 150000 };
      const send = (payload, auth = `Apikey ${key}`) => inject(app, { method: "POST",
        url: "/webhooks/sepay/member-fee", payload,
        headers: { "content-type": "application/json", ...(auth ? { authorization: auth } : {}) } });
      const ack = async payload => {
        const result = await send(payload);
        assert.equal(result.statusCode, 200);
        assert.deepEqual(result.json(), { success: true });
      };
      const receipts = () => sql("SELECT transaction_id::text,fee_id,outcome FROM niw_private.member_fee_sepay_event ORDER BY transaction_id");
      assert.equal((await send(event, "")).statusCode, 401);
      assert.equal((await send(event, "Apikey wrong")).statusCode, 401);
      assert.equal((await send({ ...event, id: -1 })).statusCode, 400);
      process.env.NIW_FEE_DEMO = "0";
      assert.equal((await send(event)).statusCode, 503);
      process.env.NIW_FEE_DEMO = "1";
      assert.deepEqual(await receipts(), []);
      await ack({ ...event, id: 1, transferAmount: 149999 });
      await ack({ ...event, id: 2, accountNumber: "0000000009" });
      await ack({ ...event, id: 3, subAccount: null });
      await ack({ ...event, id: 4, subAccount: "SBSEPAY000000000009" });
      await ack({ ...event, id: 5, transferType: "out" });
      await ack({ ...event, id: 6, content: "invalid" });
      await ack({ ...event, id: 7, content: "NCTSEMC2026T99999" });
      await ack({ ...event, id: 8, content: `${fee.transferRef} ${oldFee.transferRef}` });
      await ack({ ...event, id: 9, referenceCode: "LIVE123" });
      await ack({ ...event, id: 10, gateway: "BIDV" });
      assert.equal((await readCurrentMemberFee(sql, user.id)).status, "unpaid");
      // A replay of an earlier ignored event cannot change its payment outcome.
      await ack({ ...event, id: 1 });
      assert.equal((await readCurrentMemberFee(sql, user.id)).status, "unpaid");
      await ack({ ...event, id: 11, content: oldFee.transferRef });
      assert.equal((await readCurrentMemberFee(sql, user.id)).status, "unpaid");
      // Even concurrent deliveries can settle the current fee only once.
      await Promise.all([ack(event), ack(event), ack({ ...event, id: 101 })]);
      const paid = await readCurrentMemberFee(sql, user.id);
      assert.equal(paid.status, "paid");
      assert.ok(paid.paidAt);
      await ack({ ...event, id: 102 });
      assert.deepEqual(await readCurrentMemberFee(sql, user.id), paid);
      const rows = await receipts();
      assert.equal(rows.length, 14);
      assert.equal(rows.filter(row => row.fee_id === fee.feeId && row.outcome === "matched").length, 1);
      assert.equal(rows.filter(row => row.fee_id === oldFee.feeId && row.outcome === "matched").length, 1);
    } finally { await close(); }
  } finally { await rm(dir, { recursive: true, force: true, maxRetries: 3 }); }
});
