// Checks what the browser sends to the recruitment routes. Each function returns the clean value or
// stops with a message. These checks look only at the request, never at the database.

import { reject } from "../../shared/http-error.mjs";
import { DEPARTMENTS } from "./recruitment.model.mjs";
import { ROUNDS } from "./rounds.mjs";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const DISPOSITIONS = ["inline", "attachment"];
const STATUSES = ["approved", "rejected"];
const NOTE_LIMIT = 4000;
// A date and time with an offset, such as 2027-01-05T09:00:00+07:00.
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

export const isApplicationId = (id) => UUID.test(id);
export const isDisposition = (value) => DISPOSITIONS.includes(value);

/** The :id in the address. */
export function applicationParams(params) {
  if (!isApplicationId(params.id)) reject("Unknown application.", 404);
  return params;
}

/** The :id, :round and :department in the address of a decision. */
export function decisionParams(params) {
  applicationParams(params);
  if (!ROUNDS.includes(params.round) || !DEPARTMENTS.includes(params.department))
    reject("Unknown round or department.", 404);
  return params;
}

/** How the CV link will be used: shown in the page ("inline") or downloaded ("attachment"). */
export function cvLinkBody(body) {
  const disposition = body?.disposition ?? "inline";
  if (!isDisposition(disposition)) reject("Check disposition.");
  return { disposition };
}

/**
 * A status, a note, or both. In the result `undefined` means "not sent, so do not change it", and
 * `null` means "clear it" (a null status is pending again).
 */
export function decisionBody(body) {
  const { status, note } = body ?? {};
  if (status === undefined && note === undefined) reject("Send a status, a note, or both.");
  if (status !== undefined && status !== null && !STATUSES.includes(status))
    reject("Status must be approved, rejected or null.");
  if (note !== undefined && note !== null && (typeof note !== "string" || note.length > NOTE_LIMIT))
    reject("The note must be text of at most " + NOTE_LIMIT + " characters.");
  return { status, note: note === undefined ? undefined : note?.trim() || null };
}

/** Which rounds the job should release: the one that was asked for, or both. */
export function releaseBody(body) {
  const round = body?.round;
  if (round !== undefined && !ROUNDS.includes(round)) reject("Unknown round.");
  return { rounds: round ? [round] : ROUNDS };
}

function instant(name, value) {
  if (value === null) return null;
  if (typeof value !== "string" || !INSTANT.test(value) || !Number.isFinite(Date.parse(value)))
    reject(`${name} must be a date and time with an offset, such as 2027-01-05T09:00:00+07:00.`);
  return new Date(value).toISOString();
}

function bookingLinks(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    reject("bookingLinks must be an object keyed by department.");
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

/** Any of cvResultAt, interviewResultAt and bookingLinks. A field that was not sent stays undefined. */
export function resultSettingsBody(body) {
  const sent = body ?? {};
  if (!("cvResultAt" in sent) && !("interviewResultAt" in sent) && !("bookingLinks" in sent))
    reject("Send cvResultAt, interviewResultAt or bookingLinks.");
  return {
    cvResultAt: "cvResultAt" in sent ? instant("cvResultAt", sent.cvResultAt) : undefined,
    interviewResultAt: "interviewResultAt" in sent ? instant("interviewResultAt", sent.interviewResultAt) : undefined,
    bookingLinks: "bookingLinks" in sent ? bookingLinks(sent.bookingLinks) : undefined,
  };
}
