// Sending result emails. One function, `send`, so the release job does not care where mail goes:
//  - RESEND_API_KEY set: Resend, with an Idempotency-Key so a retried request cannot send twice.
//  - local development (no key): a .mail file in the local store, like the verification codes.
// Harry's contract names a shared sender; this is the one this branch uses until that exists.

import { writeFile } from "node:fs/promises";
import path from "node:path";
import { live, localDir } from "./database.mjs";

export async function send({ to, subject, text, key }) {
  if (process.env.RESEND_API_KEY) {
    const sent = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + process.env.RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": key,
      },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to, subject, text }),
      signal: AbortSignal.timeout(10000),
    });
    if (!sent.ok) throw Error("Mail rejected");
    return;
  }
  if (live) throw Error("Email unavailable");
  await writeFile(path.join(localDir, key + ".mail"), subject + "\n\n" + text, { mode: 0o600 });
}

const NAMES = { tech: "Tech", hr: "HR", marcom: "Marcom" };
export const departmentName = (id) => NAMES[id] ?? id;

/**
 * The text of one result email, English first and Vietnamese below. The language of these emails is
 * still an open question for the team, and the Vietnamese needs a native reader.
 */
export function compose({ round, outcome, fullName, departments = [], bookingLinks = {}, accepted = null }) {
  const names = departments.map(departmentName).join(" / ");
  const links = departments.map((d) => `- ${departmentName(d)}: ${bookingLinks[d]}`).join("\n");
  const email = {
    "cv:pass": {
      subject: "NEO Culture Tech: your CV passed / CV của bạn đã được duyệt",
      en: `Hi ${fullName},\n\nYour CV passed for ${names}. Book your interview here:\n${links}\n`,
      vi: `Chào ${fullName},\n\nCV của bạn đã được duyệt cho ${names}. Hãy đặt lịch phỏng vấn tại:\n${links}\n`,
    },
    "cv:reject": {
      subject: "NEO Culture Tech: your application result / Kết quả đơn ứng tuyển",
      en: `Hi ${fullName},\n\nThank you for applying. We cannot take your application further, so it ends here. Your personal data will be deleted after the recruitment round closes.\n`,
      vi: `Chào ${fullName},\n\nCảm ơn bạn đã ứng tuyển. Rất tiếc đơn của bạn không được tiếp tục và kết thúc tại đây. Dữ liệu cá nhân của bạn sẽ bị xóa sau khi vòng tuyển kết thúc.\n`,
    },
    "interview:accept": {
      subject: "NEO Culture Tech: welcome to the club / Chào mừng bạn đến với CLB",
      en: `Hi ${fullName},\n\nCongratulations! You are accepted into ${departmentName(accepted)}. We will send your account details separately.\n`,
      vi: `Chào ${fullName},\n\nChúc mừng bạn! Bạn đã được nhận vào ban ${departmentName(accepted)}. Chúng mình sẽ gửi thông tin tài khoản riêng.\n`,
    },
    "interview:reject": {
      subject: "NEO Culture Tech: your application result / Kết quả đơn ứng tuyển",
      en: `Hi ${fullName},\n\nThank you for interviewing with us. We cannot offer you a place this semester, so your application ends here. Your personal data will be deleted after the recruitment round closes.\n`,
      vi: `Chào ${fullName},\n\nCảm ơn bạn đã tham gia phỏng vấn. Rất tiếc chúng mình chưa thể nhận bạn trong học kỳ này và đơn của bạn kết thúc tại đây. Dữ liệu cá nhân của bạn sẽ bị xóa sau khi vòng tuyển kết thúc.\n`,
    },
  }[`${round}:${outcome}`];
  return { subject: email.subject, text: email.en + "\n---\n\n" + email.vi };
}
