// The texts that are used until Admin changes them, English first and Vietnamese below. The Vietnamese
// needs a native reader. How to write a message is explained in emails.format.mjs.

export const DEFAULT_TEMPLATES = {
  cvPassed: {
    subject: "NEO Culture Tech: your CV passed / CV của bạn đã được duyệt",
    message: `Hi {name},

Your CV passed for {departments}. Choose your interview time here:
{link}

You can choose or change it until {deadline} (Vietnam time). This link is only for you, so please do not share it.

---

Chào {name},

CV của bạn đã được duyệt cho {departments}. Hãy chọn giờ phỏng vấn tại:
{link}

Bạn có thể chọn hoặc đổi giờ đến {deadlineVi} (giờ Việt Nam). Đường dẫn này chỉ dành riêng cho bạn, vui lòng không chia sẻ.`,
  },
  cvNotPassed: {
    subject: "NEO Culture Tech: your application result / Kết quả đơn ứng tuyển",
    message: `Hi {name},

Thank you for applying. We cannot take your application further, so it ends here. Your personal data will be deleted after the recruitment round closes.

---

Chào {name},

Cảm ơn bạn đã ứng tuyển. Rất tiếc đơn của bạn không được tiếp tục và kết thúc tại đây. Dữ liệu cá nhân của bạn sẽ bị xóa sau khi vòng tuyển kết thúc.`,
  },
  interviewConfirmation: {
    subject: "NEO Culture Tech: your interview is confirmed / Xác nhận lịch phỏng vấn",
    message: `Hi {name},

Your interview with {departments} is confirmed:
- Date: {date}
- Time: {time} (Vietnam time)
- Room: {room}

If you need to change it, please contact the recruitment team.

---

Chào {name},

Lịch phỏng vấn của bạn với {departments} đã được xác nhận:
- Ngày: {dateVi}
- Giờ: {timeVi} (giờ Việt Nam)
- Phòng: {room}

Nếu cần thay đổi, vui lòng liên hệ đội tuyển thành viên.`,
  },
  accepted: {
    subject: "NEO Culture Tech: welcome to the club / Chào mừng bạn đến với CLB",
    message: `Hi {name},

Congratulations! You are accepted into {department}. We will send your account details separately.

---

Chào {name},

Chúc mừng bạn! Bạn đã được nhận vào ban {department}. Chúng mình sẽ gửi thông tin tài khoản riêng.`,
  },
  notAccepted: {
    subject: "NEO Culture Tech: your application result / Kết quả đơn ứng tuyển",
    message: `Hi {name},

Thank you for interviewing with us. We cannot offer you a place this semester, so your application ends here. Your personal data will be deleted after the recruitment round closes.

---

Chào {name},

Cảm ơn bạn đã tham gia phỏng vấn. Rất tiếc chúng mình chưa thể nhận bạn trong học kỳ này và đơn của bạn kết thúc tại đây. Dữ liệu cá nhân của bạn sẽ bị xóa sau khi vòng tuyển kết thúc.`,
  },
};

/** The address, the links and the officers are entered by Admin. Officers never belong in the code. */
export const DEFAULT_SIGNATURE = { clubName: "NEO Culture Tech", campus: "", address: "", links: [], officers: [] };

/**
 * Goes above the message by itself when someone was sent another time or room before. It is not a part of
 * the template, so that Admin cannot forget it.
 */
export const UPDATE_NOTICE = {
  subjectPrefix: "[Updated / Cập nhật] ",
  message: `Your interview has changed. This message replaces the earlier one.
Lịch phỏng vấn của bạn đã thay đổi. Email này thay thế email trước.`,
};
