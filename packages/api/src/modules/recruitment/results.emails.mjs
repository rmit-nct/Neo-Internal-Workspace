// Which template a result email uses and what goes into its placeholders. The wording is in the emails
// module (Admin can edit it), and sending is in src/shared/mailer.mjs.

import { clockOf, dayInWords } from "../../shared/vietnam-time.mjs";
import { composeEmail } from "../emails/emails.compose.mjs";

const NAMES = { tech: "Tech", hr: "HR", marcom: "Marcom" };
export const departmentName = (id) => NAMES[id] ?? id;

const TEMPLATES = {
  "cv:pass": "cvPassed",
  "cv:reject": "cvNotPassed",
  "interview:accept": "accepted",
  "interview:reject": "notAccepted",
};

/**
 * One result email. Someone who passed the CV round also needs `interviewLink` (personal) and
 * `slotDeadlineAt`. `settings` comes from loadEmailSettings.
 */
export function composeResultEmail({ round, outcome, fullName, departments = [], interviewLink, slotDeadlineAt, accepted = null }, settings) {
  const deadline = (language) => slotDeadlineAt && `${dayInWords(slotDeadlineAt, language)}, ${clockOf(slotDeadlineAt)}`;
  const values = {
    name: fullName,
    departments: departments.map(departmentName).join(" / "),
    department: departmentName(accepted),
    link: interviewLink,
    deadline: deadline("en"),
    deadlineVi: deadline("vi"),
  };
  return composeEmail(TEMPLATES[`${round}:${outcome}`], values, settings);
}
