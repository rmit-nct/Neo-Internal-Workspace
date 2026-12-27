// The club works in Vietnam time, wherever the person's computer is. Vietnam is always 7 hours ahead of UTC
// (no summer time), so a fixed offset is enough. The server does the same in packages/api/src/shared/vietnam-time.mjs.
//
// A form keeps a date and time as the text "2027-01-05T09:00", always meaning Vietnam time. That text never
// goes through the computer's own time zone.

const SEVEN_HOURS = 7 * 60 * 60 * 1000;

/** "2027-01-05T02:00:00.000Z" (from the server) becomes "2027-01-05T09:00". Nothing becomes "". */
export function toVietnamInput(instant: string | null): string {
  if (!instant) return "";
  return new Date(new Date(instant).getTime() + SEVEN_HOURS).toISOString().slice(0, 16);
}

/** "2027-01-05T09:00" becomes "2027-01-05T09:00:00+07:00", ready to send. */
export function fromVietnamInput(value: string): string {
  return `${value}:00+07:00`;
}

/** The moment a day such as "2027-01-05" is over in Vietnam: midnight at the start of the next day. */
export function endOfVietnamDay(day: string): Date {
  return new Date(new Date(`${day}T00:00:00+07:00`).getTime() + 24 * 60 * 60 * 1000);
}
