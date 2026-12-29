import { writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";

export function applicantMailer(env, localDir) {
  const stage = env.NIW_ENV || (env.NODE_ENV === "production" ? "production" : "development");
  const provider = env.APPLICANT_MAIL_PROVIDER || "resend";
  if (!["development", "staging", "production"].includes(stage) ||
      (env.NODE_ENV === "production" && stage === "development"))
    throw Error("Invalid NIW_ENV for applicant mail.");

  if (provider === "file" && stage === "development" && !env.DATABASE_URL)
    return (email, code) => writeFile(path.join(localDir, email + ".mail"), code, { mode: 0o600 });

  const from = env.MAIL_FROM?.trim();
  if (!from || /[\r\n]/.test(from)) throw Error("Set MAIL_FROM for applicant mail.");
  let send;
  if (provider === "resend" && env.RESEND_API_KEY?.trim()) {
    send = async message => {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify(message),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw Error("Mail rejected.");
    };
  } else if (provider === "mailtrap" && stage !== "production" &&
             env.MAILTRAP_SMTP_USER?.trim() && env.MAILTRAP_SMTP_PASS?.trim()) {
    const host = env.MAILTRAP_SMTP_HOST || "sandbox.smtp.mailtrap.io";
    const port = Number(env.MAILTRAP_SMTP_PORT || 2525);
    if (host !== "sandbox.smtp.mailtrap.io" || ![587, 2525].includes(port))
      throw Error("Invalid Mailtrap Sandbox SMTP endpoint.");
    const smtp = nodemailer.createTransport({
      host, port, secure: false, requireTLS: true,
      auth: { user: env.MAILTRAP_SMTP_USER, pass: env.MAILTRAP_SMTP_PASS },
      connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
    });
    send = message => smtp.sendMail(message);
  } else {
    throw Error("Invalid applicant mail provider, environment or credentials.");
  }
  return (to, code) => send({ from, to, subject: "Your NCT application verification code",
    text: "Your code is " + code + ". It expires in 10 minutes." });
}
