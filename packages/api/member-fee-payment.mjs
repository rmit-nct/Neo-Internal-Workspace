import QRCode from "qrcode";
import { Banks, QRPay } from "vietnam-qr-pay";

// No implicit fallback to a real account or demo account. Use only a dedicated
// receiving VA created in SePay Test Mode. The parent account stays server-side.
export function readTestPaymentConfig(env = process.env) {
  if (env.SEPAY_TEST_MODE !== "1") return null;
  const bankBin = env.SEPAY_TEST_BANK_BIN?.trim();
  const account = env.SEPAY_TEST_ACCOUNT?.trim();
  const va = env.SEPAY_TEST_VA?.trim();
  const bank = Banks.find((entry) => entry.bin === bankBin && entry.vietQRStatus === 1);
  const validAccount = (value) => /^[A-Za-z0-9]{1,25}$/.test(value ?? "");
  if (!bank || !validAccount(account) || !validAccount(va) || account === va) return null;
  return { bankBin, bankName: bank.shortName, account, va,
    accountName: env.SEPAY_TEST_ACCOUNT_NAME?.trim() || null };
}

export function buildFeeVietQr(fee, config) {
  return QRPay.initVietQR({
    bankBin: config.bankBin,
    bankNumber: config.va,
    amount: String(fee.amountVnd),
    purpose: fee.transferRef,
  }).build();
}

export async function readFeePayment(fee, env = process.env) {
  if (fee?.status !== "unpaid") return null;
  const config = readTestPaymentConfig(env);
  if (!config) return null;
  const qrDataUrl = await QRCode.toDataURL(buildFeeVietQr(fee, config), {
    margin: 4, width: 320, errorCorrectionLevel: "M",
  });
  return { testMode: true, bankName: config.bankName, accountName: config.accountName,
    accountNumber: config.va, qrDataUrl };
}
