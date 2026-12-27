// The wording of the interview confirmation. Only text: sending is in src/shared/mailer.mjs.

import { clockOf, dayInWords } from "../../shared/vietnam-time.mjs";
import { departmentName } from "../recruitment/results.emails.mjs";

/**
 * English first and Vietnamese below, like the result emails. The Vietnamese needs a native reader.
 * `isUpdate` means that this person was sent another time or room before.
 */
export function composeConfirmation({ fullName, departments, startsAt, endsAt, room, isUpdate }) {
  const names = departments.map(departmentName).join(" / ");
  const [from, to] = [clockOf(startsAt), clockOf(endsAt)];
  const en = `Hi ${fullName},

${isUpdate ? "Your interview has changed. This message replaces the earlier one.\n\n" : ""}Your interview with ${names} is confirmed:
- Date: ${dayInWords(startsAt, "en")}
- Time: ${from} to ${to} (Vietnam time)
- Room: ${room}

If you need to change it, please contact the recruitment team.
`;
  const vi = `Chào ${fullName},

${isUpdate ? "Lịch phỏng vấn của bạn đã thay đổi. Email này thay thế email trước.\n\n" : ""}Lịch phỏng vấn của bạn với ${names} đã được xác nhận:
- Ngày: ${dayInWords(startsAt, "vi")}
- Giờ: ${from} đến ${to} (giờ Việt Nam)
- Phòng: ${room}

Nếu cần thay đổi, vui lòng liên hệ đội tuyển thành viên.
`;
  return {
    subject: isUpdate
      ? "NEO Culture Tech: your interview has changed / Lịch phỏng vấn đã thay đổi"
      : "NEO Culture Tech: your interview is confirmed / Xác nhận lịch phỏng vấn",
    text: en + "\n---\n\n" + vi,
  };
}
