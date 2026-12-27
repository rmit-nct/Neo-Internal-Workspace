import { z } from "zod";

// GET /interview: what one applicant sees through their personal link. Never a name of anyone else.

const timesSchema = z.object({ startsAt: z.string(), endsAt: z.string() });
const slotSchema = timesSchema.extend({ id: z.string() });

export const myInterviewSchema = z.object({
  name: z.string().nullable(),
  departments: z.array(z.enum(["tech", "hr", "marcom"])),
  slotDeadlineAt: z.string().nullable(),
  canChange: z.boolean(),
  closedReason: z.enum(["interviewReviewed", "noDeadline", "deadlinePassed"]).nullable(),
  /** `room` is null until the email that confirms this time and this room was sent. */
  mySlot: slotSchema.extend({ room: z.string().nullable() }).nullable(),
  freeSlots: z.array(slotSchema),
  takenSlots: z.array(timesSchema),
});
export type MyInterview = z.output<typeof myInterviewSchema>;

/** One time in the list. Without an id somebody else has it, or one of the departments cannot be there. */
export type OfferedTime = { startsAt: string; endsAt: string; id: string | null };

export function offeredTimes({ freeSlots, takenSlots }: MyInterview): OfferedTime[] {
  const taken = takenSlots.map((slot) => ({ ...slot, id: null }));
  // Two rooms can have an interview at the same time. A time that is still free somewhere is not "taken".
  const freeTimes = new Set(freeSlots.map((slot) => slot.startsAt + slot.endsAt));
  const seen = new Set<string>();
  const onlyTaken = taken.filter(({ startsAt, endsAt }) => {
    const key = startsAt + endsAt;
    if (freeTimes.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return [...freeSlots, ...onlyTaken].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}
