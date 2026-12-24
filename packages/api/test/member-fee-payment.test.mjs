import assert from "node:assert/strict";
import test from "node:test";
import { QRPay } from "vietnam-qr-pay";
import { buildFeeVietQr, readFeePayment, readTestPaymentConfig } from "../member-fee-payment.mjs";

const env = {
  SEPAY_TEST_MODE: "1", SEPAY_TEST_BANK_BIN: "970448",
  SEPAY_TEST_ACCOUNT: "0000000000", SEPAY_TEST_VA: "0000000001",
};
const fee = { status: "unpaid", amountVnd: 150000, transferRef: "NCTSEMC2026T00001" };

test("test QR encodes the exact database amount, reference and receiving VA", async () => {
  const config = readTestPaymentConfig(env);
  const parsed = new QRPay(buildFeeVietQr(fee, config));
  assert.equal(parsed.isValid, true);
  assert.equal(parsed.amount, "150000");
  assert.equal(parsed.consumer.bankBin, env.SEPAY_TEST_BANK_BIN);
  assert.equal(parsed.consumer.bankNumber, env.SEPAY_TEST_VA);
  assert.equal(parsed.additionalData.purpose, fee.transferRef);
  const payment = await readFeePayment(fee, env);
  assert.equal(payment.accountNumber, env.SEPAY_TEST_VA);
  assert.match(payment.qrDataUrl, /^data:image\/png;base64,/);
  assert.equal(Object.hasOwn(payment, "account"), false);
});

test("QR stays disabled for missing configuration, invalid VA, or paid fees", async () => {
  assert.equal(await readFeePayment(fee, {}), null);
  assert.equal(await readFeePayment(fee, { ...env, SEPAY_TEST_MODE: "0" }), null);
  assert.equal(await readFeePayment(fee, { ...env, SEPAY_TEST_VA: "" }), null);
  assert.equal(await readFeePayment(fee, { ...env, SEPAY_TEST_VA: env.SEPAY_TEST_ACCOUNT }), null);
  assert.equal(await readFeePayment(fee, { ...env, SEPAY_TEST_BANK_BIN: "000000" }), null);
  assert.equal(await readFeePayment({ ...fee, status: "paid" }, env), null);
  assert.equal(await readFeePayment(null, env), null);
});
