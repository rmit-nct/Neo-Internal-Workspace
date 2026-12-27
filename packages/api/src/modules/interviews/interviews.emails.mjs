// What goes into the placeholders of the interview confirmation. The wording is in the emails module
// (Admin can edit it), and sending is in src/shared/mailer.mjs.

import { clockOf, dayInWords } from "../../shared/vietnam-time.mjs";
import { composeEmail } from "../emails/emails.compose.mjs";
import { UPDATE_NOTICE } from "../emails/emails.defaults.mjs";
import { departmentName } from "../recruitment/results.emails.mjs";

/**
 * `isUpdate` means that this person was sent another time or room before: the email then says that it
 * replaces the earlier one. `settings` comes from loadEmailSettings.
 */
export function composeConfirmation({ fullName, departments, startsAt, endsAt, room, isUpdate }, settings) {
  const [from, to] = [clockOf(startsAt), clockOf(endsAt)];
  const values = {
    name: fullName,
    departments: departments.map(departmentName).join(" / "),
    date: dayInWords(startsAt, "en"),
    dateVi: dayInWords(startsAt, "vi"),
    time: `${from} to ${to}`,
    timeVi: `${from} đến ${to}`,
    room,
  };
  return composeEmail("interviewConfirmation", values, settings, isUpdate ? UPDATE_NOTICE : undefined);
}
