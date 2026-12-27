// Calendar days in Vietnam. The club's days start at midnight there, wherever the server runs.
// Vietnam is always 7 hours ahead of UTC (no summer time), so a fixed offset is enough.

const HOUR = 3600_000;

/** The moment a day such as "2027-01-05" begins. */
export const startOfDay = (day) => new Date(day + "T00:00:00+07:00");

/** The moment a day is over, which is when the next day begins. */
export const endOfDay = (day) => new Date(startOfDay(day).getTime() + 24 * HOUR);

/** The day on the calendar in Vietnam at this moment, such as "2027-01-05". */
export const dayOf = (instant) => new Date(new Date(instant).getTime() + 7 * HOUR).toISOString().slice(0, 10);

/** The day in words, such as "Tuesday 5 January 2027", or "05/01/2027" in Vietnamese. */
export const dayInWords = (instant, language) =>
  language === "vi"
    ? dayOf(instant).split("-").reverse().join("/")
    : new Date(instant).toLocaleDateString("en-GB", {
        timeZone: "Asia/Ho_Chi_Minh", weekday: "long", day: "numeric", month: "long", year: "numeric",
      }).replace(",", "");

/** The time on the clock in Vietnam at this moment, such as "09:30". */
export const clockOf = (instant) => new Date(new Date(instant).getTime() + 7 * HOUR).toISOString().slice(11, 16);
