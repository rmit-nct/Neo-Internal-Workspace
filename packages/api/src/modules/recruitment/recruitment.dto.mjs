// Checks what the browser sends to the recruitment routes. Each function returns the clean value or
// stops with a message. These checks look only at the request, never at the database.

import { reject } from "../../shared/http-error.mjs";
import { DEPARTMENTS } from "./recruitment.model.mjs";
import { ROUNDS } from "./rounds.mjs";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const DISPOSITIONS = ["inline", "attachment"];
const STATUSES = ["approved", "rejected"];
const NOTE_LIMIT = 4000;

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

/** The number of applicants Admin saw and confirmed before deleting them. */
export function deleteRejectedBody(body) {
  const expected = body?.expected;
  if (!Number.isInteger(expected) || expected < 0)
    reject("expected must be the number of applicants to delete, a whole number of 0 or more.");
  return { expected };
}
