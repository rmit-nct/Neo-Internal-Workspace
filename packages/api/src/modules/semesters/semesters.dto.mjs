// Checks what the browser sends to the semester routes. Each function returns the clean value or stops
// with a message that names the field. Whether the dates fit together is checked in semesters.rules.mjs.
//
// In every result, a field that is missing was not sent (do not change it), and null means "clear it".

import { reject } from "../../shared/http-error.mjs";
import { DEPARTMENTS } from "../recruitment/recruitment.model.mjs";

const DAY = /^2\d{3}-\d{2}-\d{2}$/;
// A date and time with an offset, such as 2027-01-05T09:00:00+07:00.
const INSTANT = /^2\d{3}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

/** A day that exists: 2027-02-30 has the right form, but reading it gives another day. */
function isDay(value) {
  if (typeof value !== "string" || !DAY.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function day(name, value) {
  if (!isDay(value)) reject(`${name} must be a date, such as 2027-01-05.`);
  return value;
}

function yesOrNo(name, value) {
  if (typeof value !== "boolean") reject(`${name} must be true or false.`);
  return value;
}

function instant(name, value) {
  if (value === null) return null;
  const valid =
    typeof value === "string" && INSTANT.test(value) && isDay(value.slice(0, 10)) && Number.isFinite(Date.parse(value));
  if (!valid) reject(`${name} must be a date and time with an offset, such as 2027-01-05T09:00:00+07:00.`);
  return new Date(value).toISOString();
}

/** Makes a check for text. Empty text clears the value. */
const text = (limit) => (name, value) => {
  if (value === null) return null;
  if (typeof value !== "string" || value.length > limit) reject(`${name} must be text of at most ${limit} characters.`);
  return value.trim() || null;
};

function bookingLinks(name, value) {
  if (!isObject(value)) reject("bookingLinks must be an object keyed by department.");
  const links = {};
  for (const [department, url] of Object.entries(value)) {
    if (!DEPARTMENTS.includes(department)) reject("Unknown department: " + department);
    if (url === null) {
      links[department] = null; // null removes the link
      continue;
    }
    if (!URL.canParse(url)) reject("Booking links must be web addresses.");
    if (new URL(url).protocol !== "https:" || String(url).length > 500)
      reject("Booking links must be https addresses.");
    links[department] = String(url);
  }
  return links;
}

/** Checks every field that was sent with its own check, and refuses fields that have none. */
function fields(checks, sent, group = "") {
  const clean = {};
  for (const [key, value] of Object.entries(sent)) {
    if (!Object.hasOwn(checks, key)) reject("Unknown setting: " + group + key);
    clean[key] = checks[key](group + key, value);
  }
  return clean;
}

/** Makes a check for a group of fields, such as milestones. Sending null for the group clears all of them. */
const groupOf = (checks) => (name, value) => {
  if (value === null) return Object.fromEntries(Object.keys(checks).map((key) => [key, null]));
  if (!isObject(value)) reject(name + " must be an object.");
  return fields(checks, value, name + ".");
};

const SETTINGS = {
  starts: day,
  ends: day,
  opened: yesOrNo,
  semesterStart: (name, value) => (value === null ? null : day(name, value)),
  cvResultAt: instant,
  slotDeadlineAt: instant,
  interviewResultAt: instant,
  bookingLinks: (name, value) =>
    value === null ? Object.fromEntries(DEPARTMENTS.map((d) => [d, null])) : bookingLinks(name, value),
  milestones: groupOf({ kickstartAt: instant, midtermShowcaseAt: instant, demoDayAt: instant }),
  firstMeeting: groupOf({ at: instant, room: text(200), agenda: text(2000) }),
};

/** Any of the settings above. */
export function semesterBody(body) {
  if (!isObject(body) || !Object.keys(body).length) reject("Send an object with at least one setting to change.");
  return fields(SETTINGS, body);
}

/** The older results address: any of cvResultAt, interviewResultAt and bookingLinks. Ignores other fields. */
export function resultSettingsBody(body) {
  const checks = { cvResultAt: instant, interviewResultAt: instant, bookingLinks };
  const sent = Object.entries(body ?? {}).filter(([key]) => Object.hasOwn(checks, key));
  if (!sent.length) reject("Send cvResultAt, interviewResultAt or bookingLinks.");
  return fields(checks, Object.fromEntries(sent));
}
