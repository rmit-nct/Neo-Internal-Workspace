import { ApiError } from "@/shared/lib/api";

// The server explains a refusal in English. The page never shows that sentence: it finds the reason in it and writes
// its own, in the person's language. An unknown sentence gets a general message.
// The sentences are in packages/api/src/modules/interviews (rules, slots, bookings and confirmations services).

const refusals = [
  ["clash", /already a slot at/],
  ["slotBooked", /Someone is booked in this slot/],
  ["departmentNeeded", /has an interview with this department/],
  ["taken", /already taken|not free any more/],
  ["started", /already started/],
  ["notSuitable", /not available for all departments/],
  ["linkNotSent", /not confirmed as sent yet/],
  ["notPassed", /did not pass the CV round/],
  ["onItsWay", /may still be on its way/],
  ["nothingUnconfirmed", /no unconfirmed email/],
  ["noDeadline", /Set the slot sign-up deadline/],
  ["stillChoosing", /can still change their slot/],
  ["past", /already in the past/],
  ["beforeDeadline", /after the sign-up deadline/],
  ["afterResults", /before the interview result date/],
  ["noneFit", /No slot fits/],
  ["length", /must take from/],
  ["slotGone", /Unknown slot/],
  ["noBooking", /has no slot/],
  ["personGone", /Unknown application/],
] as const;

export type Refusal = (typeof refusals)[number][0] | "signin" | "forbidden" | "rateLimited" | "failed";

export function refusalOf(error: unknown): Refusal {
  if (!(error instanceof ApiError)) return "failed"; // no answer at all
  const known = refusals.find(([, sentence]) => sentence.test(error.serverMessage));
  if (known) return known[0];
  return error.failure === "notFound" ? "failed" : error.failure;
}

/** Someone else changed the schedule, so what the page shows is old. */
export const isStale = (refusal: Refusal) =>
  ["taken", "slotBooked", "slotGone", "noBooking", "personGone", "started", "notSuitable", "departmentNeeded", "clash", "nothingUnconfirmed"].includes(refusal);
