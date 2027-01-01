import { z } from "zod";

// GET /staff/rounds: where each round stands. `undecided` counts people, not departments, so it equals the
// "Waiting" tab on the applicants page.
export const roundsSchema = z.object({
  rounds: z.array(
    z.object({
      round: z.enum(["cv", "interview"]),
      resultAt: z.string().nullable(),
      state: z.enum(["notScheduled", "scheduled", "held", "ready", "sent"]),
      reason: z.enum(["undecided", "cvNotSent", "noSlotDeadline", "noSuitableSlots", "appUrlMissing"]).optional(),
      total: z.number().int().nonnegative(),
      undecided: z.number().int().nonnegative(),
      /** Passed people no slot suits. A manager gets the number of their own department. */
      withoutSlots: z.number().int().positive().optional(),
      /** How many slots are missing to give everyone one. Admin only. */
      slotShortage: z.number().int().positive().optional(),
    }),
  ),
});
export type RoundStatus = z.output<typeof roundsSchema>["rounds"][number];
