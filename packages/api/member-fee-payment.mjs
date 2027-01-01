import QRCode from "qrcode";
import { Banks, QRPay } from "vietnam-qr-pay";

// Only the isolated NIW Development project may display sandbox payment instructions on staging.
const STAGING_PROJECT = "grukonjscohehdwvunln";

function stagingSandbox(env) {
  if (env.NIW_ENV !== "staging" || env.SUPABASE_URL !== `https://${STAGING_PROJECT}.supabase.co`) return false;
  if (!URL.canParse(env.DATABASE_URL) || !/^SBSEPAY[A-Z0-9]+$/.test(env.SEPAY_TEST_VA ?? "")) return false;
  const db = new URL(env.DATABASE_URL);
  if (!["postgres:", "postgresql:"].includes(db.protocol) || db.pathname !== "/postgres" ||
      !["require", "verify-full"].includes(db.searchParams.get("sslmode")) ||
      [...db.searchParams.keys()].some(key => key !== "sslmode") || db.searchParams.getAll("sslmode").length !== 1) return false;
  return db.hostname === `db.${STAGING_PROJECT}.supabase.co` ||
    (db.hostname.endsWith(".pooler.supabase.com") && /^[a-z_][a-z0-9_]*$/.test(db.username.split(".")[0]) &&
      db.username.split(".").length === 2 && db.username.endsWith("." + STAGING_PROJECT));
}

// No implicit fallback to a real account or demo account. Use only a dedicated
// receiving VA created in SePay Test Mode. The parent account stays server-side.
export function readTestPaymentConfig(env = process.env) {
  const local = (!env.NIW_ENV || env.NIW_ENV === "development") && !env.DATABASE_URL && env.NODE_ENV !== "production";
  if (env.SEPAY_TEST_MODE !== "1" || (!local && !stagingSandbox(env))) return null;
  if (!local && (env.SEPAY_WEBHOOK_KEY?.trim().length ?? 0) < 32) return null;
  const bankBin = env.SEPAY_TEST_BANK_BIN?.trim();
  const account = env.SEPAY_TEST_ACCOUNT?.trim();
  const va = env.SEPAY_TEST_VA?.trim();
  const bank = Banks.find((entry) => entry.bin === bankBin && entry.vietQRStatus === 1);
  const validAccount = (value) => /^[A-Za-z0-9]{1,25}$/.test(value ?? "");
  if (!bank || !validAccount(account) || !validAccount(va) || account === va) return null;
  return { bankBin, bankName: bank.shortName, account, va,
    accountName: env.SEPAY_TEST_ACCOUNT_NAME?.trim() || null };
}

// Local settlement is opt-in. Hosted settlement additionally requires the pinned staging project.
export function readTestWebhookKey(env = process.env) {
  if (!readTestPaymentConfig(env) || (env.NIW_FEE_DEMO !== "1" && !stagingSandbox(env))) return null;
  const key = env.SEPAY_WEBHOOK_KEY;
  return typeof key === "string" && key.length >= 32 ? key : null;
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
  return { testMode: true, reconciliationEnabled: Boolean(readTestWebhookKey(env)), bankName: config.bankName, accountName: config.accountName,
    accountNumber: config.va, qrDataUrl };
}
