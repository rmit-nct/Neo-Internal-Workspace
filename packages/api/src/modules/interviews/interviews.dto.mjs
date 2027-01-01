// Checks what the browser sends to the interview routes. Each function returns the clean value or stops
// with a message that names the field. These checks look only at the request, never at the database.

import { reject } from "../../shared/http-error.mjs";
import { DEPARTMENTS } from "../recruitment/recruitment.model.mjs";
import { MAX_MINUTES, MIN_MINUTES, minutesOf } from "./interviews.rules.mjs";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const INSTANT = /^2\d{3}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const ATTENDANCE = ["unknown", "present", "absent"];
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

function instant(name, value) {
  if (typeof value !== "string" || !INSTANT.test(value) || !Number.isFinite(Date.parse(value)))
    reject(`${name} must be a date and time with an offset, such as 2027-01-20T09:00:00+07:00.`);
  return new Date(value);
}

function day(name, value) {
  // Reading 2027-02-30 gives another day, so compare it with what was sent.
  const date = new Date(typeof value === "string" && /^2\d{3}-\d{2}-\d{2}$/.test(value) ? value : NaN);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value)
    reject(`${name} must be a date, such as 2027-01-20.`);
  return value;
}

function clock(name, value) {
  if (typeof value !== "string" || !CLOCK.test(value)) reject(`${name} must be a time, such as 09:00.`);
  return value;
}

/** An end may also be 24:00, the end of the day. */
const endClock = (name, value) => (value === "24:00" ? value : clock(name, value));

function minutes(name, value) {
  if (!Number.isInteger(value) || value < MIN_MINUTES || value > MAX_MINUTES)
    reject(`${name} must be a whole number from ${MIN_MINUTES} to ${MAX_MINUTES}.`);
  return value;
}

function yesOrNo(name, value) {
  if (typeof value !== "boolean") reject(`${name} must be true or false.`);
  return value;
}

function slotIdOf(name, value) {
  if (typeof value !== "string" || !UUID.test(value)) reject(`${name} must be the id of a slot.`);
  return value.toLowerCase();
}

function ids(name, value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 200 || !value.every((id) => typeof id === "string" && UUID.test(id)))
    reject(`${name} must be a list of 1 to 200 ids.`);
  return value.map((id) => id.toLowerCase());
}

/** Makes a check for text. Empty text and null both mean "nothing". */
const text = (limit) => (name, value) => {
  if (value === null) return null;
  // The database cannot store the character NUL.
  if (typeof value !== "string" || value.length > limit || value.includes("\0"))
    reject(`${name} must be text of at most ${limit} characters.`);
  return value.trim() || null;
};

/** A room is one line, because it is shown in tables and emails. */
const room = (name, value) => text(100)(name, value)?.replace(/\s+/g, " ") ?? null;

const DETAILS = { room, note: text(1000), extra: yesOrNo };
const SLOT = { startsAt: instant, endsAt: instant, ...DETAILS };
const BULK = { day, from: clock, to: endClock, minutes, skipFrom: clock, skipTo: endClock, ...DETAILS };
const NO_DETAILS = { room: null, note: null, extra: false };

/** Checks every field that was sent with its own check, and refuses fields that have none. */
function fields(checks, body) {
  if (typeof body !== "object" || body === null || Array.isArray(body)) reject("Send an object.");
  const clean = {};
  for (const [name, value] of Object.entries(body)) {
    if (!Object.hasOwn(checks, name)) reject("Unknown field: " + name);
    clean[name] = checks[name](name, value);
  }
  return clean;
}

/** Like fields, and these must be there. */
function fieldsWith(required, checks, body) {
  const clean = fields(checks, body);
  for (const name of required) if (clean[name] === undefined) checks[name](name, undefined);
  return clean;
}

/** One new slot. */
export const slotBody = (body) => ({ ...NO_DETAILS, ...fieldsWith(["startsAt", "endsAt"], SLOT, body) });

/** Some fields of a slot. A missing field does not change. */
export function slotChanges(body) {
  const changes = fields(SLOT, body);
  if (!Object.keys(changes).length) reject("Send at least one field to change.");
  return changes;
}

/** Many slots on one day, with an optional gap. */
export function bulkBody(body) {
  const clean = { ...NO_DETAILS, ...fieldsWith(["day", "from", "to", "minutes"], BULK, body) };
  if (minutesOf(clean.from) >= minutesOf(clean.to)) reject("from must be before to.");
  if (Boolean(clean.skipFrom) !== Boolean(clean.skipTo)) reject("Send both skipFrom and skipTo, or neither.");
  if (clean.skipFrom && minutesOf(clean.skipFrom) >= minutesOf(clean.skipTo)) reject("skipFrom must be before skipTo.");
  return clean;
}

/** One room for 1 to 200 slots. */
export const roomsBody = (body) =>
  fieldsWith(["slotIds", "room"], { slotIds: ids, room: (name, value) => room(name, value) ?? reject("room is required.") }, body);

export const unavailableBody = (body) => fieldsWith(["unavailable"], { unavailable: yesOrNo }, body);

/** Which slot an applicant chooses. */
export const choiceBody = (body) => fieldsWith(["slotId"], { slotId: slotIdOf }, body);

/**
 * Which slot staff give a person. `fromSlotId` is the slot this person has on the page of the staff member, or
 * null for none: when it is sent and no longer true, nothing changes.
 */
export const bookingBody = (body) =>
  fieldsWith(["slotId"], { slotId: slotIdOf, fromSlotId: (name, value) => (value === null ? null : slotIdOf(name, value)) }, body);

/** ?fromSlotId= of a removal, as in bookingBody. */
export const removalQuery = (query) => fields({ fromSlotId: slotIdOf }, query);

export function attendanceBody(body) {
  const { attendance } = fields({ attendance: (name, value) => value }, body);
  if (!ATTENDANCE.includes(attendance)) reject("attendance must be unknown, present or absent.");
  return { attendance };
}

/** Who gets a confirmation email: {all: true} or some people. */
export function confirmationsBody(body) {
  const { all, applicationIds } = fields({ all: yesOrNo, applicationIds: ids }, body);
  if (all === true && !applicationIds) return { all };
  if (all !== undefined || !applicationIds) reject("Send either all: true, or applicationIds with 1 to 200 application ids.");
  return { applicationIds };
}

/** Was the unconfirmed email sent? */
export const resolveBody = (body) => fieldsWith(["sent"], { sent: yesOrNo }, body);

/** The :applicationId in the address. */
export function personParams(params) {
  if (!UUID.test(params.applicationId)) reject("Unknown application.", 404);
  return params;
}

/** The :id of a slot, and the :department, in the address. */
export function slotParams(params) {
  if (!UUID.test(params.id)) reject("Unknown slot.", 404);
  if (params.department !== undefined && !DEPARTMENTS.includes(params.department)) reject("Unknown department.", 404);
  return params;
}
