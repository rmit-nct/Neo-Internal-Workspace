// The texts that are used until Admin changes them. Emails are always in English, whatever language the
// reader uses in the app. How to write a message is explained in emails.format.mjs.

export const DEFAULT_TEMPLATES = {
  cvPassed: {
    subject: "NEO Culture Tech: your CV passed",
    message: `Hi {name},

Your CV passed for {departments}. Choose your interview time here:
{link}

You can choose or change it until {deadline} (Vietnam time). This link is only for you, so please do not share it.`,
  },
  cvNotPassed: {
    subject: "NEO Culture Tech: your application result",
    message: `Hi {name},

Thank you for applying. We cannot take your application further, so it ends here. Your personal data will be deleted after the recruitment round closes.`,
  },
  interviewConfirmation: {
    subject: "NEO Culture Tech: your interview is confirmed",
    message: `Hi {name},

Your interview with {departments} is confirmed:
- Date: {date}
- Time: {time} (Vietnam time)
- Room: {room}

If you need to change it, please contact the recruitment team.`,
  },
  accepted: {
    subject: "NEO Culture Tech: welcome to the club",
    message: `Hi {name},

Congratulations! You are accepted into {department}. We will send your account details separately.`,
  },
  notAccepted: {
    subject: "NEO Culture Tech: your application result",
    message: `Hi {name},

Thank you for interviewing with us. We cannot offer you a place this semester, so your application ends here. Your personal data will be deleted after the recruitment round closes.`,
  },
};

/** The officers are entered by Admin. They never belong in the code: this repository is public. */
export const DEFAULT_SIGNATURE = {
  clubName: "RMIT VIETNAM NEO CULTURE TECHNOLOGY CLUB",
  campus: "RMIT University Vietnam (SGS campus)",
  address: "702 Nguyen Van Linh Blvd, Tan Hung Ward, HCMC",
  links: [
    { label: "Our Facebook", url: "https://www.facebook.com/rmit.nct" },
    { label: "Our Linkedin", url: "https://www.linkedin.com/company/rmit-nct/home/" },
    { label: "Our Official Website", url: "https://rmitnct.club/" },
  ],
  officers: [],
};

/**
 * Goes above the message by itself when someone was sent another time or room before. It is not a part of
 * the template, so that Admin cannot forget it.
 */
export const UPDATE_NOTICE = {
  subjectPrefix: "[Updated] ",
  message: "Your interview has changed. This message replaces the earlier one.",
};
