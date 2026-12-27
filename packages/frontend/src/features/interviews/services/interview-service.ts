import { z } from "zod";
import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from "@/shared/lib/api";
import { confirmationsSchema, type ConfirmationResults } from "../models/confirmations";
import { myInterviewSchema, type MyInterview } from "../models/my-interview";
import { scheduleSchema, type Attendance, type Department, type Schedule } from "../models/schedule";
import type { toManySlots, toOneSlot } from "../models/slot-form";

// Every call for the interviews. After a change the page asks for the whole schedule again, because one change also
// moves the counts of other people, so the answer of a change is not used (z.unknown).

const SLOTS = "/staff/interviews/slots";
const booking = (applicationId: string) => `/staff/interviews/bookings/${encodeURIComponent(applicationId)}`;

export const fetchSchedule = (signal?: AbortSignal): Promise<Schedule> => apiGet("/staff/interviews", scheduleSchema, signal);

export const addSlot = (slot: ReturnType<typeof toOneSlot>) => apiPost(SLOTS, slot, z.unknown());
export const addManySlots = (request: ReturnType<typeof toManySlots>) =>
  apiPost(`${SLOTS}/bulk`, request, z.object({ created: z.number() }));
export const changeSlot = (id: string, changes: Partial<ReturnType<typeof toOneSlot>>) => apiPatch(`${SLOTS}/${id}`, changes, z.unknown());
export const deleteSlot = (id: string) => apiDelete(`${SLOTS}/${id}`, z.unknown());
export const setUnavailable = (id: string, department: Department, unavailable: boolean) =>
  apiPut(`${SLOTS}/${id}/unavailable/${department}`, { unavailable }, z.unknown());

/** Books a person, or moves them when they already have a slot. */
export const book = (applicationId: string, slotId: string) => apiPut(booking(applicationId), { slotId }, z.unknown());
export const removeBooking = (applicationId: string) => apiDelete(booking(applicationId), z.unknown());
export const setAttendance = (applicationId: string, attendance: Attendance) => apiPatch(booking(applicationId), { attendance }, z.unknown());

/** The server takes at most 200 people at a time. */
export async function sendConfirmations(applicationIds: string[]): Promise<ConfirmationResults> {
  const { results } = await apiPost("/staff/interviews/confirmations", { applicationIds: applicationIds.slice(0, 200) }, confirmationsSchema);
  return results;
}
export const resolveConfirmation = (applicationId: string, sent: boolean) => apiPut(`${booking(applicationId)}/confirmation`, { sent }, z.unknown());

// The applicant's own page. The token of the personal link goes in a header, never in an address that a server or a
// proxy writes down.
const withToken = (token: string) => ({ "X-Interview-Token": token });
export const fetchMyInterview = (token: string, signal?: AbortSignal): Promise<MyInterview> =>
  apiGet("/interview", myInterviewSchema, signal, withToken(token));
export const chooseSlot = (token: string, slotId: string): Promise<MyInterview> =>
  apiPut("/interview/slot", { slotId }, myInterviewSchema, undefined, withToken(token));
