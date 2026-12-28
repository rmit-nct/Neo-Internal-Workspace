// The email templates Admin can edit, and what they may contain.
//
// A template is { subject, message }. A placeholder such as {name} is replaced when the email is sent.
// The value of a placeholder is its group, or null when it is optional. The message needs at least one
// placeholder of every group.

export const PLACEHOLDERS = {
  cvPassed: { name: null, departments: null, link: "link", deadline: "deadline" },
  cvNotPassed: { name: null },
  interviewConfirmation: { name: null, departments: null, date: "date", time: "time", room: "room" },
  accepted: { name: null, department: "department" },
  notAccepted: { name: null },
};

export const TEMPLATE_KEYS = Object.keys(PLACEHOLDERS);

/** The personal link opens someone's own page, so it stays out of subjects, which phones show on a locked screen. */
export const NOT_IN_SUBJECT = ["link"];

// A request may hold 16 KB. These limits keep the longest template and signature together below that.
export const LIMITS = {
  subject: 150, message: 3000,
  clubName: 80, campus: 80, address: 150,
  links: 5, label: 30, url: 150,
  officers: 8, name: 50, title: 50, email: 80, phone: 25,
};
