// The wording of the result emails. Only text: sending is in src/shared/mailer.mjs.

import { clockOf, dayInWords } from "../../shared/vietnam-time.mjs";

const NAMES = { tech: "Tech", hr: "HR", marcom: "Marcom" };
export const departmentName = (id) => NAMES[id] ?? id;

/**
 * The text of one result email, English first and Vietnamese below. The language of these emails is
 * still an open question for the team, and the Vietnamese needs a native reader. Someone who passed the
 * CV round also needs `interviewLink` (personal) and `slotDeadlineAt`.
 */
export function composeResultEmail({ round, outcome, fullName, departments = [], interviewLink, slotDeadlineAt, accepted = null }) {
  const names = departments.map(departmentName).join(" / ");
  const deadline = (language) => slotDeadlineAt && `${dayInWords(slotDeadlineAt, language)}, ${clockOf(slotDeadlineAt)}`;
  const email = {
    "cv:pass": {
      subject: "NEO Culture Tech: your CV passed / CV của bạn đã được duyệt",
      en: `Hi ${fullName},\n\nYour CV passed for ${names}. Choose your interview time here:\n${interviewLink}\n\nYou can choose or change it until ${deadline("en")} (Vietnam time). This link is only for you, so please do not share it.\n`,
      vi: `Chào ${fullName},\n\nCV của bạn đã được duyệt cho ${names}. Hãy chọn giờ phỏng vấn tại:\n${interviewLink}\n\nBạn có thể chọn hoặc đổi giờ đến ${deadline("vi")} (giờ Việt Nam). Đường dẫn này chỉ dành riêng cho bạn, vui lòng không chia sẻ.\n`,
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
