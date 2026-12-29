import type { Workshop } from "./workshop";

// "2027-01-05T11:00:00.000Z" becomes "20270105T110000Z", the form both calendars use.
const stamp = (instant: string) => new Date(instant).toISOString().replace(/[-:]|\.\d{3}/g, "");
const details = (workshop: Workshop) => [workshop.description, workshop.formUrl].filter(Boolean).join("\n\n");

type Timed = Workshop & { startsAt: string; endsAt: string };
export const isTimed = (workshop: Workshop): workshop is Timed => workshop.startsAt !== null && workshop.endsAt !== null;

/** Opens Google Calendar with a new event filled in. The person still saves it there. */
export function googleCalendarUrl(workshop: Timed): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: workshop.title,
    dates: `${stamp(workshop.startsAt)}/${stamp(workshop.endsAt)}`,
    details: details(workshop),
    location: workshop.room,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

const escapeText = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

// A line holds up to 75 bytes; a longer one goes on in the next line, after a space (RFC 5545, 3.1).
function fold(line: string): string {
  const encoder = new TextEncoder();
  let folded = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      folded += "\r\n ";
      bytes = 1;
    }
    folded += char;
    bytes += size;
  }
  return folded;
}

/** An .ics file, for Outlook, Apple Calendar and others. */
export function calendarFile(workshop: Timed): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NEO Culture Tech//NCT Workspace//EN",
    "BEGIN:VEVENT",
    `UID:workshop-${workshop.id}@nct-workspace`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(workshop.startsAt)}`,
    `DTEND:${stamp(workshop.endsAt)}`,
    `SUMMARY:${escapeText(workshop.title)}`,
    `LOCATION:${escapeText(workshop.room)}`,
    `DESCRIPTION:${escapeText(details(workshop))}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].map((line) => fold(line) + "\r\n").join("");
}
