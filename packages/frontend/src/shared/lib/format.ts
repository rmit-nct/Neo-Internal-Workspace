import { format, parseISO } from "date-fns";
import { enGB, vi } from "date-fns/locale";
import { toVietnamInput } from "./vietnam-time";

// Formats follow the chosen language (docs/DESIGN.md, "Language and formats").
// English: 5 Dec 2026. Vietnamese: 05/12/2026.
export function formatDate(isoDate: string, locale: string): string {
  const date = parseISO(isoDate);
  return locale === "vi" ? format(date, "dd/MM/yyyy") : format(date, "d MMM yyyy", { locale: enGB });
}

// A moment, in Vietnam time. English: 5 Dec 2026, 09:00. Vietnamese: 09:00 05/12/2026.
export function formatDateTime(instant: string, locale: string): string {
  const [day, time] = toVietnamInput(instant).split("T");
  return locale === "vi" ? `${time} ${formatDate(day, locale)}` : `${formatDate(day, locale)}, ${time}`;
}

// A day with its weekday. English: Wed 20 Jan 2027. Vietnamese: Thứ Tư, 20/01/2027.
export function formatWeekday(isoDate: string, locale: string): string {
  const date = parseISO(isoDate);
  if (locale !== "vi") return format(date, "EEE d MMM yyyy", { locale: enGB });
  const words = format(date, "EEEE, dd/MM/yyyy", { locale: vi });
  return words[0].toUpperCase() + words.slice(1);
}

// From one moment to another on one day, in Vietnam time and the same in both languages: 09:00 - 09:30. The spaces do
// not break, so a time never ends up on two lines.
export function formatTimes(startsAt: string, endsAt: string): string {
  return [startsAt, endsAt].map((instant) => toVietnamInput(instant).slice(11)).join("\u00a0-\u00a0");
}

export function formatFileSize(bytes: number, locale: string): string {
  const kilobytes = Math.max(1, Math.round(bytes / 1024));
  const number = new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-GB").format(kilobytes);
  return `${number} KB`;
}

export function formatList(items: string[], locale: string): string {
  return new Intl.ListFormat(locale === "vi" ? "vi-VN" : "en-GB", { style: "long", type: "conjunction" }).format(items);
}

// Two letters for an avatar: first letter of the first and the last word ("Nguyễn Văn A" gives "NA").
export function initials(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toLocaleUpperCase();
}

// The club works in Vietnam time, so a late-evening timestamp keeps its local calendar day (YYYY-MM-DD).
const vietnamDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export function toVietnamDay(timestamp: string): string {
  return vietnamDay.format(new Date(timestamp));
}
