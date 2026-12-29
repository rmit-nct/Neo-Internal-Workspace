import test from "node:test";
import assert from "node:assert/strict";
import { applicantMailer } from "../applicant-mail.mjs";

test("applicant mail fails closed on incomplete or unsafe configurations", () => {
  const sandbox = { APPLICANT_MAIL_PROVIDER: "mailtrap", MAIL_FROM: "workspace@example.org",
    MAILTRAP_SMTP_USER: "fixture", MAILTRAP_SMTP_PASS: "fixture" };
  assert.equal(typeof applicantMailer({ ...sandbox, NIW_ENV: "staging", NODE_ENV: "production" }), "function");
  for (const env of [
    {}, { ...sandbox, NODE_ENV: "production" }, { ...sandbox, NIW_ENV: "production" },
    { ...sandbox, NIW_ENV: "development", NODE_ENV: "production" },
    { ...sandbox, MAILTRAP_SMTP_PASS: "" }, { ...sandbox, MAIL_FROM: "" },
    { APPLICANT_MAIL_PROVIDER: "file", DATABASE_URL: "configured" },
    { APPLICANT_MAIL_PROVIDER: "file", NIW_ENV: "staging" },
    { APPLICANT_MAIL_PROVIDER: "resend", MAIL_FROM: sandbox.MAIL_FROM },
  ]) assert.throws(() => applicantMailer(env));
});
