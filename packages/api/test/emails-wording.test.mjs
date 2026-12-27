// The default texts say word for word what the emails said before they could be edited (December 2026).
import { it } from "node:test";
import assert from "node:assert/strict";
import { composeConfirmation } from "../src/modules/interviews/interviews.emails.mjs";
import { composeResultEmail } from "../src/modules/recruitment/results.emails.mjs";
import { DEFAULT_SIGNATURE, DEFAULT_TEMPLATES } from "../src/modules/emails/emails.defaults.mjs";

const settings = { templates: DEFAULT_TEMPLATES, signature: { ...DEFAULT_SIGNATURE, clubName: "" } };
const person = { fullName: "Demo Minh An", departments: ["tech", "hr"], interviewLink: "https://workspace.example.org/interview#abc.def", slotDeadlineAt: "2027-01-20T16:59:00Z", accepted: "marcom" };
const interview = { ...person, startsAt: "2027-01-25T02:00:00Z", endsAt: "2027-01-25T02:30:00Z", room: "2.4.11", isUpdate: false };

const BEFORE = {
  cvPassed: {
    subject: "NEO Culture Tech: your CV passed / CV của bạn đã được duyệt",
    text: `Hi Demo Minh An,

Your CV passed for Tech / HR. Choose your interview time here:
https://workspace.example.org/interview#abc.def

You can choose or change it until Wednesday 20 January 2027, 23:59 (Vietnam time). This link is only for you, so please do not share it.

---

Chào Demo Minh An,

CV của bạn đã được duyệt cho Tech / HR. Hãy chọn giờ phỏng vấn tại:
https://workspace.example.org/interview#abc.def

Bạn có thể chọn hoặc đổi giờ đến 20/01/2027, 23:59 (giờ Việt Nam). Đường dẫn này chỉ dành riêng cho bạn, vui lòng không chia sẻ.`,
  },
  cvNotPassed: {
    subject: "NEO Culture Tech: your application result / Kết quả đơn ứng tuyển",
    text: `Hi Demo Minh An,

Thank you for applying. We cannot take your application further, so it ends here. Your personal data will be deleted after the recruitment round closes.

---

Chào Demo Minh An,

Cảm ơn bạn đã ứng tuyển. Rất tiếc đơn của bạn không được tiếp tục và kết thúc tại đây. Dữ liệu cá nhân của bạn sẽ bị xóa sau khi vòng tuyển kết thúc.`,
  },
  accepted: {
    subject: "NEO Culture Tech: welcome to the club / Chào mừng bạn đến với CLB",
    text: `Hi Demo Minh An,

Congratulations! You are accepted into Marcom. We will send your account details separately.

---

Chào Demo Minh An,

Chúc mừng bạn! Bạn đã được nhận vào ban Marcom. Chúng mình sẽ gửi thông tin tài khoản riêng.`,
  },
  notAccepted: {
    subject: "NEO Culture Tech: your application result / Kết quả đơn ứng tuyển",
    text: `Hi Demo Minh An,

Thank you for interviewing with us. We cannot offer you a place this semester, so your application ends here. Your personal data will be deleted after the recruitment round closes.

---

Chào Demo Minh An,

Cảm ơn bạn đã tham gia phỏng vấn. Rất tiếc chúng mình chưa thể nhận bạn trong học kỳ này và đơn của bạn kết thúc tại đây. Dữ liệu cá nhân của bạn sẽ bị xóa sau khi vòng tuyển kết thúc.`,
  },
  interviewConfirmation: {
    subject: "NEO Culture Tech: your interview is confirmed / Xác nhận lịch phỏng vấn",
    text: `Hi Demo Minh An,

Your interview with Tech / HR is confirmed:
- Date: Monday 25 January 2027
- Time: 09:00 to 09:30 (Vietnam time)
- Room: 2.4.11

If you need to change it, please contact the recruitment team.

---

Chào Demo Minh An,

Lịch phỏng vấn của bạn với Tech / HR đã được xác nhận:
- Ngày: 25/01/2027
- Giờ: 09:00 đến 09:30 (giờ Việt Nam)
- Phòng: 2.4.11

Nếu cần thay đổi, vui lòng liên hệ đội tuyển thành viên.`,
  },
};

const NOW = {
  cvPassed: composeResultEmail({ round: "cv", outcome: "pass", ...person }, settings),
  cvNotPassed: composeResultEmail({ round: "cv", outcome: "reject", ...person }, settings),
  accepted: composeResultEmail({ round: "interview", outcome: "accept", ...person }, settings),
  notAccepted: composeResultEmail({ round: "interview", outcome: "reject", ...person }, settings),
  interviewConfirmation: composeConfirmation(interview, settings),
};

for (const key of Object.keys(BEFORE))
  it(`${key}: the same subject and text as before`, () => {
    assert.equal(NOW[key].subject, BEFORE[key].subject);
    assert.equal(NOW[key].text, BEFORE[key].text + "\n"); // an empty signature adds nothing
  });
